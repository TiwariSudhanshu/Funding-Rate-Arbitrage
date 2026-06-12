"use client";

import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtApr, fmtRate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EXCHANGE_LABELS, type EngineState } from "@/lib/types";

export function OpportunitiesPanel({
  state,
  onOpen,
}: {
  state: EngineState;
  onOpen: (pair: string) => Promise<void>;
}) {
  const [busyPair, setBusyPair] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = async (pair: string) => {
    setBusyPair(pair);
    setError(null);
    try {
      await onOpen(pair);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to open position");
    } finally {
      setBusyPair(null);
    }
  };

  const openPairs = new Set(
    state.positions.filter((p) => p.status === "open").map((p) => p.pair),
  );

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-3.5 [.border-b]:pb-3.5">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Zap className="size-3.5 text-primary" />
            Opportunities
          </CardTitle>
          <span className="text-[11px] text-muted-foreground tnum">
            threshold {fmtRate(state.opportunityThreshold)}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        {state.opportunities.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            Waiting for live funding data…
          </p>
        ) : (
          state.opportunities.map((o) => {
            const hasPosition = openPairs.has(o.pair);
            return (
              <div
                key={o.pair}
                className={cn(
                  "rounded-lg border border-border/70 p-3",
                  o.actionable && "border-primary/30 bg-primary/[0.04]",
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "size-1.5 rounded-full",
                        o.actionable ? "bg-pos live-dot" : "bg-muted-foreground/40",
                      )}
                    />
                    <span className="font-mono text-[13px] font-semibold">{o.pair}/USDT</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono tnum text-[13px] font-semibold text-primary">
                      {fmtRate(o.spread)}
                    </span>
                    <span
                      className={cn(
                        "ml-2 font-mono tnum text-[11px]",
                        o.spreadAnnualized >= 0 ? "text-pos" : "text-neg",
                      )}
                    >
                      ≈{fmtApr(o.spreadAnnualized)}/yr
                    </span>
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <ArrowUpRight className="size-3 text-pos" />
                    Long {EXCHANGE_LABELS[o.longExchange]}
                    <span className="ml-auto font-mono tnum text-foreground">
                      {fmtRate(o.longRate)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <ArrowDownRight className="size-3 text-neg" />
                    Short {EXCHANGE_LABELS[o.shortExchange]}
                    <span className="ml-auto font-mono tnum text-foreground">
                      {fmtRate(o.shortRate)}
                    </span>
                  </div>
                </div>
                <div className="mt-3">
                  {hasPosition ? (
                    <Badge variant="secondary" className="w-full justify-center py-1 text-[10px]">
                      POSITION OPEN
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant={o.actionable ? "default" : "outline"}
                      className="h-7 w-full text-xs"
                      disabled={busyPair === o.pair}
                      onClick={() => void open(o.pair)}
                    >
                      {busyPair === o.pair ? "Opening…" : "Open simulated position"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
        <p className="text-center text-[10px] text-muted-foreground">
          Simulated fills at live mark price — no real orders.
        </p>
      </CardContent>
    </Card>
  );
}
