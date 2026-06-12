"use client";

import { AnimatedNumber } from "@/components/animated-number";
import { Sparkline } from "@/components/sparkline";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNow } from "@/hooks/use-now";
import { fmtApr, fmtCountdown, fmtRate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  EXCHANGES,
  EXCHANGE_LABELS,
  type EngineState,
  type ExchangePairState,
} from "@/lib/types";

function RateCell({ s, spark }: { s: ExchangePairState | undefined; spark?: number[] }) {
  const now = useNow(30_000);
  if (!s) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className={cn("flex flex-col items-end gap-0.5", s.stale && "opacity-60")}>
          <span className="flex items-center gap-1.5">
            {s.stale ? <span className="size-1.5 rounded-full bg-warn" title="stale" /> : null}
            <AnimatedNumber
              value={s.fundingRate}
              className={cn(
                "text-[13px]",
                s.fundingRate > 0 ? "text-pos" : s.fundingRate < 0 ? "text-neg" : "text-muted-foreground",
              )}
            >
              {fmtRate(s.fundingRate)}
            </AnimatedNumber>
          </span>
          <Sparkline values={spark} />
        </div>
      </TooltipTrigger>
      <TooltipContent side="top" className="text-xs">
        <div className="space-y-0.5">
          <div>{s.symbol}</div>
          <div>mark {s.markPrice ? s.markPrice.toLocaleString("en-US") : "—"}</div>
          <div>next funding in {fmtCountdown(s.nextFundingTime, now)}</div>
          {s.stale ? <div className="text-warn">⚠ last known value (stale)</div> : null}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

export function FundingMatrix({ state }: { state: EngineState }) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="border-b py-3.5 [.border-b]:pb-3.5">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold">Funding Rate Matrix</CardTitle>
          <span className="text-[11px] text-muted-foreground">
            per 8h cycle · live from public endpoints
          </span>
        </div>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5 text-left font-medium">Pair</th>
                {EXCHANGES.map((e) => (
                  <th key={e} className="px-4 py-2.5 text-right font-medium">
                    {EXCHANGE_LABELS[e]}
                  </th>
                ))}
                <th className="px-4 py-2.5 text-right font-medium">Spread</th>
                <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">
                  Annualized
                </th>
              </tr>
            </thead>
            <tbody>
              {state.pairs.map((pair) => {
                const opp = state.opportunities.find((o) => o.pair === pair);
                return (
                  <tr
                    key={pair}
                    className={cn(
                      "border-b border-border/60 last:border-b-0 transition-colors hover:bg-muted/40",
                      opp?.actionable && "opportunity-row",
                    )}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-semibold">
                          {pair}
                          <span className="text-muted-foreground">/USDT</span>
                        </span>
                        {opp?.actionable ? (
                          <Badge className="bg-primary/15 text-primary text-[9px] font-bold tracking-wider">
                            OPPORTUNITY
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    {EXCHANGES.map((e) => (
                      <td key={e} className="px-4 py-3 text-right">
                        <RateCell s={state.matrix[pair]?.[e]} spark={state.sparklines[pair]?.[e]} />
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right">
                      {opp ? (
                        <AnimatedNumber
                          value={opp.spread}
                          className={cn(
                            "text-[13px] font-semibold",
                            opp.actionable ? "text-primary" : "text-foreground",
                          )}
                        >
                          {fmtRate(opp.spread)}
                        </AnimatedNumber>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 text-right sm:table-cell">
                      {opp ? (
                        <span
                          className={cn(
                            "font-mono tnum text-[13px]",
                            opp.spreadAnnualized >= 0 ? "text-pos" : "text-neg",
                          )}
                        >
                          ≈{fmtApr(opp.spreadAnnualized)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
