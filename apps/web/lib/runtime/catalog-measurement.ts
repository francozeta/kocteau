import { AsyncLocalStorage } from "node:async_hooks";
import { isTrackMusicMap } from "../publication/traffic-policy";

type Counts = {
  providerLogical: number;
  providerReuse: number;
  providerFetch: number;
  providerFetchMs: number;
  publicPostgrestFetch: number;
  publicPostgrestMs: number;
  privatePostgrestFetch: number;
  authFetch: number;
  trackDataCacheRead: number;
  trackDataCacheFill: number;
};
type Sample = Counts & {
  expanded: boolean;
  navigation: "document" | "rsc" | "music-map";
  session: "guest" | "authenticated" | "unknown";
  started: number;
  primaryMs: number | null;
  recommendationsMs: number | null;
  visibleRecommendations: number;
  partialProvider: boolean;
};
const key = Symbol.for("kocteau.catalog-preview.v1");
const globals = globalThis as typeof globalThis & { [key]?: AsyncLocalStorage<Sample> };
const samples = globals[key] ??= new AsyncLocalStorage<Sample>();

export function countCatalogRead(key: keyof Counts, amount = 1) {
  const sample = samples.getStore();
  if (sample) sample[key] += amount;
}

export const measureSessionFetch: typeof fetch = (input, init) => {
  if (samples.getStore()) {
    const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
    if (path.startsWith("/rest/v1/")) countCatalogRead("privatePostgrestFetch");
    if (path.startsWith("/auth/v1/")) countCatalogRead("authFetch");
  }
  return fetch(input, init);
};

export function markTrackPrimary(authenticated: boolean) {
  const sample = samples.getStore();
  if (sample) {
    sample.session = authenticated ? "authenticated" : "guest";
    sample.primaryMs = performance.now() - sample.started;
  }
}

export function markTrackRecommendations(count: number, partial: boolean) {
  const sample = samples.getStore();
  if (sample) {
    sample.recommendationsMs = performance.now() - sample.started;
    sample.visibleRecommendations = count;
    sample.partialProvider = partial;
  }
}

/** Preview-only. Worker observability supplies invocation CPU, independently of wall time. */
export async function measureCatalogRequest(request: Request, run: () => Promise<Response>) {
  const url = new URL(request.url);
  const expanded = isTrackMusicMap(url.pathname);
  if (!expanded && !/^\/tracks\/[^/]+\/?$/.test(url.pathname)) return run();
  const sample: Sample = {
    expanded,
    navigation: expanded ? "music-map" : request.headers.has("rsc") ? "rsc" : "document",
    session: "unknown", started: performance.now(), primaryMs: null,
    recommendationsMs: null, visibleRecommendations: 0, partialProvider: false,
    providerLogical: 0, providerReuse: 0, providerFetch: 0, providerFetchMs: 0,
    publicPostgrestFetch: 0, publicPostgrestMs: 0, privatePostgrestFetch: 0, authFetch: 0,
    trackDataCacheRead: 0, trackDataCacheFill: 0,
  };

  return samples.run(sample, async () => {
    let status = 500;
    let headersMs: number | null = null;
    let logged = false;
    function log(outcome: "complete" | "failed" | "cancelled") {
      if (logged) return;
      logged = true;
      const { started, ...counts } = sample;
      console.info({ event: "catalog_preview", ...counts, outcome, status, headersMs,
        durationMs: performance.now() - started });
    }

    try {
      const response = await run();
      status = response.status;
      headersMs = performance.now() - sample.started;
      if (!response.body) {
        log("complete");
        return response;
      }
      const reader = response.body.getReader();
      const body = new ReadableStream<Uint8Array>({
        async pull(controller) {
          try {
            const chunk = await reader.read();
            if (chunk.done) {
              log("complete");
              controller.close();
            } else {
              controller.enqueue(chunk.value);
            }
          } catch (error) {
            log("failed");
            controller.error(error);
          }
        },
        cancel(reason) {
          log("cancelled");
          return reader.cancel(reason);
        },
      });
      return new Response(body, response);
    } catch (error) {
      log("failed");
      throw error;
    }
  });
}
