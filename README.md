# FundingArb — Cross-Exchange Funding Rate Arbitrage (Simulated Demo)

A client-facing **demo prototype** of a cross-exchange crypto funding-rate
arbitrage bot. It monitors live funding rates on **Binance, Bybit and OKX**,
flags cross-exchange spread opportunities, paper-trades them with live P&L
tracking, and pushes alerts to **Telegram** — all from one shared engine.

> ⚠️ **SIMULATION / PAPER TRADING ONLY.**
> Only public, read-only market-data endpoints are used. No API keys, no
> exchange accounts, no real orders, no real funds — ever. All balances and
> P&L are clearly labeled **SIMULATED**. Nothing here implies guaranteed
> returns; this is not financial advice.

## What's inside

| Part | Description |
| --- | --- |
| **Live dashboard** | Funding-rate matrix (pairs × exchanges) with sparklines, opportunity highlighting, 7-day spread chart, live-updating numbers |
| **Paper trading** | One-click simulated market-neutral positions (long low-funding leg, short high-funding leg), continuous funding accrual, mark-to-market P&L, trade history, win rate, optional auto-trade rules |
| **Telegram bot** | Push alerts when a spread crosses the threshold (throttled), plus `/opportunities`, `/rates`, `/positions`, `/status` commands |

All three are fed by **one core engine** (`src/lib/engine/`) that polls the
exchanges every few seconds, computes opportunities, and runs the simulation.

📘 **New here?** Read [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) — a full
walkthrough of the strategy, what a simulated position is, and exactly how
every number on the dashboard is computed (with worked examples).

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

That's it for the web demo — it runs with sensible defaults and no env vars.

### Verify the engine standalone (console)

```bash
npm run engine:test
```

Prints live funding rates per exchange, computed spreads, annualized
estimates and exchange health.

### Enable the Telegram bot

1. Create a bot with [@BotFather](https://t.me/BotFather) and copy the token.
2. `cp .env.example .env` and set `TELEGRAM_BOT_TOKEN=...`
3. Restart `npm run dev`. The bot starts with the web server (long polling).
4. Send `/start` to your bot to subscribe that chat to opportunity alerts.

**Bot commands:** `/opportunities` · `/rates BTC` · `/positions` · `/status` · `/help`

## Configuration

Everything lives in `.env` (see [`.env.example`](.env.example)) and is read by
`src/lib/config.ts`:

| Variable | Default | Meaning |
| --- | --- | --- |
| `PAIRS` | `BTC,ETH,SOL` | Base assets tracked (USDT perps) |
| `POLL_INTERVAL_MS` | `7000` | Exchange polling interval |
| `OPPORTUNITY_THRESHOLD` | `0.0003` | Spread per 8h cycle flagged as opportunity (0.03%) |
| `SIM_CAPITAL` | `100000` | Simulated starting capital (USDT) |
| `DEFAULT_NOTIONAL` | `10000` | Simulated notional per position leg |
| `ALERT_COOLDOWN_MIN` | `10` | Min minutes between Telegram alerts per pair |
| `TELEGRAM_BOT_TOKEN` | — | Optional; bot is disabled without it |
| `OKX_BASE_URL` | auto | Pin an OKX domain (`www`/`my`/`app.okx.com` are auto-tried, since `www` is geo-blocked on some networks) |

## How the numbers are computed

- **Funding rate** — current cycle rate from each exchange's public endpoint
  (`premiumIndex` on Binance, `v5/market/tickers` on Bybit,
  `public/funding-rate` on OKX). 8h cycles assumed (3/day).
- **Spread** — highest funding minus lowest funding across exchanges for a
  pair. The strategy shorts the high-funding venue and longs the low-funding
  venue, so the combined position collects ≈ `spread × notional` per cycle.
- **Annualized estimate** — `spread × 3 × 365` (an estimate, not a promise;
  ignores fees, slippage and rate drift).
- **Simulated P&L** — continuous pro-rata funding accrual (so the demo ticks
  visibly instead of jumping every 8h) plus mark-to-market price P&L of both
  legs against live mark prices.

## Architecture

```
src/lib/config.ts              one place for all tunables (env-driven)
src/lib/exchanges/             Binance / Bybit / OKX public API clients
src/lib/engine/
  engine.ts                    polling loop, matrix, history, events
  opportunities.ts             spread + annualized computation
  paper.ts                     simulated positions, accrual, portfolio
  store.ts                     JSON persistence (data/state.json)
src/lib/telegram/bot.ts        grammY bot — same engine, alerts + commands
src/instrumentation.ts         starts engine + bot with the Next.js server
src/app/api/...                state / history / positions / auto routes
src/components/                dashboard UI (shadcn/ui + lightweight-charts)
```

The engine is a process-wide singleton (`src/lib/engine/index.ts`); the web
API routes and the Telegram bot share its state and event stream. The
frontend polls `/api/state` every few seconds. Failures are handled
gracefully: an exchange going down keeps its last-known value with an amber
**stale** indicator, and the dashboard shows a reconnect banner if the engine
becomes unreachable.

Simulated positions and Telegram subscriptions persist across restarts in
`data/state.json` (gitignored).

## Production build

```bash
npm run build
npm start
```
