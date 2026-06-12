# Claude Code Prompt — Funding Rate Arbitrage Demo

> Paste everything below into Claude Code as your initial prompt.

---

## Context & Goal

I'm building a **client-facing demo prototype** for a cross-exchange crypto funding-rate arbitrage bot. The purpose of this build is to **gain a client's trust before they commit to the full product** — so it must look polished, feel alive and operational, and prove the strategy is real using live market data.

**Critical constraint:** This is a **simulation / paper-trading demo only.**
- Use only **public, no-auth exchange API endpoints** (read-only market data).
- **Never** place real orders, connect any exchange API keys, or touch real funds.
- Label all simulated money and P&L clearly as **"SIMULATED"** everywhere it appears.
- Do not imply or display guaranteed returns.

## What to Build

Three connected parts sharing one backend engine:

1. **Live Dashboard** — real-time funding rates and arbitrage opportunities across exchanges.
2. **Paper Trading View** — simulated positions with live P&L tracking.
3. **Telegram Bot** — pushes live alerts and responds to commands.

## Tech Stack

- **Next.js (App Router) + TypeScript + Tailwind CSS** + **shadcn/ui** for components.
- **TradingView Lightweight Charts** (or Recharts if simpler) for charts — must look professional.
- Backend: Next.js API routes (or a small separate Node service) that polls exchanges on an interval and holds the simulation state.
- **Telegram:** `grammY` or `node-telegram-bot-api`. Read the bot token from an `.env` variable (`TELEGRAM_BOT_TOKEN`).
- Keep state in memory + a lightweight store (SQLite or even a JSON file) — no heavy DB needed for a demo.

## Data Layer — Public Endpoints (no API key required)

Poll these every 5–10 seconds for BTC, ETH, SOL (make the pair list configurable):

- **Binance Futures:** `GET https://fapi.binance.com/fapi/v1/premiumIndex?symbol=BTCUSDT` → returns `lastFundingRate`, `markPrice`, `nextFundingTime`. History: `/fapi/v1/fundingRate`.
- **Bybit:** `GET https://api.bybit.com/v5/market/tickers?category=linear&symbol=BTCUSDT` → returns `fundingRate`, `markPrice`, `nextFundingTime`.
- **OKX:** `GET https://www.okx.com/api/v5/public/funding-rate?instId=BTC-USDT-SWAP` → returns `fundingRate`, `nextFundingTime`.

For each pair, compute:
- Current funding rate per exchange.
- **Spread** = best (most positive) funding minus worst (most negative) across exchanges — this is the arbitrage opportunity.
- **Annualized estimate** = funding rate × periods-per-day × 365 (most are 8h cycles = 3/day).
- Flag an "opportunity" when the spread exceeds a configurable threshold.

Handle rate limits, timeouts, and a single exchange being down gracefully (show last-known value + a stale indicator).


## Paper Trading Engine

- User (or an "auto" toggle) opens a simulated market-neutral position when an opportunity appears: **long the leg with negative/low funding, short the leg with positive/high funding** (or spot-long + perp-short on the same exchange for the simpler version — implement the cross-exchange version).
- Track each position: entry time, legs, notional (default simulated capital ₹X, configurable), accrued funding collected each cycle, and net simulated P&L using live prices.
- Allow manual or rule-based close; record realized P&L and keep a history/log.
- Show a portfolio summary: total simulated capital, open positions, cumulative funding earned, win rate.

## UI / UX Direction (this matters most)

Aim for a **professional crypto trading terminal** feel — the kind of interface that makes a client think "this team knows what they're doing."

- **Dark theme** base (near-black `#0a0b0f` background, elevated cards in a slightly lighter slate). Clean, high data density without clutter.
- **Monospace / tabular numbers** for all rates, prices, and P&L so columns align and feel precise (e.g. JetBrains Mono or `font-variant-numeric: tabular-nums`).
- **Color semantics:** green for positive funding/P&L, red for negative, a neutral amber for "stale data." Use a single confident accent color for primary actions and highlights.
- **Live feel:** subtle pulse/flash animation on a number when it updates; a "LIVE" indicator with a pulsing dot; a small "last updated Xs ago" timestamp. Smooth transitions, no jarring reflows.
- **Layout:**
  - Top bar: app name, LIVE status, total simulated P&L, refresh indicator.
  - Main grid: a **funding rate matrix** (rows = pairs, columns = exchanges, each cell showing rate + tiny sparkline), with opportunity rows highlighted.
  - An **Opportunities panel** sorted by spread, each with a one-click "Open simulated position."
  - **Positions panel** with live updating P&L bars.
  - A **chart area** showing funding spread over time for a selected pair.
- Clear **"SIMULATED — DEMO"** badge in the header so it's never mistaken for live trading.
- Fully **responsive** — must look great on a laptop on a sales call and acceptable on mobile.
- Add **loading skeletons** and graceful empty/error states. Polish the small things; this is a trust demo.

## Telegram Bot Spec

Same engine feeds Telegram. Implement:

- **Push alerts:** when a new opportunity crosses the threshold, send a formatted message — pair, funding per exchange, spread, annualized estimate, timestamp. Throttle so it doesn't spam (e.g. max one alert per pair per N minutes).
- **Commands:**
  - `/opportunities` — current top spreads.
  - `/rates BTC` — funding across all exchanges for a pair.
  - `/positions` — open simulated positions + running P&L.
  - `/status` — bot health, exchanges online, last poll time.
  - `/start` / `/help` — intro + command list.
- Format messages cleanly (bold headers, monospace numbers, emoji sparingly for signal: 🟢 opportunity, ⚪ neutral). Mark simulated P&L as SIMULATED.

## Architecture

- One **core engine module** (poll exchanges → compute opportunities → run simulation) that both the web API routes and the Telegram bot import. Don't duplicate logic.
- Web frontend reads engine state via API routes (poll or SSE/websocket for live push).
- Config (pairs, thresholds, poll interval, simulated capital) in one place / `.env`.

## Deliverables

- A clean, documented codebase with a `README` covering setup, env vars, and how to run the web app and the Telegram bot.
- Sensible defaults so it runs out of the box once `TELEGRAM_BOT_TOKEN` is set.
- `.env.example` included.

## Build Order

1. Core engine: exchange polling + opportunity computation (verify with console output).
2. Web dashboard UI (the funding matrix + opportunities + live feel).
3. Paper trading engine + positions UI.
4. Telegram bot on top of the same engine.
5. Polish pass on UI/UX, error states, and responsiveness.

Start with step 1, show me it pulling live rates correctly, then move on.
