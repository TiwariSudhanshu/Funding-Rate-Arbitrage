import { Engine } from "./engine";

/**
 * Process-wide singleton. Stored on globalThis so Next.js dev-mode HMR and
 * separate route bundles all share the same engine (and its poller).
 */
const GLOBAL_KEY = Symbol.for("funding-arb.engine");

type GlobalWithEngine = typeof globalThis & {
  [GLOBAL_KEY]?: { engine: Engine; starting: Promise<void> };
};

export function getEngine(): Engine {
  const g = globalThis as GlobalWithEngine;
  if (!g[GLOBAL_KEY]) {
    const engine = new Engine();
    g[GLOBAL_KEY] = { engine, starting: engine.start() };
  }
  return g[GLOBAL_KEY].engine;
}

/** Await this when you need the first poll to have completed. */
export async function getStartedEngine(): Promise<Engine> {
  const g = globalThis as GlobalWithEngine;
  getEngine();
  await g[GLOBAL_KEY]!.starting;
  return g[GLOBAL_KEY]!.engine;
}
