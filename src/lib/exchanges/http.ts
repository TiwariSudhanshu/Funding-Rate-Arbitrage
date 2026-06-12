import { config } from "@/lib/config";

/** GET a JSON endpoint with a hard timeout. Throws on non-2xx or timeout. */
export async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Timeout after ${config.requestTimeoutMs}ms (${new URL(url).host})`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
