import { Bot } from "grammy";
import { config } from "@/lib/config";
import type { Engine } from "@/lib/engine/engine";
import { fmtApr, fmtCountdown, fmtPnl, fmtRate, timeAgo } from "@/lib/format";
import { EXCHANGE_LABELS, type Opportunity, type PaperPosition } from "@/lib/types";

const SIM_FOOTER = "\n<i>⚠️ SIMULATED paper trading — no real orders are placed.</i>";

const GLOBAL_KEY = Symbol.for("funding-arb.telegram");
type GlobalWithBot = typeof globalThis & { [GLOBAL_KEY]?: Bot };

/**
 * Telegram bot on top of the same engine that feeds the dashboard.
 * Long-polling via grammY; safe to call repeatedly (singleton per process).
 */
export function startTelegramBot(engine: Engine): Bot | null {
  const g = globalThis as GlobalWithBot;
  if (g[GLOBAL_KEY]) return g[GLOBAL_KEY];

  const token = config.telegramBotToken;
  if (!token) {
    console.log("[telegram] TELEGRAM_BOT_TOKEN not set — bot disabled (web demo still runs).");
    return null;
  }

  const bot = new Bot(token);
  g[GLOBAL_KEY] = bot;

  const lastAlertAt = new Map<string, number>(); // pair -> epoch ms

  const broadcast = async (text: string) => {
    for (const chatId of engine.telegramChatIds) {
      try {
        await bot.api.sendMessage(chatId, text, { parse_mode: "HTML" });
      } catch (err) {
        console.warn(`[telegram] failed to message chat ${chatId}:`, err);
      }
    }
  };

  // --- Push alerts (throttled per pair) -----------------------------------
  engine.on("opportunity", (opp: Opportunity) => {
    const last = lastAlertAt.get(opp.pair) ?? 0;
    if (Date.now() - last < config.alertCooldownMs) return;
    lastAlertAt.set(opp.pair, Date.now());
    void broadcast(formatOpportunityAlert(opp));
  });

  engine.on("positionOpened", (p: PaperPosition) => {
    void broadcast(
      `📈 <b>Simulated position opened — ${p.pair}</b>${p.autoOpened ? " (auto)" : ""}\n` +
        `Long ${EXCHANGE_LABELS[p.longLeg.exchange]} / Short ${EXCHANGE_LABELS[p.shortLeg.exchange]}\n` +
        `Notional: <code>$${p.notional.toLocaleString("en-US")}</code> per leg · entry spread <code>${fmtRate(p.entrySpread)}</code>/8h` +
        SIM_FOOTER,
    );
  });

  engine.on("positionClosed", (p: PaperPosition) => {
    const pnl = p.realizedPnl ?? 0;
    void broadcast(
      `${pnl >= 0 ? "✅" : "🔻"} <b>Simulated position closed — ${p.pair}</b>\n` +
        `Realized P&L: <code>${fmtPnl(pnl)}</code> (${p.closeReason ?? "closed"})` +
        SIM_FOOTER,
    );
  });

  // --- Commands ------------------------------------------------------------
  bot.command("start", async (ctx) => {
    engine.addTelegramChat(ctx.chat.id);
    await ctx.reply(
      "👋 <b>FundingArb — cross-exchange funding-rate arbitrage monitor</b>\n\n" +
        "You are now subscribed to live opportunity alerts.\n\n" +
        commandList() +
        SIM_FOOTER,
      { parse_mode: "HTML" },
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(commandList() + SIM_FOOTER, { parse_mode: "HTML" });
  });

  bot.command("opportunities", async (ctx) => {
    const state = engine.getState();
    if (!state.opportunities.length) {
      await ctx.reply("No funding data yet — try again in a few seconds.");
      return;
    }
    const lines = state.opportunities.map((o) => {
      const dot = o.actionable ? "🟢" : "⚪";
      return (
        `${dot} <b>${o.pair}</b> — spread <code>${fmtRate(o.spread)}</code>/8h ≈ <code>${fmtApr(o.spreadAnnualized)}</code>/yr\n` +
        `    Long ${EXCHANGE_LABELS[o.longExchange]} <code>${fmtRate(o.longRate)}</code> · Short ${EXCHANGE_LABELS[o.shortExchange]} <code>${fmtRate(o.shortRate)}</code>`
      );
    });
    await ctx.reply(`<b>Current spreads</b>\n\n${lines.join("\n")}${SIM_FOOTER}`, {
      parse_mode: "HTML",
    });
  });

  bot.command("rates", async (ctx) => {
    const arg = (ctx.match ?? "").trim().toUpperCase();
    const state = engine.getState();
    const pair = arg || state.pairs[0];
    const states = state.matrix[pair];
    if (!states) {
      await ctx.reply(
        `Unknown pair <code>${escapeHtml(arg)}</code>. Tracked: ${state.pairs.join(", ")}`,
        { parse_mode: "HTML" },
      );
      return;
    }
    const lines = Object.values(states).map((s) => {
      const staleTag = s.stale ? " ⚠️ stale" : "";
      return `• ${EXCHANGE_LABELS[s.exchange].padEnd(8)} <code>${fmtRate(s.fundingRate)}</code>/8h · next funding in ${fmtCountdown(s.nextFundingTime)}${staleTag}`;
    });
    await ctx.reply(
      `<b>${pair} funding rates</b>\n\n${lines.join("\n") || "No data yet."}`,
      { parse_mode: "HTML" },
    );
  });

  bot.command("positions", async (ctx) => {
    const state = engine.getState();
    const open = state.positions.filter((p) => p.status === "open");
    const pf = state.portfolio;
    const header =
      `<b>Portfolio (SIMULATED)</b>\n` +
      `Equity <code>$${pf.equity.toLocaleString("en-US", { maximumFractionDigits: 0 })}</code> · ` +
      `Unrealized <code>${fmtPnl(pf.unrealizedPnl)}</code> · Realized <code>${fmtPnl(pf.realizedPnl)}</code>\n` +
      `Funding earned <code>${fmtPnl(pf.fundingEarned)}</code>` +
      (pf.winRate !== null ? ` · Win rate <code>${(pf.winRate * 100).toFixed(0)}%</code>` : "");
    if (!open.length) {
      await ctx.reply(`${header}\n\nNo open simulated positions.${SIM_FOOTER}`, {
        parse_mode: "HTML",
      });
      return;
    }
    const lines = open.map(
      (p) =>
        `📊 <b>${p.pair}</b> — long ${EXCHANGE_LABELS[p.longLeg.exchange]} / short ${EXCHANGE_LABELS[p.shortLeg.exchange]}\n` +
        `    P&L <code>${fmtPnl(p.totalPnl)}</code> (funding <code>${fmtPnl(p.fundingAccrued)}</code>) · opened ${timeAgo(p.openedAt)}`,
    );
    await ctx.reply(`${header}\n\n${lines.join("\n")}${SIM_FOOTER}`, { parse_mode: "HTML" });
  });

  bot.command("status", async (ctx) => {
    const state = engine.getState();
    const health = state.health
      .map(
        (h) =>
          `${h.ok ? "🟢" : "🔴"} ${EXCHANGE_LABELS[h.exchange].padEnd(8)} ` +
          (h.ok
            ? `ok (${timeAgo(h.lastSuccessAt)})`
            : `down${h.lastError ? ` — ${escapeHtml(h.lastError)}` : ""}`),
      )
      .join("\n");
    await ctx.reply(
      `<b>Engine status</b>\n\n${health}\n\n` +
        `Pairs: <code>${state.pairs.join(", ")}</code>\n` +
        `Last poll: ${timeAgo(state.lastPollAt)} · interval ${state.pollIntervalMs / 1000}s\n` +
        `Auto-trade (sim): ${state.autoTrade ? "ON" : "OFF"}\n` +
        `Uptime: ${timeAgo(state.startedAt).replace(" ago", "")}`,
      { parse_mode: "HTML" },
    );
  });

  bot.catch((err) => {
    console.error("[telegram] bot error:", err.message);
  });

  void bot.start({
    drop_pending_updates: true,
    onStart: (me) => console.log(`[telegram] bot @${me.username} started (long polling)`),
  });

  return bot;
}

function commandList(): string {
  return (
    "<b>Commands</b>\n" +
    "/opportunities — current top funding spreads\n" +
    "/rates BTC — funding across all exchanges for a pair\n" +
    "/positions — open simulated positions + P&L\n" +
    "/status — engine health, exchanges online, last poll\n" +
    "/help — this list"
  );
}

function formatOpportunityAlert(o: Opportunity): string {
  return (
    `🟢 <b>Arbitrage opportunity — ${o.pair}</b>\n\n` +
    `Long ${EXCHANGE_LABELS[o.longExchange]} <code>${fmtRate(o.longRate)}</code> · ` +
    `Short ${EXCHANGE_LABELS[o.shortExchange]} <code>${fmtRate(o.shortRate)}</code>\n` +
    `Spread: <code>${fmtRate(o.spread)}</code> per 8h ≈ <code>${fmtApr(o.spreadAnnualized)}</code> annualized\n` +
    `${new Date(o.computedAt).toUTCString()}` +
    SIM_FOOTER
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
