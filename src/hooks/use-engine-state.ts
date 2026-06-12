"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { EngineState } from "@/lib/types";

const POLL_MS = 3_500;

/**
 * Polls /api/state and exposes the live engine snapshot plus trade actions.
 * `degraded` turns true after repeated fetch failures (shows a banner) while
 * the last good snapshot stays on screen.
 */
export function useEngineState() {
  const [state, setState] = useState<EngineState | null>(null);
  const [degraded, setDegraded] = useState(false);
  const failures = useRef(0);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setState((await res.json()) as EngineState);
      failures.current = 0;
      setDegraded(false);
    } catch {
      failures.current += 1;
      if (failures.current >= 3) setDegraded(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const openPosition = useCallback(
    async (pair: string, notional?: number) => {
      const res = await fetch("/api/positions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pair, notional }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Failed to open position");
      }
      await refresh();
    },
    [refresh],
  );

  const closePosition = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/positions/${id}/close`, { method: "POST" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Failed to close position");
      }
      await refresh();
    },
    [refresh],
  );

  const setAutoTrade = useCallback(
    async (enabled: boolean) => {
      await fetch("/api/auto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      await refresh();
    },
    [refresh],
  );

  return { state, degraded, openPosition, closePosition, setAutoTrade };
}
