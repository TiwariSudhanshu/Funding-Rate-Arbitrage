import type { FundingSnapshot, TimePoint } from "@/lib/types";
import { getJson } from "./http";

const BASE = "https://api.bybit.com";

interface BybitTickersResponse {
  retCode: number;
  retMsg: string;
  result: {
    list: Array<{
      symbol: string;
      fundingRate: string;
      markPrice: string;
      nextFundingTime: string;
    }>;
  };
}

export function bybitSymbol(pair: string): string {
  return `${pair}USDT`;
}

export async function fetchBybitFunding(pair: string): Promise<FundingSnapshot> {
  const symbol = bybitSymbol(pair);
  const data = await getJson<BybitTickersResponse>(
    `${BASE}/v5/market/tickers?category=linear&symbol=${symbol}`,
  );
  if (data.retCode !== 0 || !data.result?.list?.length) {
    throw new Error(`Bybit error: ${data.retMsg || "empty response"}`);
  }
  const t = data.result.list[0];
  return {
    exchange: "bybit",
    pair,
    symbol,
    fundingRate: Number(t.fundingRate),
    markPrice: Number(t.markPrice) || null,
    nextFundingTime: Number(t.nextFundingTime) || null,
    fetchedAt: Date.now(),
  };
}

interface BybitFundingHistoryResponse {
  retCode: number;
  retMsg: string;
  result: {
    list: Array<{ fundingRate: string; fundingRateTimestamp: string }>;
  };
}

export async function fetchBybitFundingHistory(
  pair: string,
  sinceMs: number,
): Promise<TimePoint[]> {
  const symbol = bybitSymbol(pair);
  // Bybit rejects startTime without endTime; fetch latest 200 and filter.
  const data = await getJson<BybitFundingHistoryResponse>(
    `${BASE}/v5/market/funding/history?category=linear&symbol=${symbol}&limit=200`,
  );
  if (data.retCode !== 0) {
    throw new Error(`Bybit error: ${data.retMsg}`);
  }
  return (data.result?.list ?? [])
    .map((d) => ({ t: Number(d.fundingRateTimestamp), v: Number(d.fundingRate) }))
    .filter((p) => p.t >= sinceMs)
    .sort((a, b) => a.t - b.t);
}
