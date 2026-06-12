import { EventEmitter } from "node:events";
import { config } from "@/lib/config";
import { fundingFetchers, historyFetchers } from "@/lib/exchanges";
import {
  EXCHANGES,
  type EngineState,
  type ExchangeHealth,
  type ExchangeId,
  type ExchangePairState,
  type Opportunity,
  type PairHistory,
  type PaperPosition,
  type TimePoint,
} from "@/lib/types";
import { computeOpportunity } from "./opportunities";
import { PaperEngine } from "./paper";
import { loadState, saveState } from "./store";

const LIVE_POINT_MIN_GAP_MS = 60_000; // throttle live series to 1 point/min

interface ExchangeMeta {
  lastSuccessAt: number | null;
  lastError: string | null;
}

/**
 * The core engine: polls exchanges, maintains the funding matrix and history,
 * computes opportunities, and drives the (simulated) paper-trading engine.
 * Both the web API routes and the Telegram bot consume this one instance.
 *
 * Events:
 *  - "state"        (EngineState)   after every poll cycle
 *  - "opportunity"  (Opportunity)   rising edge: pair newly crossed threshold
 *  - "positionOpened" / "positionClosed" (PaperPosition)
 */
export class Engine extends EventEmitter {
  readonly startedAt = Date.now();
  lastPollAt: number | null = null;
  autoTrade = false;
  telegramChatIds: number[] = [];

  private matrix: Record<string, Partial<Record<ExchangeId, ExchangePairState>>> = {};
  private history: Record<string, PairHistory> = {};
  private exchangeMeta: Record<ExchangeId, ExchangeMeta> = {
    binance: { lastSuccessAt: null, lastError: null },
    bybit: { lastSuccessAt: null, lastError: null },
    okx: { lastSuccessAt: null, lastError: null },
  };
  private opportunities: Opportunity[] = [];
  private previouslyActionable = new Set<string>();
  private lastLivePointAt: Record<string, number> = {};
  private paper = new PaperEngine();
  private timer: NodeJS.Timeout | null = null;
  private polling = false;
  private started = false;

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;

    const persisted = await loadState();
    this.paper = new PaperEngine(persisted.positions);
    this.autoTrade = persisted.autoTrade;
    this.telegramChatIds = persisted.telegramChatIds;

    for (const pair of config.pairs) {
      this.matrix[pair] = {};
      this.history[pair] = { pair, rates: {}, spread: [] };
    }

    // Prefill charts/sparklines with real settled funding history, then poll.
    this.prefillHistory().catch((err) =>
      console.error("[engine] history prefill failed:", err),
    );
    await this.poll();
    this.scheduleNext();
    console.log(
      `[engine] started — pairs=${config.pairs.join(",")} interval=${config.pollIntervalMs}ms threshold=${config.opportunityThreshold}`,
    );
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.started = false;
  }

  private scheduleNext(): void {
    this.timer = setTimeout(async () => {
      await this.poll();
      this.scheduleNext();
    }, config.pollIntervalMs);
    // Don't keep a dev server's process alive just for the poller.
    this.timer.unref?.();
  }

  private async poll(): Promise<void> {
    if (this.polling) return;
    this.polling = true;
    try {
      const tasks: Promise<void>[] = [];
      for (const pair of config.pairs) {
        for (const exchange of EXCHANGES) {
          tasks.push(this.pollOne(pair, exchange));
        }
      }
      await Promise.allSettled(tasks);
      this.lastPollAt = Date.now();
      this.refreshStaleness();
      this.recomputeOpportunities();
      this.appendLivePoints();
      this.paper.markToMarket(this.matrix);
      if (this.autoTrade) {
        const { opened, closed } = this.paper.runAutoRules(this.opportunities, this.matrix);
        opened.forEach((p) => this.emit("positionOpened", p));
        closed.forEach((p) => this.emit("positionClosed", p));
        if (opened.length || closed.length) this.persist();
      }
      this.emit("state", this.getState());
    } finally {
      this.polling = false;
    }
  }

  private async pollOne(pair: string, exchange: ExchangeId): Promise<void> {
    try {
      const snap = await fundingFetchers[exchange](pair);
      this.matrix[pair][exchange] = { ...snap, stale: false, lastError: null };
      this.exchangeMeta[exchange].lastSuccessAt = snap.fetchedAt;
      this.exchangeMeta[exchange].lastError = null;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.exchangeMeta[exchange].lastError = message;
      const existing = this.matrix[pair][exchange];
      if (existing) {
        existing.lastError = message; // keep last-known value, flag below
      }
    }
  }

  private refreshStaleness(): void {
    const now = Date.now();
    for (const pair of config.pairs) {
      for (const exchange of EXCHANGES) {
        const s = this.matrix[pair][exchange];
        if (s) s.stale = now - s.fetchedAt > config.staleAfterMs;
      }
    }
  }

  private recomputeOpportunities(): void {
    const opportunities: Opportunity[] = [];
    for (const pair of config.pairs) {
      const opp = computeOpportunity(pair, this.matrix[pair]);
      if (opp) opportunities.push(opp);
    }
    opportunities.sort((a, b) => b.spread - a.spread);
    this.opportunities = opportunities;

    for (const opp of opportunities) {
      if (opp.actionable && !this.previouslyActionable.has(opp.pair)) {
        this.emit("opportunity", opp);
      }
    }
    this.previouslyActionable = new Set(
      opportunities.filter((o) => o.actionable).map((o) => o.pair),
    );
  }

  private appendLivePoints(): void {
    const now = Date.now();
    for (const pair of config.pairs) {
      if (now - (this.lastLivePointAt[pair] ?? 0) < LIVE_POINT_MIN_GAP_MS) continue;
      this.lastLivePointAt[pair] = now;
      const h = this.history[pair];
      for (const exchange of EXCHANGES) {
        const s = this.matrix[pair][exchange];
        if (!s || s.stale) continue;
        const series = (h.rates[exchange] ??= []);
        series.push({ t: now, v: s.fundingRate });
        if (series.length > config.maxLivePoints) series.shift();
      }
      const opp = this.opportunities.find((o) => o.pair === pair);
      if (opp) {
        h.spread.push({ t: now, v: opp.spread });
        if (h.spread.length > config.maxLivePoints) h.spread.shift();
      }
    }
  }

  private async prefillHistory(): Promise<void> {
    const since = Date.now() - config.historyDays * 24 * 60 * 60 * 1000;
    await Promise.allSettled(
      config.pairs.flatMap((pair) =>
        EXCHANGES.map(async (exchange) => {
          try {
            const points = await historyFetchers[exchange](pair, since);
            if (points.length) {
              const live = this.history[pair].rates[exchange] ?? [];
              // History first, then any live points already collected.
              this.history[pair].rates[exchange] = [...points, ...live];
            }
          } catch (err) {
            console.warn(
              `[engine] ${exchange} history for ${pair} unavailable:`,
              err instanceof Error ? err.message : err,
            );
          }
        }),
      ),
    );
    this.rebuildSpreadHistory();
  }

  /** Bucket per-exchange history to the hour and compute max-min spread. */
  private rebuildSpreadHistory(): void {
    const HOUR = 60 * 60 * 1000;
    for (const pair of config.pairs) {
      const h = this.history[pair];
      const buckets = new Map<number, number[]>();
      for (const exchange of EXCHANGES) {
        for (const p of h.rates[exchange] ?? []) {
          const bucket = Math.round(p.t / HOUR) * HOUR;
          const arr = buckets.get(bucket) ?? [];
          arr.push(p.v);
          buckets.set(bucket, arr);
        }
      }
      const spread: TimePoint[] = [];
      for (const [t, rates] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
        if (rates.length < 2) continue;
        spread.push({ t, v: Math.max(...rates) - Math.min(...rates) });
      }
      // Keep any live spread points newer than the last historical bucket.
      const lastT = spread.length ? spread[spread.length - 1].t : 0;
      h.spread = [...spread, ...h.spread.filter((p) => p.t > lastT)];
    }
  }

  // ---- Public API (used by routes + Telegram bot) -------------------------

  getState(): EngineState {
    return {
      startedAt: this.startedAt,
      lastPollAt: this.lastPollAt,
      pollIntervalMs: config.pollIntervalMs,
      opportunityThreshold: config.opportunityThreshold,
      pairs: [...config.pairs],
      matrix: this.matrix,
      sparklines: this.getSparklines(),
      opportunities: this.opportunities,
      health: this.getHealth(),
      positions: this.paper.positions,
      portfolio: this.paper.summary(),
      autoTrade: this.autoTrade,
      telegramBotUsername: config.telegramBotUsername,
    };
  }

  getHealth(): ExchangeHealth[] {
    const now = Date.now();
    return EXCHANGES.map((exchange) => {
      const meta = this.exchangeMeta[exchange];
      return {
        exchange,
        ok: meta.lastSuccessAt !== null && now - meta.lastSuccessAt < config.staleAfterMs,
        lastSuccessAt: meta.lastSuccessAt,
        lastError: meta.lastError,
      };
    });
  }

  getHistory(pair: string): PairHistory | null {
    return this.history[pair.toUpperCase()] ?? null;
  }

  /** Last ~30 funding-rate values per pair/exchange, for matrix sparklines. */
  private getSparklines(): Record<string, Partial<Record<ExchangeId, number[]>>> {
    const out: Record<string, Partial<Record<ExchangeId, number[]>>> = {};
    for (const pair of config.pairs) {
      out[pair] = {};
      for (const exchange of EXCHANGES) {
        const series = this.history[pair]?.rates[exchange];
        if (series?.length) {
          out[pair][exchange] = series.slice(-30).map((p) => p.v);
        }
      }
    }
    return out;
  }

  openPosition(pair: string, notional?: number): PaperPosition {
    const opp = this.opportunities.find((o) => o.pair === pair.toUpperCase());
    if (!opp) throw new Error(`No live opportunity data for ${pair}`);
    const position = this.paper.open(opp, this.matrix[opp.pair], notional);
    this.persist();
    this.emit("positionOpened", position);
    return position;
  }

  closePosition(id: string, reason = "manual close"): PaperPosition {
    const position = this.paper.close(id, reason);
    if (!position) throw new Error("Position not found or already closed");
    this.persist();
    this.emit("positionClosed", position);
    return position;
  }

  setAutoTrade(enabled: boolean): void {
    this.autoTrade = enabled;
    this.persist();
  }

  addTelegramChat(chatId: number): void {
    if (!this.telegramChatIds.includes(chatId)) {
      this.telegramChatIds.push(chatId);
      this.persist();
    }
  }

  private persist(): void {
    saveState({
      positions: this.paper.positions,
      autoTrade: this.autoTrade,
      telegramChatIds: this.telegramChatIds,
    });
  }
}
