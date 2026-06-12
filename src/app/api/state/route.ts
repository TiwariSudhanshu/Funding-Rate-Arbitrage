import { NextResponse } from "next/server";
import { getStartedEngine } from "@/lib/engine";

export const dynamic = "force-dynamic";

export async function GET() {
  const engine = await getStartedEngine();
  return NextResponse.json(engine.getState());
}
