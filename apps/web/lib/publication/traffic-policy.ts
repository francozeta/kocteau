/** Public read protection only. Never infer authorization from user agent/IP. */
export type PublicReadClass = "documents" | "expensive";

export function classifyPublicRead(method: string, pathname: string): PublicReadClass | null {
  if (method !== "GET" && method !== "HEAD") return null;
  const path = pathname.replace(/\/+$/, "") || "/";
  if (/^\/(?:api\/(?:search|deezer\/search|discovery\/map|og)(?:\/|$)|search\/.+|(?:track|album|artist)\/deezer\/|.+\/(?:opengraph-image|twitter-image)(?:\/|$))/.test(path)) {
    return "expensive";
  }
  if (/^\/api\/(?:feed|starter\/rail|profiles\/active|tracks\/recent|reviews\/[^/]+\/(?:bundle|comments))(?:\/|$)/.test(path)) return "documents";
  if (path === "/" || /^\/(?:home|feed|search|tracks|albums|artists|reviews|review|track|u|docs|help)(?:\/|$)/.test(path) || /^\/(?:sitemap\.xml|robots\.txt|llms\.txt)$/.test(path)) {
    return "documents";
  }
  return null;
}

export function malformedProviderPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "");
  const match = /^\/(?:track|album|artist)\/deezer\/([^/]+)$/.exec(path)
    ?? /^\/search\/(?:track|album|artist)\/[^/]+\/([^/]+)$/.exec(path);
  if (!match) return false;
  try {
    return !/^[1-9]\d{0,19}$/.test(decodeURIComponent(match[1]));
  } catch {
    return true;
  }
}

/** Bounded isolate-local hint cache. Never cache failures or private data. */
export function createRouteExistenceHints(capacity = 512) {
  if (!Number.isSafeInteger(capacity) || capacity < 0) throw new RangeError("Invalid hint capacity");
  const entries = new Map<string, { exists: boolean; expiresAt: number }>();
  return {
    get(key: string, now = Date.now()): boolean | undefined {
      const value = entries.get(key);
      if (!value) return undefined;
      entries.delete(key);
      if (value.expiresAt <= now) return undefined;
      entries.set(key, value);
      return value.exists;
    },
    set(key: string, exists: boolean, now = Date.now()) {
      if (capacity <= 0) return;
      entries.delete(key);
      while (entries.size >= capacity) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        entries.delete(oldest);
      }
      entries.set(key, { exists, expiresAt: now + (exists ? 300_000 : 15_000) });
    },
  };
}
