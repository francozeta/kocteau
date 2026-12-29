import "server-only";

import { unstable_cache } from "next/cache";
import { withSearchDeadline } from "./deadline";
import { createRuntimeResource } from "../runtime/request-scope";

export type LookupStatus = "fresh" | "stale" | "degraded" | "skipped";
type Snapshot<T> = { value: T; refreshedAt: number };

export function normalizeCatalogQuery(query: string) {
  // ILIKE is case-insensitive. Preserve non-ASCII text and internal whitespace.
  return query.trim().replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

export function createPublicLookup<Args extends unknown[], Value>(
  load: (signal: AbortSignal, ...args: Args) => Promise<Value>,
  keyParts: string[],
  { tags, timeoutMs = 3_000 }: { tags: string[]; timeoutMs?: number },
) {
  const getState = createRuntimeResource(() => ({
    inFlight: new Map<string, Promise<Snapshot<Value>>>(),
    failures: new Map<string, { error: unknown; until: number }>(),
  }));
  // Completed timestamps are safe across requests. Never share Error objects or
  // promises across Worker I/O contexts; retain the outage cooldown separately.
  const failureHints = new Map<string, number>();
  const refreshMs = 60_000;
  const cached = unstable_cache(async (...args: Args) => {
    const { inFlight, failures } = getState();
    const key = JSON.stringify(args);
    const existing = inFlight.get(key);
    if (existing) return existing;
    const failure = failures.get(key);
    if (failure && failure.until > Date.now()) throw failure.error;
    if ((failureHints.get(key) ?? 0) > Date.now()) throw new Error("Public lookup temporarily unavailable");
    if (inFlight.size >= 128) throw new Error("Public lookup refresh capacity exceeded");

    const pending = withSearchDeadline(
      (signal) => load(signal, ...args),
      { timeoutMs },
    ).then((value) => {
      failures.delete(key);
      failureHints.delete(key);
      return { value, refreshedAt: Date.now() };
    }).catch((error: unknown) => {
      if (failures.size >= 256) failures.delete(failures.keys().next().value!);
      const until = Date.now() + 1_000;
      failures.set(key, { error, until });
      if (failureHints.size >= 256) failureHints.delete(failureHints.keys().next().value!);
      failureHints.set(key, until);
      throw error;
    }).finally(() => {
      inFlight.delete(key);
    });
    inFlight.set(key, pending);
    return pending;
  }, keyParts, { revalidate: refreshMs / 1000, tags });

  return async (...args: Args): Promise<Snapshot<Value> & { status: LookupStatus }> => {
    const snapshot = await cached(...args);
    const failure = failureHints.has(JSON.stringify(args));
    return {
      ...snapshot,
      status: failure
        ? "degraded"
        : Date.now() - snapshot.refreshedAt >= refreshMs ? "stale" : "fresh",
    };
  };
}

/** Stop waiting for a shared fill without cancelling work needed by other callers. */
export async function waitForSharedLookup<T>(
  run: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  signal?.throwIfAborted();
  if (!signal) return run();

  const cancelled = Promise.withResolvers<never>();
  const onAbort = () => cancelled.reject(signal.reason);
  signal.addEventListener("abort", onAbort, { once: true });
  try {
    return await Promise.race([run(), cancelled.promise]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}
