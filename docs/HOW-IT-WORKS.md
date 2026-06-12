# How FundingArb Works — Complete Walkthrough

This document explains every concept and every number in the demo: what
funding rates are, what an "opportunity" means, what a simulated position is,
and exactly how the paper-trading P&L is calculated.

> ⚠️ Reminder: everything financial in this app is **SIMULATED**. The market
> data is real and live; the money is not. No exchange accounts are connected
> and no orders are ever placed.

---

## 1. The strategy in plain language

Perpetual futures ("perps") are crypto contracts with no expiry date. To keep
a perp's price glued to the real spot price, exchanges use **funding
payments**: every 8 hours, one side of the market pays the other.

- When the funding rate is **positive**, traders who are **long pay** traders
  who are **short**.
- When it's **negative**, **shorts pay longs**.

Each exchange computes its own funding rate from its own order flow, so at
any moment Binance, Bybit and OKX usually show **different rates for the same
coin**. That difference is the arbitrage:

> **Go long on the exchange with the lowest funding rate and short on the
> exchange with the highest one.**

Because you are long and short the same coin at the same time, price moves
roughly cancel out (this is called being **market-neutral** or
**delta-neutral**). What's left is the funding: your short leg collects the
high funding rate while your long leg pays the low one (or even *collects*
when the low rate is negative). You pocket the difference every 8 hours —
regardless of whether the coin goes up or down.

### Worked example (real numbers from this demo)

At one point the demo showed SOL:

| Exchange | Funding rate / 8h |
| --- | --- |
| Bybit | **−0.0072%** (lowest) |
| Binance | −0.0039% |
| OKX | **+0.0068%** (highest) |

Strategy: **long SOL on Bybit, short SOL on OKX**.

- The short leg on OKX *collects* +0.0068% per cycle (longs pay shorts there).
- The long leg on Bybit *collects* another 0.0072% per cycle (rate is
  negative, so shorts pay longs — and we're long).
- Combined: **0.0140% of the position size, every 8 hours**, while SOL's
  price movement nets out across the two legs.

0.0140% × 3 cycles/day × 365 days ≈ **15.3% annualized** — that's the
"annualized estimate" shown in the UI.

---

## 2. Where the data comes from

The engine (`src/lib/engine/engine.ts`) polls three **public, read-only**
endpoints every 7 seconds (configurable) for each tracked pair (BTC, ETH,
SOL by default):

| Exchange | Endpoint | Fields used |
| --- | --- | --- |
| Binance Futures | `fapi.binance.com/fapi/v1/premiumIndex` | `lastFundingRate`, `markPrice`, `nextFundingTime` |
| Bybit | `api.bybit.com/v5/market/tickers?category=linear` | `fundingRate`, `markPrice`, `nextFundingTime` |
| OKX | `okx.com/api/v5/public/funding-rate` + `/public/mark-price` | `fundingRate`, `nextFundingTime`, `markPx` |

No API keys are involved — these are the same numbers anyone can see on the
exchanges' public pages.

**Resilience:** every request has a 6s timeout. If an exchange fails, its
last-known value is kept and marked **stale** (amber dot in the UI) after 30s
without a successful fetch; stale values are excluded from opportunity
computation so a frozen number can never create a fake opportunity. OKX is
geo-blocked on some networks, so the client automatically rotates between
`www.okx.com`, `my.okx.com` and `app.okx.com`.

On startup the engine also downloads the last 7 days of **settled funding
history** from all three exchanges to pre-fill the chart and sparklines, so
the dashboard never starts empty.

---

## 3. Spreads and opportunities

For each pair, on every poll (`src/lib/engine/opportunities.ts`):

```
spread = highest funding rate − lowest funding rate   (across exchanges)
```

- The exchange with the **lowest** rate becomes the proposed **long leg**.
- The exchange with the **highest** rate becomes the proposed **short leg**.
- **Annualized estimate** = `spread × 3 × 365` (8h cycles → 3 per day).

When the spread crosses the configured threshold (`OPPORTUNITY_THRESHOLD`,
default 0.0003 = 0.03% per cycle ≈ 33%/yr), the pair is flagged as an
**opportunity**: its row lights up in the matrix, it gets the 🟢 marker in
the Opportunities panel, and a Telegram alert fires (throttled to one per
pair per 10 minutes so it never spams).

The annualized figure is an *estimate*, not a promise: it assumes the current
spread persisted for a year, and ignores trading fees and slippage. Real
spreads decay and flip constantly — which is exactly why the demo shows them
live.

---

## 4. What a simulated position is

A position in this app (`src/lib/engine/paper.ts`) is the market-neutral
pair-trade described above, recorded as two **legs**:

```
Position
├─ pair          e.g. SOL
├─ notional      simulated size per leg, default $10,000
├─ longLeg       { exchange, entryPrice, entryFundingRate }   ← lowest-funding venue
├─ shortLeg      { exchange, entryPrice, entryFundingRate }   ← highest-funding venue
├─ entrySpread   the funding spread at the moment of opening
├─ fundingAccrued, pricePnl, totalPnl                          ← live, updated every poll
└─ status        open / closed (+ realizedPnl, closeReason)
```

**Opening** (the "Open simulated position" button, or auto-trade): the engine
records the two legs at the **current live mark prices** as simulated entry
prices. Nothing is sent anywhere — it's a bookkeeping entry.

**Closing** (the ✕ button, auto-trade rule, or never): the position's current
`totalPnl` is frozen as `realizedPnl`, and it moves to the trade history.

Positions survive restarts — they're persisted to `data/state.json`.

---

## 5. How the simulated P&L is computed

Total P&L has two components, recalculated on every poll (~7s):

### a) Funding P&L — the strategy's earnings

Each 8h cycle, the combined position earns approximately:

```
funding per cycle = (shortLegRate − longLegRate) × notional
```

Real funding settles in one lump every 8 hours, which would make a short demo
look frozen. So the engine accrues it **continuously, pro-rata per second**,
using the *live* rates of each leg:

```
accrual per poll = (shortRate − longRate) × notional × elapsed / 8h
```

Example: $10,000 notional, 0.0140% spread → $1.40 per 8h cycle → about
$0.0005 every poll. Small, but it visibly ticks, and it's the honest math:
over 8 hours the accrual sums to exactly one funding payment at the average
spread. The position card also counts how many full funding cycles have
elapsed.

If a leg's exchange goes stale, the accrual falls back to that leg's entry
rate rather than inventing data.

### b) Price P&L — the hedge residue

Both legs are marked to market against live prices:

```
long leg  P&L = (currentPrice − entryPrice) / entryPrice × notional
short leg P&L = (entryPrice − currentPrice) / entryPrice × notional
```

If both venues moved identically these would cancel to zero. In reality the
two exchanges' mark prices drift apart slightly (the **basis**), so price P&L
wobbles around zero — typically a few dollars on $10k. This is shown
honestly: it's the real residual risk of cross-exchange arbitrage, and
watching it stay near zero while funding accrues *is the proof the strategy
is market-neutral*.

```
totalPnl = fundingAccrued + pricePnl
```

The P&L bar on each position card scales to ±0.5% of notional.

### What the simulation deliberately ignores

To keep the demo readable it does **not** model: trading fees, bid/ask
slippage on entry/exit, withdrawal/transfer costs between exchanges, or
margin/liquidation mechanics. A production system must include all of these
— they typically shave a meaningful fraction off the gross spread.

---

## 6. Auto-trade (simulated)

The toggle in the top bar enables two rules, evaluated every poll:

- **Open** — if a pair's spread ≥ threshold and there is no open position on
  that pair, open one at the default notional (marked `AUTO` in the UI).
- **Close** — if an auto-opened position's live leg spread collapses below
  25% of the threshold, close it ("auto: spread collapsed") and realize the
  P&L. The edge is gone, so the simulated capital is freed.

Manually opened positions are never auto-closed.

---

## 7. Portfolio metrics

Shown in the stat strip (`src/components/portfolio-strip.tsx`):

| Metric | Definition |
| --- | --- |
| **Equity (simulated)** | starting capital ($100k default) + realized + unrealized P&L |
| **Unrealized P&L** | sum of `totalPnl` across open positions |
| **Realized P&L** | sum of `realizedPnl` across closed positions |
| **Funding earned** | total funding accrued across *all* positions, ever |
| **Win rate** | closed positions with positive realized P&L ÷ all closed |

---

## 8. The Telegram bot

The bot (`src/lib/telegram/bot.ts`) is not a separate system — it subscribes
to the **same engine's events**:

- `opportunity` event → 🟢 alert with both legs, spread, annualized estimate
  (max one alert per pair per 10 min).
- `positionOpened` / `positionClosed` → push notification with entry spread
  or realized P&L.

Commands query the same live state the dashboard reads:
`/opportunities`, `/rates BTC`, `/positions`, `/status`, `/help`. Every
message that mentions money carries the SIMULATED disclaimer.

Chats that send `/start` are stored in `data/state.json` and receive alerts
until the file is deleted.

---

## 9. Data flow, end to end

```
                 every 7s
Binance ─┐                      ┌─→ /api/state ──→ Dashboard (polls every 3.5s)
Bybit  ──┼─→  ENGINE  ──────────┼─→ /api/history ─→ Spread chart
OKX  ────┘   poll → compute     ├─→ events ───────→ Telegram alerts
             spreads → flag     └─→ paper engine ─→ positions, P&L
             opportunities           ↓
                                data/state.json (persistence)
```

One engine, one source of truth; the web UI and the bot are just two views
of it.

---

## 10. Glossary

| Term | Meaning |
| --- | --- |
| **Perpetual (perp)** | Futures contract with no expiry, kept near spot price via funding |
| **Funding rate** | Periodic payment between longs and shorts (here: per 8h, as a % of position) |
| **Mark price** | Exchange's fair-value price used for margining and (here) simulated fills |
| **Spread** | Highest minus lowest funding rate across exchanges for one pair |
| **Market-neutral / delta-neutral** | Long and short the same asset simultaneously, so price moves cancel |
| **Leg** | One half of the pair trade (the long on one exchange, or the short on another) |
| **Notional** | The size of each leg in USDT (simulated) |
| **Basis** | Small price difference between two venues' prices for the same asset |
| **Accrual** | Earning funding continuously pro-rata instead of in 8h lumps (demo visualization) |
| **Stale** | A value that hasn't refreshed within 30s — excluded from calculations |
