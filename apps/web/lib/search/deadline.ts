export const catalogSearchBudgetMs = 3_000;

/** One budget covers provider requests, retries, backoff, and artist enrichment. */
export async function withSearchDeadline<T>(
  run: (signal: AbortSignal) => Promise<T>,
  { signal, timeoutMs = catalogSearchBudgetMs }: {
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  signal?.throwIfAborted();
  const controller = new AbortController();
  const onAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(
    () => controller.abort(new DOMException("Catalog search deadline exceeded", "TimeoutError")),
    timeoutMs,
  );

  // Let cooperative allSettled branches preserve completed results after abort.
  // A non-cooperative dependency must not hold the request indefinitely.
  let graceTimer: ReturnType<typeof setTimeout> | undefined;
  let rejectLimit!: (reason: unknown) => void;
  const hardLimit = new Promise<never>((_, reject) => { rejectLimit = reject; });
  const onLimit = () => {
    graceTimer = setTimeout(() => rejectLimit(controller.signal.reason), 100);
  };
  controller.signal.addEventListener("abort", onLimit, { once: true });

  try {
    return await Promise.race([run(controller.signal), hardLimit]);
  } finally {
    clearTimeout(timer);
    if (graceTimer !== undefined) clearTimeout(graceTimer);
    controller.signal.removeEventListener("abort", onLimit);
    signal?.removeEventListener("abort", onAbort);
  }
}
