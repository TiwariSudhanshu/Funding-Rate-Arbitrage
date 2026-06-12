/**
 * Runs once when the Next.js server boots: starts the polling engine and,
 * if TELEGRAM_BOT_TOKEN is configured, the Telegram bot on the same engine.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { getEngine } = await import("@/lib/engine");
  const engine = getEngine();

  const { startTelegramBot } = await import("@/lib/telegram/bot");
  startTelegramBot(engine);
}
