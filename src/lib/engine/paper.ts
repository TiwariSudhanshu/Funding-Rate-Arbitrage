import { randomUUID } from "node:crypto";
import { config } from "@/lib/config";
import type {
  ExchangeId,
  ExchangePairState,
  Opportunity,
  PaperPosition,
  PortfolioSummary,
} from "@/lib/types";

const CYCLE_MS = (24 * 60 * 60 * 1000) / config.fundingPeriodsPerDay; // 8h

/**
 * Paper-trading engine. ALL VALUES ARE SIMULATED — no orders are ever placed.
 *
 * A position is market-neutral: long the venue with the lowest funding rate,
 * short the venue with the highest. Each funding cycle the combined position
 * earns ≈ spread × notional. We accrue that continuously (pro-rata per second)
 * so the demo visibly ticks instead of jumping every 8 hours.
 */
export class PaperEngine {
  positions: PaperPosition[] = [];

  constructor(positions: PaperPosition[] = []) {
    this.positions = positions;
  }

  get openPositions(): PaperPosition[] {
    return this.positions.filter((p) => p.status === "open");
  }

  hasOpenPosition(pair: string): boolean {
    return this.openPositions.some((p) => p.pair === pair);
  }

  open(
    opp: Opportunity,
    states: Partial<Record<ExchangeId, ExchangePairState>>,
    notional: number = config.defaultNotional,
    autoOpened = false,
  ): PaperPosition {
    const longState = states[opp.longExchange];
    const shortState = states[opp.shortExchange];
    if (!longState?.markPrice || !shortState?.markPrice) {
      throw new Error(`Missing mark price for ${opp.pair} legs`);
    }
    const now = Date.now();
    const position: PaperPosition = {
      id: randomUUID(),
      pair: opp.pair,
      status: "open",
      openedAt: now,
      closedAt: null,
      notional,
      longLeg: {
        exchange: opp.longExchange,
        side: "long",
        symbol: longState.symbol,
        entryPrice: longState.markPrice,
        entryFundingRate: opp.longRate,
      },
      shortLeg: {
        exchange: opp.shortExchange,
        side: "short",
        symbol: shortState.symbol,
        entryPrice: shortState.markPrice,
        entryFundingRate: opp.shortRate,
      },
      entrySpread: opp.spread,
      fundingAccrued: 0,
      fundingEvents: 0,
      lastAccrualAt: now,
      pricePnl: 0,
      totalPnl: 0,
      realizedPnl: null,
      closeReason: null,
      autoOpened,
    };
    this.positions.unshift(position);
    return position;
  }

  /** Re-mark every open position against the latest matrix. Called each poll. */
  markToMarket(
    matrix: Record<string, Partial<Record<ExchangeId, ExchangePairState>>>,
  ): void {
    const now = Date.now();
    for (const p of this.openPositions) {
      const states = matrix[p.pair] ?? {};
      const longState = states[p.longLeg.exchange];
      const shortState = states[p.shortLeg.exchange];

      // Funding accrual: use live rates when fresh, else the entry rates.
      const longRate =
        longState && !longState.stale ? longState.fundingRate : p.longLeg.entryFundingRate;
      const shortRate =
        shortState && !shortState.stale
          ? shortState.fundingRate
          : p.shortLeg.entryFundingRate;
      const elapsed = Math.max(0, now - p.lastAccrualAt);
      // Long pays funding when positive; short receives. Net = spread.
      const perCycle = (shortRate - longRate) * p.notional;
      p.fundingAccrued += perCycle * (elapsed / CYCLE_MS);
      p.lastAccrualAt = now;
      p.fundingEvents = Math.floor((now - p.openedAt) / CYCLE_MS);

      // Price P&L (the two legs roughly cancel — that's the point).
      let pricePnl = 0;
      if (longState?.markPrice) {
        pricePnl +=
          ((longState.markPrice - p.longLeg.entryPrice) / p.longLeg.entryPrice) *
          p.notional;
      }
      if (shortState?.markPrice) {
        pricePnl +=
          ((p.shortLeg.entryPrice - shortState.markPrice) / p.shortLeg.entryPrice) *
          p.notional;
      }
      p.pricePnl = pricePnl;
      p.totalPnl = p.fundingAccrued + p.pricePnl;
    }
  }

  close(id: string, reason: string): PaperPosition | null {
    const p = this.positions.find((x) => x.id === id && x.status === "open");
    if (!p) return null;
    p.status = "closed";
    p.closedAt = Date.now();
    p.realizedPnl = p.totalPnl;
    p.closeReason = reason;
    return p;
  }

  /**
   * Auto-trade rules, evaluated each poll when enabled:
   *  - open on any actionable opportunity for a pair with no open position;
   *  - close when the live spread on a position's legs collapses below
   *    25% of the entry threshold (the edge is gone).
   */
  runAutoRules(
    opportunities: Opportunity[],
    matrix: Record<string, Partial<Record<ExchangeId, ExchangePairState>>>,
  ): { opened: PaperPosition[]; closed: PaperPosition[] } {
    const opened: PaperPosition[] = [];
    const closed: PaperPosition[] = [];

    for (const p of this.openPositions) {
      if (!p.autoOpened) continue;
      const states = matrix[p.pair] ?? {};
      const longState = states[p.longLeg.exchange];
      const shortState = states[p.shortLeg.exchange];
      if (!longState || !shortState || longState.stale || shortState.stale) continue;
      const liveSpread = shortState.fundingRate - longState.fundingRate;
      if (liveSpread < config.opportunityThreshold * 0.25) {
        const c = this.close(p.id, "auto: spread collapsed");
        if (c) closed.push(c);
      }
    }

    for (const opp of opportunities) {
      if (!opp.actionable || this.hasOpenPosition(opp.pair)) continue;
      try {
        opened.push(this.open(opp, matrix[opp.pair] ?? {}, config.defaultNotional, true));
      } catch {
        // missing mark price — skip this cycle
      }
    }
    return { opened, closed };
  }

  summary(): PortfolioSummary {
    const closedPositions = this.positions.filter((p) => p.status === "closed");
    const realizedPnl = closedPositions.reduce((s, p) => s + (p.realizedPnl ?? 0), 0);
    const unrealizedPnl = this.openPositions.reduce((s, p) => s + p.totalPnl, 0);
    const fundingEarned = this.positions.reduce((s, p) => s + p.fundingAccrued, 0);
    const wins = closedPositions.filter((p) => (p.realizedPnl ?? 0) > 0).length;
    const losses = closedPositions.length - wins;
    return {
      startingCapital: config.simCapital,
      equity: config.simCapital + realizedPnl + unrealizedPnl,
      realizedPnl,
      unrealizedPnl,
      fundingEarned,
      openPositions: this.openPositions.length,
      closedPositions: closedPositions.length,
      wins,
      losses,
      winRate: closedPositions.length > 0 ? wins / closedPositions.length : null,
    };
  }
}
