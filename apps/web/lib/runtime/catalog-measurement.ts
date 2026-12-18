import { AsyncLocalStorage } from "node:async_hooks";

type Counts = {
  providerLogical: number;
  providerReuse: number;
  providerFetch: number;
  publicPostgrestFetch: number;
  publicPostgrestMs: number;
  providerFetchMs: number;
};
type Sample = Counts & {
  route: "track" | "recommendations";
  session: "guest" | "authenticated" | "unknown";
  started: number;
  primaryMs: number | null;
};
const samples = new AsyncLocalStorage<Sample>();

export function countCatalogRead(key: keyof Counts, amount = 1) {
  const sample = samples.getStore();
  if (sample) sample[key] += amount;
}

export function markTrackPrimary(authenticated: boolean) {
  const sample = samples.getStore();
  if (sample) {
    sample.session = authenticated ? "authenticated" : "guest";
    sample.primaryMs = performance.now() - sample.started;
  }
}

/** Only protected previews enable this. No URL, identifier, account or search term is logged. */
export async function measureCatalogRequest(request: Request, run: () => Promise<Response>) {
  const path = new URL(request.url).pathname;
  const route = /^\/tracks\/[^/]+\/?$/.test(path) ? "track"
    : path === "/api/discovery/map/track-recommendations" ? "recommendations" : null;
  if (!route) return run();
  const sample: Sample = {
    route, session: "unknown", started: performance.now(), primaryMs: null,
    providerLogical: 0, providerReuse: 0, providerFetch: 0, publicPostgrestFetch: 0,
    publicPostgrestMs: 0, providerFetchMs: 0,
  };
  return samples.run(sample, async () => {
    let status = 500;
    try {
      const response = await run();
      status = response.status;
      return response;
    } finally {
      const { started, ...counts } = sample;
      // Headers-ready snapshot; streaming work after this point is not included.
      console.info({ event: "catalog_preview", ...counts, status,
        headersMs: Math.round(performance.now() - started) });
    }
  });
}
