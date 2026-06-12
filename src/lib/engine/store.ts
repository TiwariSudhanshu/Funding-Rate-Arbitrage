import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { config } from "@/lib/config";
import type { PaperPosition } from "@/lib/types";

/**
 * Lightweight JSON persistence so simulated positions and Telegram
 * subscriptions survive a restart. Not a database on purpose — demo scope.
 */
export interface PersistedState {
  positions: PaperPosition[];
  autoTrade: boolean;
  telegramChatIds: number[];
}

const EMPTY: PersistedState = { positions: [], autoTrade: false, telegramChatIds: [] };

function filePath(): string {
  return path.resolve(process.cwd(), config.dataDir, "state.json");
}

export async function loadState(): Promise<PersistedState> {
  try {
    const raw = await readFile(filePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      positions: Array.isArray(parsed.positions) ? parsed.positions : [],
      autoTrade: !!parsed.autoTrade,
      telegramChatIds: Array.isArray(parsed.telegramChatIds) ? parsed.telegramChatIds : [],
    };
  } catch {
    return { ...EMPTY };
  }
}

let saveTimer: NodeJS.Timeout | null = null;
let pending: PersistedState | null = null;

/** Debounced save — at most one disk write per second. */
export function saveState(state: PersistedState): void {
  pending = state;
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    const snapshot = pending;
    pending = null;
    if (!snapshot) return;
    try {
      const file = filePath();
      await mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.tmp`;
      await writeFile(tmp, JSON.stringify(snapshot, null, 2), "utf8");
      await rename(tmp, file);
    } catch (err) {
      console.error("[store] failed to persist state:", err);
    }
  }, 1_000);
}
