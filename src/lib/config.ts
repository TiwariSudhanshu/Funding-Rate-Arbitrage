/**
 * Central configuration for the funding-rate arbitrage demo.
 * Everything is overridable via environment variables — see .env.example.
 */

function num(envVal: string | undefined, fallback: number): number {
  const n = Number(envVal);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function list(envVal: string | undefined, fallback: string[]): string[] {
  if (!envVal) return fallback;
  const items = envVal
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  return items.length > 0 ? items : fallback;
}

export const config = {
  /** Base assets to track (quoted in USDT perps on every exchange). */
  pairs: list(process.env.PAIRS, ["BTC", "ETH", "SOL"]),

  /** How often the engine polls every exchange (ms). */
  pollIntervalMs: num(process.env.POLL_INTERVAL_MS, 7_000),

  /** Per-request timeout when calling an exchange (ms). */
  requestTimeoutMs: num(process.env.REQUEST_TIMEOUT_MS, 6_000),

  /**
   * A cross-exchange funding spread (per 8h cycle, decimal) above this is
   * flagged as an opportunity. 0.0003 = 0.03% per cycle ≈ 32.9% annualized.
   */
  opportunityThreshold: num(process.env.OPPORTUNITY_THRESHOLD, 0.0003),

  /** Funding cycles per day (8h cycles on Binance/Bybit/OKX majors). */
  fundingPeriodsPerDay: 3,

  /** Simulated starting capital (USDT). Purely fictional — paper trading only. */
  simCapital: num(process.env.SIM_CAPITAL, 100_000),

  /** Default notional per simulated position (USDT, per leg). */
  defaultNotional: num(process.env.DEFAULT_NOTIONAL, 10_000),

  /** Snapshots considered stale after this many ms without a successful fetch. */
  staleAfterMs: num(process.env.STALE_AFTER_MS, 30_000),

  /** Minimum gap between Telegram alerts for the same pair (ms). */
  alertCooldownMs: num(process.env.ALERT_COOLDOWN_MIN, 10) * 60_000,

  /** Days of historical funding to prefill charts with. */
  historyDays: num(process.env.HISTORY_DAYS, 7),

  /** Max points kept in the live in-memory series per pair. */
  maxLivePoints: 720,

  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN ?? "",

  /** Bot username (without @) — powers the dashboard's "Open in Telegram" link. */
  telegramBotUsername: (process.env.TELEGRAM_BOT_USERNAME || "fundingarb_demo_bot").replace(
    /^@/,
    "",
  ),

  /** Where simulation state (positions, telegram chats) is persisted. */
  dataDir: process.env.DATA_DIR ?? "data",
} as const;

export type AppConfig = typeof config;
