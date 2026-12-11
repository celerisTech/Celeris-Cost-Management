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
  const cached = globalCache.get<T>(cacheKey);
  if (cached !== undefined) {
    const res = NextResponse.json(cached, { status: 200 });
    res.headers.set("Cache-Control", cacheControl);
    res.headers.set("X-Cache", "HIT");
    return res;
  }

  const data = await compute();
  globalCache.set(cacheKey, data, ttlMs);

  const res = NextResponse.json(data, { status: 200 });
  res.headers.set("Cache-Control", cacheControl);
  res.headers.set("X-Cache", "MISS");
  return res;
}

export function invalidateApiCache(prefix: string): void {
  globalCache.deleteByPrefix(prefix);
}
