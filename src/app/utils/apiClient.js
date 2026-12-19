"use client";

/**
 * High-speed client API helper for GET, POST, and PUT requests.
 * - GET: In-flight request deduplication + short TTL response cache
 * - POST / PUT: Automatic cache invalidation for matching resource prefixes + timeout guard
 */

const MAX_RESPONSE_CACHE = 500;
const responseCache = new Map();
const inflightRequests = new Map();

function setBoundedResponseCache(key, data) {
  if (responseCache.has(key)) {
    responseCache.delete(key);
  } else if (responseCache.size >= MAX_RESPONSE_CACHE) {
    const oldest = responseCache.keys().next().value;
    if (oldest !== undefined) responseCache.delete(oldest);
  }
  responseCache.set(key, { data, ts: Date.now() });
}

const DEFAULT_STALE_TIME_MS = 15_000;
const DEFAULT_TIMEOUT_MS = 30_000;

export function invalidateClientCache(urlPrefix = "") {
  if (!urlPrefix) {
    responseCache.clear();
    return;
  }
  const basePath = urlPrefix.split("?")[0];
  for (const key of responseCache.keys()) {
    if (key.startsWith(basePath)) {
      responseCache.delete(key);
    }
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      credentials: "include",
      ...options,
      signal: options.signal || controller.signal,
    });

    const contentType = res.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await res.json().catch(() => ({}))
      : await res.text().catch(() => "");

    if (!res.ok) {
      const err = new Error(data?.error || data?.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fast GET with in-flight deduplication and TTL cache.
 */
export async function apiGet(url, { staleTime = DEFAULT_STALE_TIME_MS, force = false, timeoutMs = DEFAULT_TIMEOUT_MS, headers = {} } = {}) {
  const cached = responseCache.get(url);
  if (!force && cached && Date.now() - cached.ts < staleTime) {
    return cached.data;
  }

  if (inflightRequests.has(url)) {
    return inflightRequests.get(url);
  }

  const promise = fetchWithTimeout(
    url,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...headers,
      },
    },
    timeoutMs
  )
    .then((data) => {
      setBoundedResponseCache(url, data);
      return data;
    })
    .finally(() => {
      inflightRequests.delete(url);
    });

  inflightRequests.set(url, promise);
  return promise;
}

/**
 * Fast POST with automatic cache invalidation for related GET endpoints.
 */
export async function apiPost(url, body, { invalidatePrefix, timeoutMs = DEFAULT_TIMEOUT_MS, headers = {} } = {}) {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const data = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: isFormData
        ? headers
        : {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...headers,
          },
      body: isFormData ? body : JSON.stringify(body),
    },
    timeoutMs
  );

  invalidateClientCache(invalidatePrefix || url);
  return data;
}

/**
 * Fast PUT with automatic cache invalidation for related GET endpoints.
 */
export async function apiPut(url, body, { invalidatePrefix, timeoutMs = DEFAULT_TIMEOUT_MS, headers = {} } = {}) {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const data = await fetchWithTimeout(
    url,
    {
      method: "PUT",
      headers: isFormData
        ? headers
        : {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...headers,
          },
      body: isFormData ? body : JSON.stringify(body),
    },
    timeoutMs
  );

  invalidateClientCache(invalidatePrefix || url);
  return data;
}
