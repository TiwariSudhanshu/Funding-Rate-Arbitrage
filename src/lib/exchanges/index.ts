import type { ExchangeId, FundingSnapshot, TimePoint } from "@/lib/types";
import { fetchBinanceFunding, fetchBinanceFundingHistory } from "./binance";
import { fetchBybitFunding, fetchBybitFundingHistory } from "./bybit";
import { fetchOkxFunding, fetchOkxFundingHistory } from "./okx";

export const fundingFetchers: Record<
  ExchangeId,
  (pair: string) => Promise<FundingSnapshot>
> = {
  binance: fetchBinanceFunding,
  bybit: fetchBybitFunding,
  okx: fetchOkxFunding,
};

export const historyFetchers: Record<
  ExchangeId,
  (pair: string, sinceMs: number) => Promise<TimePoint[]>
> = {
  binance: fetchBinanceFundingHistory,
  bybit: fetchBybitFundingHistory,
  okx: fetchOkxFundingHistory,
};
