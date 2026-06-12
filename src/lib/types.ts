/** Shared domain types for the engine, API routes, UI and Telegram bot. */

export type ExchangeId = "binance" | "bybit" | "okx";

export const EXCHANGES: ExchangeId[] = ["binance", "bybit", "okx"];

export const EXCHANGE_LABELS: Record<ExchangeId, string> = {
  binance: "Binance",
  bybit: "Bybit",
  okx: "OKX",
};

/** One successful funding-rate read from one exchange for one pair. */
export interface FundingSnapshot {
  exchange: ExchangeId;
  pair: string; // base asset, e.g. "BTC"
  symbol: string; // exchange-native symbol, e.g. "BTCUSDT" / "BTC-USDT-SWAP"
  /** Funding rate for the current cycle as a decimal (0.0001 = 0.01%). */
  fundingRate: number;
  markPrice: number | null;
  /** Epoch ms of the next funding settlement. */
  nextFundingTime: number | null;
  /** Epoch ms when this value was successfully fetched. */
  fetchedAt: number;
}

/** Snapshot enriched with staleness, as exposed by the engine. */
export interface ExchangePairState extends FundingSnapshot {
  stale: boolean;
  /** Last fetch error message, if the most recent poll failed. */
  lastError: string | null;
}

export interface TimePoint {
  t: number; // epoch ms
  v: number;
}

/** A cross-exchange arbitrage opportunity for one pair. */
export interface Opportunity {
  pair: string;
  /** Exchange with the lowest (most negative) funding — the long leg. */
  longExchange: ExchangeId;
  longRate: number;
  /** Exchange with the highest (most positive) funding — the short leg. */
  shortExchange: ExchangeId;
  shortRate: number;
  /** shortRate - longRate, per funding cycle (decimal). */
  spread: number;
  /** Simple annualized estimate: spread × cycles/day × 365 (decimal). */
  spreadAnnualized: number;
  /** True when spread ≥ configured threshold. */
  actionable: boolean;
  computedAt: number;
}

export type PositionStatus = "open" | "closed";

export interface PositionLeg {
  exchange: ExchangeId;
  side: "long" | "short";
  symbol: string;
  entryPrice: number;
  /** Funding rate of this leg at entry (per cycle, decimal). */
  entryFundingRate: number;
}

/** A simulated, market-neutral cross-exchange position. All values SIMULATED. */
export interface PaperPosition {
  id: string;
  pair: string;
  status: PositionStatus;
  openedAt: number;
  closedAt: number | null;
  /** Notional per leg in USDT (total exposure = 2 × notional, but delta-neutral). */
  notional: number;
  longLeg: PositionLeg;
  shortLeg: PositionLeg;
  /** Spread at entry (per cycle, decimal). */
  entrySpread: number;
  /** Funding accrued so far (USDT, simulated; continuous pro-rata estimate). */
  fundingAccrued: number;
  /** Number of full funding settlements credited. */
  fundingEvents: number;
  /** Epoch ms when funding last accrued (for pro-rata math). */
  lastAccrualAt: number;
  /** Mark-to-market price P&L across both legs (USDT, simulated). */
  pricePnl: number;
  /** fundingAccrued + pricePnl while open; frozen at close. */
  totalPnl: number;
  /** Realized P&L, set when closed. */
  realizedPnl: number | null;
  closeReason: string | null;
  autoOpened: boolean;
}

export interface PortfolioSummary {
  /** Starting simulated capital (USDT). */
  startingCapital: number;
  /** startingCapital + realized + unrealized. */
  equity: number;
  realizedPnl: number;
  unrealizedPnl: number;
  fundingEarned: number;
  openPositions: number;
  closedPositions: number;
  wins: number;
  losses: number;
  winRate: number | null; // null until at least one closed trade
}

export interface ExchangeHealth {
  exchange: ExchangeId;
  ok: boolean;
  lastSuccessAt: number | null;
  lastError: string | null;
}

/** Full engine state pushed to the dashboard and Telegram bot. */
export interface EngineState {
  startedAt: number;
  lastPollAt: number | null;
  pollIntervalMs: number;
  opportunityThreshold: number;
  pairs: string[];
  /** pair -> exchange -> latest state */
  matrix: Record<string, Partial<Record<ExchangeId, ExchangePairState>>>;
  /** pair -> exchange -> recent funding-rate values (oldest first) for sparklines. */
  sparklines: Record<string, Partial<Record<ExchangeId, number[]>>>;
  opportunities: Opportunity[];
  health: ExchangeHealth[];
  positions: PaperPosition[];
  portfolio: PortfolioSummary;
  autoTrade: boolean;
  /** Bot username (no @) for t.me links in the UI. */
  telegramBotUsername: string;
}

/** Historical + live series for one pair (for the chart + sparklines). */
export interface PairHistory {
  pair: string;
  /** exchange -> funding-rate points (8h history prefill + live appends). */
  rates: Partial<Record<ExchangeId, TimePoint[]>>;
  /** best-minus-worst spread points. */
  spread: TimePoint[];
}
