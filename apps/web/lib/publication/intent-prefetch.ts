/** Route warming is opt-in on actual intent, never provider resolution or mutations. */
export function isIntentPrefetchPath(path: string) {
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\s?#]/.test(path)) return false;
  if (/^\/(?:api|auth|login|signup|logout)(?:\/|$)/.test(path)) return false;
  if (/^\/(?:track|album|artist)s?\/deezer(?:\/|$)/.test(path)) return false;
  if (/^\/search\//.test(path)) return false;
  return true;
}

export function createIntentPrefetchGate(capacity = 64, cooldownMs = 15_000) {
  const seen = new Map<string, number>();
  return (path: string, now: number) => {
    if (!isIntentPrefetchPath(path) || (seen.get(path) ?? -Infinity) + cooldownMs > now) return false;
    seen.delete(path);
    seen.set(path, now);
    if (seen.size > capacity) seen.delete(seen.keys().next().value!);
    return true;
  };
}
