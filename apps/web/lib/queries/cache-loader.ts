const LOADER_TTL_MS = 15 * 60_000;
const MAX_LOADERS_PER_STORE = 250;
const accessTimesByStore = new WeakMap<object, Map<string, number>>();

/** Map insertion order gives LRU eviction without a full scan or sort on hits. */
export function getOrCreateLoader<T>(
  store: Map<string, () => Promise<T>>,
  keyParts: readonly unknown[],
  create: () => () => Promise<T>,
) {
  const key = JSON.stringify(keyParts);
  let times = accessTimesByStore.get(store);
  if (!times) {
    times = new Map();
    accessTimesByStore.set(store, times);
  }
  const now = Date.now();
  for (const [oldest, touched] of times) {
    if (now - touched <= LOADER_TTL_MS) break;
    times.delete(oldest);
    store.delete(oldest);
  }
  const existing = store.get(key);
  if (existing) {
    times.delete(key);
    times.set(key, now);
    return existing;
  }
  const loader = create();
  while (store.size >= MAX_LOADERS_PER_STORE) {
    const oldest = times.keys().next().value ?? store.keys().next().value;
    if (oldest === undefined) break;
    times.delete(oldest);
    store.delete(oldest);
  }
  store.set(key, loader);
  times.set(key, now);
  return loader;
}
