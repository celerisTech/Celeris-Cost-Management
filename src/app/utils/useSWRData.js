"use client";

import { useState, useEffect, useCallback } from "react";

// Global bounded LRU cache map to store responses across component mounts
const MAX_CLIENT_CACHE = 500;
const cacheMap = new Map();
// In-flight request deduplication map
const inflightMap = new Map();

function setBoundedCache(key, value) {
  if (cacheMap.has(key)) {
    cacheMap.delete(key);
  } else if (cacheMap.size >= MAX_CLIENT_CACHE) {
    const oldest = cacheMap.keys().next().value;
    if (oldest !== undefined) cacheMap.delete(oldest);
  }
  cacheMap.set(key, { data: value, timestamp: Date.now() });
}

export const fetcher = async (url) => {
  if (inflightMap.has(url)) {
    return inflightMap.get(url);
  }

  const promise = (async () => {
    const res = await fetch(url);
    if (!res.ok) {
      const error = new Error("An error occurred while fetching data.");
      error.status = res.status;
      throw error;
    }
    const contentType = res.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      try {
        return await res.json();
      } catch (e) {
        console.warn("Failed to parse JSON response for URL:", url, e);
        return {};
      }
    }
    return {};
  })().finally(() => {
    inflightMap.delete(url);
  });

  inflightMap.set(url, promise);
  return promise;
};

/**
 * Zero-dependency SWR custom hook with caching, in-flight deduplication, and stale-while-revalidate.
 */
export function useSWRData(url, options = {}) {
  const staleTime = typeof options.staleTime === "number" ? options.staleTime : 15000;
  const cachedEntry = url ? cacheMap.get(url) : undefined;
  const [data, setData] = useState(cachedEntry?.data);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(!cachedEntry && !!url);

  const fetchData = useCallback(
    async (force = false) => {
      if (!url) return;
      const existing = cacheMap.get(url);
      if (!force && existing && Date.now() - existing.timestamp < staleTime) {
        setData(existing.data);
        setIsLoading(false);
        return existing.data;
      }

      try {
        if (!existing) {
          setIsLoading(true);
        } else {
          // Stale-while-revalidate: show cached data immediately without spinner
          setData(existing.data);
          setIsLoading(false);
        }
        const resData = await fetcher(url);
        setBoundedCache(url, resData);
        setData(resData);
        setError(null);
        return resData;
      } catch (err) {
        setError(err);
      } finally {
        setIsLoading(false);
      }
    },
    [url, staleTime]
  );

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  const mutate = useCallback(() => {
    return fetchData(true);
  }, [fetchData]);

  return {
    data,
    error,
    isLoading,
    mutate,
  };
}
