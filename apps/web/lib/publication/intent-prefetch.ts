/** Only a few predictable navigation targets are worth speculative route reads.
 * Native router deduplication owns caching; no per-link timers or shadow cache.
 */
export function isIntentPrefetchPath(path: string) {
  return path === "/home" || path === "/reviews" || path === "/search" ||
    path === "/docs" || path === "/help";
}
