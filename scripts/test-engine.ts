/**
 * Step-1 verification: run the core engine standalone and print live funding
 * rates + computed opportunities to the console.
 *
 *   npx tsx scripts/test-engine.ts
 */
import { getStartedEngine } from "../src/lib/engine";
import { EXCHANGES, EXCHANGE_LABELS, type EngineState } from "../src/lib/types";

const pct = (v: number) => `${(v * 100).toFixed(4)}%`;
const apr = (v: number) => `${(v * 100).toFixed(1)}%`;

function printState(state: EngineState): void {
  console.log(`\n=== Poll @ ${new Date(state.lastPollAt ?? Date.now()).toISOString()} ===`);
  const header = ["PAIR", ...EXCHANGES.map((e) => EXCHANGE_LABELS[e].padStart(12))].join(" | ");
  console.log(header);
  console.log("-".repeat(header.length));
  for (const pair of state.pairs) {
    const cells = EXCHANGES.map((ex) => {
      const s = state.matrix[pair]?.[ex];
      if (!s) return "—".padStart(12);
      return `${pct(s.fundingRate)}${s.stale ? "*" : " "}`.padStart(12);
    });
    console.log([pair.padEnd(4), ...cells].join(" | "));
  }
  console.log("\nOpportunities (sorted by spread):");
  for (const o of state.opportunities) {
    console.log(
      `  ${o.actionable ? "🟢" : "⚪"} ${o.pair.padEnd(4)} long ${EXCHANGE_LABELS[o.longExchange]} (${pct(o.longRate)}) / short ${EXCHANGE_LABELS[o.shortExchange]} (${pct(o.shortRate)})  spread=${pct(o.spread)}  ≈${apr(o.spreadAnnualized)} annualized`,
    );
  }
  console.log("\nExchange health:");
  for (const h of state.health) {
    console.log(
      `  ${h.ok ? "OK  " : "DOWN"} ${EXCHANGE_LABELS[h.exchange].padEnd(8)} ${h.lastError ? `last error: ${h.lastError}` : ""}`,
    );
  }
}

async function main() {
  console.log("Starting engine (public read-only endpoints, SIMULATION ONLY)...");
  const engine = await getStartedEngine();
  printState(engine.getState());

  console.log("\nWaiting for one more poll cycle to confirm live updates...");
  // The engine's poll timer is unref'd; keep the process alive while we wait.
  const keepAlive = setInterval(() => {}, 1_000);
  await new Promise<void>((resolve) => engine.once("state", () => resolve()));
  clearInterval(keepAlive);
  printState(engine.getState());

  engine.stop();
  console.log("\n✔ Engine verified. (* = stale value)");
  process.exit(0);
}

main().catch((err) => {
  console.error("Engine test failed:", err);
  process.exit(1);
});
