import { createRequestResource } from "../runtime/request-scope";
import { countCatalogRead } from "../runtime/catalog-measurement";

export type DeezerFetchOptions = {
  errorMessage: string;
  revalidate: number;
  retryDelays?: readonly number[];
  signal?: AbortSignal;
  timeoutMs?: number;
};

export class DeezerRequestError extends Error {
  constructor(
    message: string,
    readonly status: number | null = null,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "DeezerRequestError";
  }
}

export function getDeezerErrorDetails(error: unknown) {
  return {
    status: error instanceof DeezerRequestError ? error.status : null,
    message: error instanceof Error ? error.message : "Unknown Deezer error",
  };
}

function shouldRetry(error: unknown) {
  return !(error instanceof DeezerRequestError) ||
    error.status === null || error.status === 429 || error.status >= 500;
}

function waitForRetry(ms: number, signal?: AbortSignal) {
  signal?.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

const requestReads = createRequestResource(() => new Map<string, Promise<unknown>>());
const maxRequestReads = 32;

/** Metadata and page rendering can resolve the same public provider resource.
 * Coalesce identical reads only inside one Worker invocation. Independently
 * cancellable calls retain their own lifecycle and retry policy.
 */
export async function fetchDeezerJson<T>(url: string, options: DeezerFetchOptions): Promise<T> {
  countCatalogRead("providerLogical");
  const reads = options.signal ? undefined : requestReads();
  if (!reads) return fetchDeezerJsonUncached<T>(url, options);
  const key = JSON.stringify([
    url, options.revalidate, options.retryDelays ?? [], options.timeoutMs ?? 8_000, options.errorMessage,
  ]);
  const existing = reads.get(key);
  if (existing) {
    countCatalogRead("providerReuse");
    return existing as Promise<T>;
  }
  if (reads.size >= maxRequestReads) return fetchDeezerJsonUncached<T>(url, options);

  const pending = fetchDeezerJsonUncached<T>(url, options).then(
    value => {
      // Deezer can return an application error in an HTTP 200 response.
      if (value && typeof value === "object" && Object.hasOwn(value, "error")) reads.delete(key);
      return value;
    },
    error => {
      reads.delete(key);
      throw error;
    },
  );
  reads.set(key, pending);
  return pending;
}

async function fetchDeezerJsonUncached<T>(
  url: string,
  {
    errorMessage,
    revalidate,
    retryDelays = [],
    signal,
    timeoutMs = 8_000,
  }: DeezerFetchOptions,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
    signal?.throwIfAborted();
    const controller = new AbortController();
    const onAbort = () => controller.abort(signal?.reason);
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(
      () => controller.abort(new DOMException("Deezer request timed out", "TimeoutError")),
      timeoutMs,
    );

    const started = performance.now();
    countCatalogRead("providerFetch");
    try {
      const response = await fetch(url, {
        next: { revalidate },
        signal: controller.signal,
      });
      if (!response.ok) throw new DeezerRequestError(errorMessage, response.status);
      return await response.json() as T;
    } catch (error) {
      signal?.throwIfAborted();
      lastError = error;
      if (attempt === retryDelays.length || !shouldRetry(error)) break;
    } finally {
      countCatalogRead("providerFetchMs", performance.now() - started);
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }

    await waitForRetry(retryDelays[attempt] ?? 0, signal);
  }

  if (lastError instanceof DeezerRequestError) throw lastError;
  throw new DeezerRequestError(errorMessage, null, lastError);
}
