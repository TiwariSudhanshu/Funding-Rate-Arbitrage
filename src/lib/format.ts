/** Number / time formatting helpers shared across the UI and Telegram bot. */

/** 0.000123 -> "+0.0123%" (funding rates, spreads). */
export function fmtRate(v: number, digits = 4): string {
  const pct = v * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(digits)}%`;
}

/** 0.329 -> "+32.9%" (annualized estimates). */
export function fmtApr(v: number): string {
  const pct = v * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

/** 12345.678 -> "$12,345.68" (simulated USDT amounts). */
export function fmtMoney(v: number, digits = 2): string {
  const sign = v < 0 ? "-" : "";
  return `${sign}$${Math.abs(v).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

/** Signed money for P&L: +$12.34 / -$5.67. */
export function fmtPnl(v: number, digits = 2): string {
  return `${v >= 0 ? "+" : "-"}$${Math.abs(v).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtPrice(v: number): string {
  const digits = v >= 1000 ? 1 : v >= 10 ? 2 : 4;
  return v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Epoch ms -> "12s ago" / "3m ago" / "2h ago". */
export function timeAgo(t: number | null, now = Date.now()): string {
  if (!t) return "never";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/** Duration ms -> "2h 14m". */
export function fmtDuration(ms: number): string {
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

/** Epoch ms -> "14:32 UTC" countdown helper for next funding. */
export function fmtCountdown(t: number | null, now = Date.now()): string {
  if (!t) return "—";
  const ms = t - now;
  if (ms <= 0) return "due";
  const m = Math.floor(ms / 60_000);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h ${m % 60}m` : `${m}m`;
}
