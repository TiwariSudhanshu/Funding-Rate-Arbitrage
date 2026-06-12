"use client";

import { ArrowRightLeft } from "lucide-react";
import { AnimatedNumber } from "@/components/animated-number";
import { TelegramDialog } from "@/components/telegram-dialog";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNow } from "@/hooks/use-now";
import { fmtPnl, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EXCHANGE_LABELS, type EngineState } from "@/lib/types";

export function TopBar({
  state,
  onAutoTradeChange,
}: {
  state: EngineState;
  onAutoTradeChange: (enabled: boolean) => void;
}) {
  const now = useNow(1000);
  const totalPnl = state.portfolio.realizedPnl + state.portfolio.unrealizedPnl;
  const live =
    state.lastPollAt !== null && now - state.lastPollAt < state.pollIntervalMs * 3;

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-4">
        <div className="flex size-7 items-center justify-center rounded-md bg-primary/15 text-primary">
          <ArrowRightLeft className="size-4" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold tracking-tight">FundingArb</span>
          <span className="hidden text-xs text-muted-foreground md:inline">
            cross-exchange funding monitor
          </span>
        </div>
        <Badge
          variant="outline"
          className="border-warn/50 bg-warn/10 text-warn text-[10px] font-semibold tracking-wider"
        >
          SIMULATED — DEMO
        </Badge>

        <div className="ml-auto flex items-center gap-4">
          <div className="hidden items-center gap-1.5 sm:flex">
            {state.health.map((h) => (
              <Tooltip key={h.exchange}>
                <TooltipTrigger asChild>
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      h.ok ? "bg-pos" : "bg-neg",
                    )}
                  />
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  {EXCHANGE_LABELS[h.exchange]}:{" "}
                  {h.ok ? `online (${timeAgo(h.lastSuccessAt, now)})` : h.lastError ?? "down"}
                </TooltipContent>
              </Tooltip>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span
              className={cn(
                "size-2 rounded-full",
                live ? "bg-pos live-dot" : "bg-warn",
              )}
            />
            <span className="text-xs font-medium">{live ? "LIVE" : "STALE"}</span>
            <span className="hidden text-xs text-muted-foreground tnum sm:inline">
              {timeAgo(state.lastPollAt, now)}
            </span>
          </div>

          <div className="hidden flex-col items-end leading-tight md:flex">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Total P&L (sim)
            </span>
            <AnimatedNumber
              value={Math.round(totalPnl * 100)}
              className={cn("text-sm font-semibold", totalPnl >= 0 ? "text-pos" : "text-neg")}
            >
              {fmtPnl(totalPnl)}
            </AnimatedNumber>
          </div>

          <label className="flex cursor-pointer items-center gap-2">
            <span className="hidden text-xs text-muted-foreground lg:inline">
              Auto-trade (sim)
            </span>
            <Switch checked={state.autoTrade} onCheckedChange={onAutoTradeChange} />
          </label>

          <TelegramDialog username={state.telegramBotUsername} />
        </div>
      </div>
    </header>
  );
}
