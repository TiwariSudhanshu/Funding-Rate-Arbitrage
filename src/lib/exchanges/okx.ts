import type { FundingSnapshot, TimePoint } from "@/lib/types";
import { getJson } from "./http";

/**
 * OKX is geo-blocked on some networks (www.okx.com can be unreachable while
 * regional domains still serve the same public API). We rotate through base
 * URLs on failure and stick with whichever one works.
 */
const BASES = process.env.OKX_BASE_URL
  ? [process.env.OKX_BASE_URL]
  : ["https://www.okx.com", "https://my.okx.com", "https://app.okx.com"];

let baseIndex = 0;

async function okxGet<T extends { code: string; msg?: string }>(
  pathAndQuery: string,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < BASES.length; attempt++) {
    const base = BASES[(baseIndex + attempt) % BASES.length];
    try {
      const data = await getJson<T>(`${base}${pathAndQuery}`);
      if (data.code !== "0") throw new Error(`OKX error: ${data.msg || data.code}`);
      baseIndex = (baseIndex + attempt) % BASES.length; // remember the working base
      return data;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

interface OkxFundingResponse {
  code: string;
  msg: string;
  data: Array<{
    instId: string;
    fundingRate: string;
    nextFundingTime: string;
  }>;
}

interface OkxMarkPriceResponse {
  code: string;
  msg: string;
  data: Array<{ markPx: string }>;
}

export function okxInstId(pair: string): string {
  return `${pair}-USDT-SWAP`;
}

export async function fetchOkxFunding(pair: string): Promise<FundingSnapshot> {
  const instId = okxInstId(pair);
  // OKX splits funding rate and mark price across two public endpoints.
  const [funding, mark] = await Promise.all([
    okxGet<OkxFundingResponse>(`/api/v5/public/funding-rate?instId=${instId}`),
    okxGet<OkxMarkPriceResponse>(
      `/api/v5/public/mark-price?instType=SWAP&instId=${instId}`,
    ).catch(() => null),
  ]);
  if (!funding.data?.length) {
    throw new Error("OKX error: empty response");
  }
  const f = funding.data[0];
  return {
    exchange: "okx",
    pair,
    symbol: instId,
    fundingRate: Number(f.fundingRate),
    markPrice: mark?.data?.[0] ? Number(mark.data[0].markPx) || null : null,
    nextFundingTime: Number(f.nextFundingTime) || null,
    fetchedAt: Date.now(),
  };
}

interface OkxFundingHistoryResponse {
  code: string;
  msg: string;
  data: Array<{ fundingRate: string; fundingTime: string }>;
}

export async function fetchOkxFundingHistory(
  pair: string,
  sinceMs: number,
): Promise<TimePoint[]> {
  const instId = okxInstId(pair);
  // OKX paginates backwards from now; 100 × 8h ≈ 33 days, plenty for 7d.
  const data = await okxGet<OkxFundingHistoryResponse>(
    `/api/v5/public/funding-rate-history?instId=${instId}&limit=100`,
  );
  return (data.data ?? [])
    .map((d) => ({ t: Number(d.fundingTime), v: Number(d.fundingRate) }))
    .filter((p) => p.t >= sinceMs)
    .sort((a, b) => a.t - b.t);
}
