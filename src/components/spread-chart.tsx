"use client";

import { useEffect, useRef, useState } from "react";
import {
  AreaSeries,
  LineSeries,
  createChart,
  type UTCTimestamp,
} from "lightweight-charts";
import { LineChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  EXCHANGES,
  EXCHANGE_LABELS,
  type ExchangeId,
  type PairHistory,
  type TimePoint,
} from "@/lib/types";

const EXCHANGE_COLORS: Record<ExchangeId, string> = {
  binance: "#f0b90b",
  bybit: "#f97316",
  okx: "#a78bfa",
};
const SPREAD_COLOR = "#22d3ee";

/** Convert engine points (ms, decimal rate) to chart points (s, percent). */
function toSeries(points: TimePoint[]): { time: UTCTimestamp; value: number }[] {
  const out: { time: UTCTimestamp; value: number }[] = [];
  let lastT = -1;
  for (const p of points) {
    const t = Math.floor(p.t / 1000);
    if (!Number.isFinite(p.v)) continue;
    if (t <= lastT) {
      // keep the most recent value for a duplicate timestamp
      out[out.length - 1] = { time: t as UTCTimestamp, value: p.v * 100 };
      continue;
    }
    lastT = t;
    out.push({ time: t as UTCTimestamp, value: p.v * 100 });
  }
  return out;
}

export function SpreadChart({ pairs }: { pairs: string[] }) {
  const [pair, setPair] = useState(pairs[0] ?? "BTC");
  const [empty, setEmpty] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { color: "transparent" },
        textColor: "#828a9b",
        fontSize: 10,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: "#171c27" },
        horzLines: { color: "#171c27" },
      },
      rightPriceScale: { borderColor: "#1d2330" },
      timeScale: { borderColor: "#1d2330", timeVisible: true, secondsVisible: false },
      crosshair: {
        horzLine: { labelBackgroundColor: "#1a2230" },
        vertLine: { labelBackgroundColor: "#1a2230" },
      },
      localization: { priceFormatter: (v: number) => `${v.toFixed(4)}%` },
    });

    const spreadSeries = chart.addSeries(AreaSeries, {
      lineColor: SPREAD_COLOR,
      topColor: "rgba(34, 211, 238, 0.25)",
      bottomColor: "rgba(34, 211, 238, 0.02)",
      lineWidth: 2,
      priceFormat: { type: "price", precision: 4, minMove: 0.0001 },
    });
    const rateSeries = EXCHANGES.map((e) =>
      chart.addSeries(LineSeries, {
        color: EXCHANGE_COLORS[e],
        lineWidth: 1,
        priceFormat: { type: "price", precision: 4, minMove: 0.0001 },
        priceLineVisible: false,
        lastValueVisible: false,
      }),
    );

    let disposed = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/history?pair=${pair}`, { cache: "no-store" });
        if (!res.ok || disposed) return;
        const history = (await res.json()) as PairHistory;
        if (disposed) return;
        const spreadData = toSeries(history.spread);
        spreadSeries.setData(spreadData);
        EXCHANGES.forEach((e, i) => {
          rateSeries[i].setData(toSeries(history.rates[e] ?? []));
        });
        setEmpty(spreadData.length === 0);
        chart.timeScale().fitContent();
      } catch {
        // transient fetch failure — next refresh will retry
      }
    };
    void load();
    const timer = setInterval(() => void load(), 60_000);

    return () => {
      disposed = true;
      clearInterval(timer);
      chart.remove();
    };
  }, [pair]);

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-3.5 [.border-b]:pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <LineChart className="size-3.5 text-primary" />
            Funding Spread — {pair}/USDT
          </CardTitle>
          <div className="flex items-center gap-1">
            {pairs.map((p) => (
              <Button
                key={p}
                size="sm"
                variant={p === pair ? "secondary" : "ghost"}
                className={cn("h-6 px-2.5 font-mono text-[11px]", p === pair && "text-primary")}
                onClick={() => setPair(p)}
              >
                {p}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-4">
        <div className="relative">
          <div ref={containerRef} className="h-[280px] w-full" />
          {empty ? (
            <p className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
              Collecting history…
            </p>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded" style={{ background: SPREAD_COLOR }} />
            Cross-exchange spread
          </span>
          {EXCHANGES.map((e) => (
            <span key={e} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: EXCHANGE_COLORS[e] }} />
              {EXCHANGE_LABELS[e]} funding
            </span>
          ))}
          <span className="ml-auto">7d history + live · % per 8h cycle</span>
        </div>
      </CardContent>
    </Card>
  );
}
