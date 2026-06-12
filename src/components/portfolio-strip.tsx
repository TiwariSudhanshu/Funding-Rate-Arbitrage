"use client";

import { AnimatedNumber } from "@/components/animated-number";
import { Card } from "@/components/ui/card";
import { fmtMoney, fmtPnl } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PortfolioSummary } from "@/lib/types";

function Stat({
  label,
  value,
  raw,
  tone,
  sub,
}: {
  label: string;
  value: string;
  raw: number;
  tone?: "pos" | "neg" | "neutral";
  sub?: string;
}) {
  return (
    <Card className="gap-1 rounded-lg border-border/80 px-4 py-3">
      <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <AnimatedNumber
        value={Math.round(raw * 100)}
        className={cn(
          "text-lg font-semibold",
          tone === "pos" && "text-pos",
          tone === "neg" && "text-neg",
        )}
      >
        {value}
      </AnimatedNumber>
      {sub ? <span className="text-[11px] text-muted-foreground">{sub}</span> : null}
    </Card>
  );
}

export function PortfolioStrip({ portfolio }: { portfolio: PortfolioSummary }) {
  const pnlTone = (v: number): "pos" | "neg" | "neutral" =>
    v > 0 ? "pos" : v < 0 ? "neg" : "neutral";
  return (
    <section aria-label="Simulated portfolio summary">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <Stat
          label="Equity (simulated)"
          value={fmtMoney(portfolio.equity, 0)}
          raw={portfolio.equity}
          sub={`start ${fmtMoney(portfolio.startingCapital, 0)}`}
        />
        <Stat
          label="Unrealized P&L (sim)"
          value={fmtPnl(portfolio.unrealizedPnl)}
          raw={portfolio.unrealizedPnl}
          tone={pnlTone(portfolio.unrealizedPnl)}
          sub={`${portfolio.openPositions} open position${portfolio.openPositions === 1 ? "" : "s"}`}
        />
        <Stat
          label="Realized P&L (sim)"
          value={fmtPnl(portfolio.realizedPnl)}
          raw={portfolio.realizedPnl}
          tone={pnlTone(portfolio.realizedPnl)}
          sub={`${portfolio.closedPositions} closed`}
        />
        <Stat
          label="Funding earned (sim)"
          value={fmtPnl(portfolio.fundingEarned)}
          raw={portfolio.fundingEarned}
          tone={pnlTone(portfolio.fundingEarned)}
          sub="accrued across all positions"
        />
        <Stat
          label="Win rate"
          value={portfolio.winRate === null ? "—" : `${(portfolio.winRate * 100).toFixed(0)}%`}
          raw={portfolio.winRate ?? 0}
          sub={
            portfolio.winRate === null
              ? "no closed trades yet"
              : `${portfolio.wins}W / ${portfolio.losses}L`
          }
        />
      </div>
    </section>
  );
}
