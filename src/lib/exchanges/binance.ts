import type { FundingSnapshot, TimePoint } from "@/lib/types";
import { getJson } from "./http";

const BASE = "https://fapi.binance.com";

interface PremiumIndexResponse {
  symbol: string;
  markPrice: string;
  lastFundingRate: string;
  nextFundingTime: number;
}

export function binanceSymbol(pair: string): string {
  return `${pair}USDT`;
}

export async function fetchBinanceFunding(pair: string): Promise<FundingSnapshot> {
  const symbol = binanceSymbol(pair);
  const data = await getJson<PremiumIndexResponse>(
    `${BASE}/fapi/v1/premiumIndex?symbol=${symbol}`,
  );
  return {
    exchange: "binance",
    pair,
    symbol,
    fundingRate: Number(data.lastFundingRate),
    markPrice: Number(data.markPrice) || null,
    nextFundingTime: data.nextFundingTime || null,
    fetchedAt: Date.now(),
  };
}

interface FundingRateHistoryItem {
  fundingTime: number;
  fundingRate: string;
}

/** Historical settled funding rates (typically one point per 8h). */
export async function fetchBinanceFundingHistory(
  pair: string,
  sinceMs: number,
): Promise<TimePoint[]> {
  const symbol = binanceSymbol(pair);
  const data = await getJson<FundingRateHistoryItem[]>(
    `${BASE}/fapi/v1/fundingRate?symbol=${symbol}&startTime=${sinceMs}&limit=1000`,
  );
  return data
    .map((d) => ({ t: d.fundingTime, v: Number(d.fundingRate) }))
    .sort((a, b) => a.t - b.t);
}
