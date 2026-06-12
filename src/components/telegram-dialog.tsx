"use client";

import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const ALERTS = [
  { emoji: "🟢", text: "New arbitrage opportunity crosses the threshold (max one alert per pair per 10 min)" },
  { emoji: "📈", text: "Simulated position opened — legs, notional, entry spread" },
  { emoji: "✅", text: "Simulated position closed — realized P&L and reason" },
];

const COMMANDS = [
  { cmd: "/start", desc: "Subscribe this chat to live alerts" },
  { cmd: "/opportunities", desc: "Current top funding spreads" },
  { cmd: "/rates BTC", desc: "Funding across all exchanges for a pair" },
  { cmd: "/positions", desc: "Open simulated positions + P&L" },
  { cmd: "/status", desc: "Exchanges online, last poll, auto-trade" },
  { cmd: "/help", desc: "Command list" },
];

/** Top-bar button that explains the Telegram bot and links to it. */
export function TelegramDialog({ username }: { username: string }) {
  if (!username) return null;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Send className="size-3.5" />
          <span className="hidden sm:inline">Telegram</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="size-4 text-primary" />
            Telegram bot — @{username}
          </DialogTitle>
          <DialogDescription>
            The same engine behind this dashboard also runs a Telegram bot. Open it,
            press <span className="font-mono text-foreground">START</span>, and you&apos;re
            subscribed — no account or API key needed. All P&amp;L is SIMULATED.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Pushes automatically
          </p>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            {ALERTS.map((a) => (
              <li key={a.emoji} className="flex gap-2">
                <span>{a.emoji}</span>
                <span>{a.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Commands
          </p>
          <div className="divide-y rounded-lg border border-border/70">
            {COMMANDS.map((c) => (
              <div key={c.cmd} className="flex items-baseline gap-3 px-3 py-1.5">
                <code className="w-32 shrink-0 font-mono text-xs text-primary">{c.cmd}</code>
                <span className="text-xs text-muted-foreground">{c.desc}</span>
              </div>
            ))}
          </div>
        </div>

        <DialogFooter showCloseButton>
          <Button asChild>
            <a
              href={`https://t.me/${username}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Send className="size-3.5" />
              Open in Telegram
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
