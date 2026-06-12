import { config } from "@/lib/config";
import type { ExchangePairState, Opportunity, ExchangeId } from "@/lib/types";

/**
 * Best cross-exchange opportunity for a pair: short the highest-funding venue,
 * long the lowest-funding venue. Spread = what the combined position earns
 * per funding cycle (before fees/slippage — this is a demo estimate).
 */
export function computeOpportunity(
  pair: string,
  states: Partial<Record<ExchangeId, ExchangePairState>>,
): Opportunity | null {
  const fresh = Object.values(states).filter(
    (s): s is ExchangePairState => !!s && !s.stale && Number.isFinite(s.fundingRate),
  );
  if (fresh.length < 2) return null;

  let low = fresh[0];
  let high = fresh[0];
  for (const s of fresh) {
    if (s.fundingRate < low.fundingRate) low = s;
    if (s.fundingRate > high.fundingRate) high = s;
  }
  if (low.exchange === high.exchange) return null;

  const spread = high.fundingRate - low.fundingRate;
  return {
    pair,
    longExchange: low.exchange,
    longRate: low.fundingRate,
    shortExchange: high.exchange,
    shortRate: high.fundingRate,
    spread,
    spreadAnnualized: spread * config.fundingPeriodsPerDay * 365,
    actionable: spread >= config.opportunityThreshold,
    computedAt: Date.now(),
  };
}

export function annualize(ratePerCycle: number): number {
  return ratePerCycle * config.fundingPeriodsPerDay * 365;
}
