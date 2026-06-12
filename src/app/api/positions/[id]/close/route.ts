import { NextRequest, NextResponse } from "next/server";
import { getStartedEngine } from "@/lib/engine";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const engine = await getStartedEngine();
    const position = engine.closePosition(id);
    return NextResponse.json(position);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to close position";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
