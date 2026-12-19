import { NextResponse } from "next/server";
import globalCache from "./cache";

/**
 * Serves a cached JSON response for read-heavy GET routes with automatic
 * Cache-Control headers, and provides prefix invalidation for POST/PUT routes.
 */
export async function cachedJson<T>(
  cacheKey: string,
  ttlMs: number,
  compute: () => Promise<T>,
  cacheControl = "private, max-age=30, stale-while-revalidate=120"
): Promise<NextResponse> {
  const { value: data, hit } = await globalCache.getOrSet<T>(cacheKey, ttlMs, compute);

  const res = NextResponse.json(data, { status: 200 });
  res.headers.set("Cache-Control", cacheControl);
  res.headers.set("X-Cache", hit ? "HIT" : "MISS");
  return res;
}

export function invalidateApiCache(prefix: string): void {
  globalCache.deleteByPrefix(prefix);
}
