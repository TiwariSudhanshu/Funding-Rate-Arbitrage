"use client";

import { WifiOff } from "lucide-react";
import { FundingMatrix } from "@/components/funding-matrix";
import { OpportunitiesPanel } from "@/components/opportunities-panel";
import { PortfolioStrip } from "@/components/portfolio-strip";
import { PositionsPanel } from "@/components/positions-panel";
import { SpreadChart } from "@/components/spread-chart";
import { TopBar } from "@/components/top-bar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useEngineState } from "@/hooks/use-engine-state";

function DashboardSkeleton() {
  return (
    <div className="min-h-screen">
      <header className="h-14 border-b bg-background/85">
        <div className="mx-auto flex h-full max-w-[1600px] items-center gap-3 px-4">
          <Skeleton className="size-7 rounded-md" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="ml-auto h-4 w-44" />
        </div>
      </header>
      <main className="mx-auto max-w-[1600px] space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[76px] rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="space-y-4 xl:col-span-2">
            <Skeleton className="h-[260px] rounded-xl" />
            <Skeleton className="h-[380px] rounded-xl" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-[320px] rounded-xl" />
            <Skeleton className="h-[200px] rounded-xl" />
          </div>
        </div>
      </main>
    </div>
  );
}

export function Dashboard() {
  const { state, degraded, openPosition, closePosition, setAutoTrade } = useEngineState();

  if (!state) return <DashboardSkeleton />;

  return (
    <div className="min-h-screen">
      <TopBar state={state} onAutoTradeChange={(v) => void setAutoTrade(v)} />

      {degraded ? (
        <div className="border-b border-warn/30 bg-warn/10">
          <div className="mx-auto flex max-w-[1600px] items-center gap-2 px-4 py-2 text-xs text-warn">
            <WifiOff className="size-3.5" />
            Connection to the engine lost — showing last known data, reconnecting…
          </div>
        </div>
      ) : null}

      <main className="mx-auto max-w-[1600px] space-y-4 p-4">
        <PortfolioStrip portfolio={state.portfolio} />

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="space-y-4 xl:col-span-2">
            <FundingMatrix state={state} />
            <SpreadChart pairs={state.pairs} />
          </div>
          <div className="space-y-4">
            <OpportunitiesPanel state={state} onOpen={openPosition} />
            <PositionsPanel positions={state.positions} onClose={closePosition} />
          </div>
        </div>

        <Card className="rounded-lg border-border/60 px-4 py-3">
          <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
            <span className="font-semibold text-warn">SIMULATED DEMO.</span> All positions,
            balances and P&L on this dashboard are paper-traded simulations computed from live
            public market data (Binance, Bybit, OKX — read-only endpoints). No exchange accounts
            are connected and no real orders are ever placed. Past funding spreads do not
            guarantee future results. Not financial advice.
          </p>
        </Card>
      </main>
    </div>
  );
}
