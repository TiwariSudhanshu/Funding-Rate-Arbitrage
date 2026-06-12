import { NextRequest, NextResponse } from "next/server";
import { getStartedEngine } from "@/lib/engine";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const pair = req.nextUrl.searchParams.get("pair") ?? "";
  const engine = await getStartedEngine();
  const history = engine.getHistory(pair);
  if (!history) {
    return NextResponse.json({ error: `Unknown pair: ${pair}` }, { status: 404 });
  }
  return NextResponse.json(history);
}
