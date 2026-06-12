import { NextRequest, NextResponse } from "next/server";
import { getStartedEngine } from "@/lib/engine";

export const dynamic = "force-dynamic";

/** Open a simulated position: { pair: "BTC", notional?: 10000 }. */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { pair?: string; notional?: number };
    if (!body.pair) {
      return NextResponse.json({ error: "pair is required" }, { status: 400 });
    }
    const engine = await getStartedEngine();
    const position = engine.openPosition(body.pair, body.notional);
    return NextResponse.json(position, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to open position";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
