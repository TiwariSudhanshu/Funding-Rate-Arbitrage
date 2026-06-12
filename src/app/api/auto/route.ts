import { NextRequest, NextResponse } from "next/server";
import { getStartedEngine } from "@/lib/engine";

export const dynamic = "force-dynamic";

/** Toggle simulated auto-trading: { enabled: boolean }. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { enabled?: boolean };
  if (typeof body.enabled !== "boolean") {
    return NextResponse.json({ error: "enabled (boolean) is required" }, { status: 400 });
  }
  const engine = await getStartedEngine();
  engine.setAutoTrade(body.enabled);
  return NextResponse.json({ autoTrade: engine.autoTrade });
}
