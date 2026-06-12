"use client";

import { useState } from "react";
import { Briefcase, ChevronDown, ChevronUp, X } from "lucide-react";
import { AnimatedNumber } from "@/components/animated-number";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useNow } from "@/hooks/use-now";
import { fmtDuration, fmtMoney, fmtPnl, fmtPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EXCHANGE_LABELS, type PaperPosition } from "@/lib/types";

/** Centered-zero P&L bar: green grows right, red grows left. */
function PnlBar({ pnl, notional }: { pnl: number; notional: number }) {
  // Full bar = ±0.5% of notional, a meaningful range for funding arb.
  const range = notional * 0.005;
  const frac = Math.max(-1, Math.min(1, pnl / range));
  return (
    <div className="relative h-1 w-full overflow-hidden rounded-full bg-muted">
      <div className="absolute left-1/2 top-0 h-full w-px bg-border" />
      <div
        className={cn("absolute top-0 h-full rounded-full", pnl >= 0 ? "bg-pos" : "bg-neg")}
        style={
          frac >= 0
            ? { left: "50%", width: `${frac * 50}%` }
            : { right: "50%", width: `${-frac * 50}%` }
        }
      />
    </div>
  );
}

function OpenPosition({
  p,
  onClose,
  busy,
}: {
  p: PaperPosition;
  onClose: (id: string) => void;
  busy: boolean;
}) {
  const now = useNow(1000);
  return (
    <div className="rounded-lg border border-border/70 p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[13px] font-semibold">{p.pair}/USDT</span>
          {p.autoOpened ? (
            <Badge variant="outline" className="text-[9px] text-muted-foreground">
              AUTO
            </Badge>
          ) : null}
          <span className="text-[11px] text-muted-foreground">
            {fmtDuration(now - p.openedAt)} · {p.fundingEvents} funding cycle
            {p.fundingEvents === 1 ? "" : "s"}
          </span>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="size-6 text-muted-foreground hover:text-destructive"
          disabled={busy}
          onClick={() => onClose(p.id)}
          title="Close simulated position"
        >
          <X className="size-3.5" />
        </Button>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span>
          Long {EXCHANGE_LABELS[p.longLeg.exchange]}{" "}
          <span className="font-mono tnum text-foreground">@{fmtPrice(p.longLeg.entryPrice)}</span>
        </span>
        <span>
          Short {EXCHANGE_LABELS[p.shortLeg.exchange]}{" "}
          <span className="font-mono tnum text-foreground">@{fmtPrice(p.shortLeg.entryPrice)}</span>
        </span>
        <span>
          Notional{" "}
          <span className="font-mono tnum text-foreground">{fmtMoney(p.notional, 0)}</span>/leg
        </span>
        <span>
          Funding{" "}
          <AnimatedNumber
            value={Math.round(p.fundingAccrued * 1000)}
            className={cn("text-[11px]", p.fundingAccrued >= 0 ? "text-pos" : "text-neg")}
          >
            {fmtPnl(p.fundingAccrued, 3)}
          </AnimatedNumber>
        </span>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <PnlBar pnl={p.totalPnl} notional={p.notional} />
        <AnimatedNumber
          value={Math.round(p.totalPnl * 100)}
          className={cn(
            "shrink-0 text-[13px] font-semibold",
            p.totalPnl >= 0 ? "text-pos" : "text-neg",
          )}
        >
          {fmtPnl(p.totalPnl)}
        </AnimatedNumber>
      </div>
    </div>
  );
}

export function PositionsPanel({
  positions,
  onClose,
}: {
  positions: PaperPosition[];
  onClose: (id: string) => Promise<void>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const open = positions.filter((p) => p.status === "open");
  const closed = positions.filter((p) => p.status === "closed");

  const close = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await onClose(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to close position");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-3.5 [.border-b]:pb-3.5">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <Briefcase className="size-3.5 text-primary" />
            Positions
            <Badge variant="secondary" className="text-[10px]">
              SIMULATED
            </Badge>
          </CardTitle>
          <span className="text-[11px] text-muted-foreground">
            {open.length} open · {closed.length} closed
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        {open.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No open simulated positions. Open one from the Opportunities panel
            or enable auto-trade.
          </p>
        ) : (
          open.map((p) => (
            <OpenPosition key={p.id} p={p} onClose={(id) => void close(id)} busy={busyId === p.id} />
          ))
        )}
        {error ? <p className="text-xs text-destructive">{error}</p> : null}

        {closed.length > 0 ? (
          <div>
            <button
              className="flex w-full items-center justify-between rounded-md px-1 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              onClick={() => setShowHistory((v) => !v)}
            >
              <span>Trade history ({closed.length})</span>
              {showHistory ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            </button>
            {showHistory ? (
              <div className="mt-1 space-y-1">
                {closed.slice(0, 20).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-md bg-muted/40 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="font-mono font-medium">{p.pair}</span>
                    <span className="text-muted-foreground">
                      {EXCHANGE_LABELS[p.longLeg.exchange]} ⇄ {EXCHANGE_LABELS[p.shortLeg.exchange]}
                    </span>
                    <span className="text-muted-foreground">
                      {p.closedAt ? fmtDuration(p.closedAt - p.openedAt) : "—"}
                    </span>
                    <span
                      className={cn(
                        "font-mono tnum font-semibold",
                        (p.realizedPnl ?? 0) >= 0 ? "text-pos" : "text-neg",
                      )}
                    >
                      {fmtPnl(p.realizedPnl ?? 0)}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
