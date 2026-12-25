import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { runWithWorkerRequest } from "../runtime/request-scope";
import { withSearchDeadline } from "../search/deadline";

type Fault = "application" | "http" | "missing" | "malformed" | "nested" | "not-found" | "wrong-id" | null;
let fault: Fault = null;
let failurePath = "/related";
let empty = false;
let delay = 0;
const origins: string[] = [];
const originPolicies: (RequestCache | undefined)[] = [];
const activeSignals: AbortSignal[] = [];
const abortedSignals: AbortSignal[] = [];
const nativeFetch = globalThis.fetch;
function track(id: number, artist = 45, album = id + 1000, rank = 100000) {
  return { id, title: `Track ${id}`, duration: 240, rank, artist: { id: artist, name: `Artist ${artist}`, nb_fan: 50000 },
    album: { id: album, title: `Album ${album}`, cover_medium: `https://fixture.invalid/${album}.svg`, release_date: "2001-01-01" } };
}
function payload(url: URL) {
  const [, kind, id, resource] = url.pathname.split("/");
  const n = Number(id);
  const limit = Number(url.searchParams.get("limit") ?? 1);
  if (kind === "track") return track(n);
  if (kind === "artist" && !resource) return { id: n, name: `Artist ${n}`, nb_fan: 50000 };
  if (kind === "album" && !resource) return { id: n, title: `Album ${n}`, record_type: "album", artist: { id: 45, name: "Artist 45" }, cover_medium: `https://fixture.invalid/${n}.svg` };
  if (empty) return { data: [] };
  if (resource === "related") return { data: Array.from({ length: 12 }, (_, i) => ({ id: 100+i, name: `Artist ${100+i}` })) };
  if (resource === "top") return { data: Array.from({ length: limit }, (_, i) => track(n*100+i, n, n*1000+i, 100000-i)) };
  if (resource === "albums") return { data: Array.from({ length: 4 }, (_, i) => ({ id: 500+i, title: `Album ${i}`, record_type: "album", artist: { id: n, name: "Artist 45" }, cover_medium: `https://fixture.invalid/${500+i}.svg` })) };
  if (resource === "tracks") return { data: Array.from({ length: 4 }, (_, i) => track(n*100+i, 45, n, 100000-i)) };
  throw new Error("Unexpected fixture route");
}
// Install a terminal fake transport before importing the pinned shim. Nothing
// in this test may reach a real provider, even if the runtime patches fetch.
const fixtureFetch: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  assert.equal(url.hostname, "api.deezer.com");
  origins.push(url.pathname + url.search);
  originPolicies.push(init?.cache);
  if (init?.signal) activeSignals.push(init.signal);
  if (delay) {
    await new Promise<void>((resolve, reject) => {
      const signal = init?.signal;
      const finish = () => { signal?.removeEventListener("abort", cancel); resolve(); };
      const timer = setTimeout(finish, delay);
      const cancel = () => {
        clearTimeout(timer);
        if (signal) abortedSignals.push(signal);
        reject(signal?.reason);
      };
      signal?.addEventListener("abort", cancel, { once: true });
    });
  }
  if (fault && url.pathname.includes(failurePath)) {
    if (fault === "application") return Response.json({ error: { message: "Fixture failure" } });
    if (fault === "http") return Response.json({ error: "Fixture outage" }, { status: 503 });
    if (fault === "not-found") return new Response(null, { status: 404 });
    if (fault === "missing") return Response.json({});
    if (fault === "malformed") return new Response("{not JSON", { status: 200 });
    if (fault === "nested") return Response.json({ data: [{ ...track(991), album: { cover_medium: 123 } }] });
    if (fault === "wrong-id") return Response.json(track(999));
  }
  return Response.json(payload(url));
};

let GET: typeof import("../../app/api/discovery/map/route")["GET"];
let api: typeof import("../deezer");
let requestCache: typeof import("vinext/shims/fetch-cache");
let cacheHandler: typeof import("vinext/shims/cache-handler");
let counts = { reads: 0, hits: 0, writes: 0, ttl: [] as number[] };
let cacheReadFails = false;
let cacheReadDelay = 0;
let restore: () => void;

test.before(async () => {
  globalThis.fetch = fixtureFetch;
  requestCache = await import("vinext/shims/fetch-cache");
  assert.equal(requestCache.getOriginalFetch(), fixtureFetch);
  cacheHandler = await import("vinext/shims/cache-handler");
  const hook = registerHooks({
    resolve(specifier, context, next) {
      return next(specifier === "next/cache" ? "vinext/shims/cache" : specifier, context);
    },
  });
  try {
    ({ GET } = await import("../../app/api/discovery/map/route"));
    api = await import("../deezer");
  } finally { hook.deregister(); }
  restore = () => { globalThis.fetch = nativeFetch; };
});
test.after(() => restore?.());
test.beforeEach(() => {
  fault = null; failurePath = "/related"; empty = false; delay = 0; cacheReadFails = false; cacheReadDelay = 0;
  origins.length = activeSignals.length = abortedSignals.length = originPolicies.length = 0;
  counts = { reads: 0, hits: 0, writes: 0, ttl: [] };
  const handler = new cacheHandler.MemoryCacheHandler();
  const get = handler.get.bind(handler), set = handler.set.bind(handler);
  handler.get = async (...args) => {
    counts.reads++;
    if (cacheReadDelay) await new Promise(resolve => setTimeout(resolve, cacheReadDelay));
    if (cacheReadFails) throw new Error("Fixture data-cache unavailable");
    const value = await get(...args);
    if (value) counts.hits++;
    return value;
  };
  handler.set = async (...args) => {
    counts.writes++;
    counts.ttl.push(Number(args[2]?.revalidate));
    return set(...args);
  };
  cacheHandler.setDataCacheHandler(handler);
});

const scoped = <T,>(run: () => Promise<T>) =>
  runWithWorkerRequest(() => requestCache.runWithFetchCache(run));
const lane = async (seedType: "track" | "artist" | "album", lane: "fast" | "deep" = "fast", signal?: AbortSignal, variation = 0) => {
  const providerId = seedType === "track" ? "123" : seedType === "artist" ? "45" : "490";
  const result = await scoped(() => GET(new Request(`http://fixture.invalid/api/discovery/map?providerId=${providerId}&seedType=${seedType}&lane=${lane}&variation=${variation}`, { signal })));
  return { status: result.status, cache: result.headers.get("cache-control"), json: await result.json() };
};
const raw = (signal?: AbortSignal) => scoped(() => api.getDeezerRelatedArtists("45", 24, { throwOnError: true, signal }));
const validated = (signal?: AbortSignal, limit = 24) => scoped(() => api.getDeezerRelatedArtists("45", limit, { throwOnError: true, validatedCache: true, signal }));

test("raw framework cache reproduces the poisoned 200 envelope", async () => {
  fault = "application";
  await assert.rejects(raw());
  assert.equal(counts.writes, 1);
  fault = null;
  await assert.rejects(raw());
  assert.equal(origins.length, 1);
  assert.equal(counts.hits, 1);
  // New versioned key bypasses the old raw poisoned entry.
  assert.ok((await validated()).length);
  assert.equal(origins.length, 2);
  assert.equal(counts.writes, 2);
  assert.ok((await validated()).length);
  assert.equal(origins.length, 2);
});
test("real map retains usable candidates and explicit fast Retry reaches recovered provider after HTTP 200 error", async () => {
  fault = "application";
  const partial = await lane("track");
  assert.equal(partial.status, 200);
  assert.equal(partial.json.partial, true);
  assert.ok(partial.json.groups.length);
  assert.equal(partial.cache, "no-store");
  assert.deepEqual([origins.length, counts.reads, counts.writes], [3, 3, 2]);
  fault = null;
  origins.length = 0;
  const retry = await lane("track");
  assert.equal(retry.json.partial, false);
  assert.equal(origins.length, 4);
  assert.ok(origins[0].includes("/related"));
  assert.ok(!origins.some(url => url.includes("/track/123")));
  assert.equal(counts.writes, 6);
  console.log("validated Retry: 3 cold reads/2 writes; recovered via 4 origin reads; healthy seed/top reused");
});
test("503, malformed JSON and missing lists remain retryable without cache writes", async () => {
  for (const bad of ["http", "malformed", "missing"] as const) {
    fault = bad;
    const writes = counts.writes;
    await assert.rejects(validated(undefined, bad === "http" ? 20 : bad === "malformed" ? 21 : 22));
    assert.equal(counts.writes, writes);
  }
  fault = null;
  assert.ok((await validated(undefined, 20)).length);
  assert.ok((await validated(undefined, 21)).length);
  assert.ok((await validated(undefined, 22)).length);
});
test("rejects invalid consumed cover metadata and wrong seed identity before caching", async () => {
  fault = "nested"; failurePath = "/top";
  await assert.rejects(scoped(() => api.getDeezerArtistTopTracks({ id: "45", fan_count: null }, 10, { throwOnError: true, validatedCache: true })));
  assert.equal(counts.writes, 0);
  fault = "wrong-id"; failurePath = "/track";
  const result = await lane("track");
  assert.equal(result.status, 503);
  assert.equal(result.cache, "no-store");
  assert.equal(counts.writes, 0);
});
test("permanent seed 404 is still 404 and no failure is admitted", async () => {
  fault = "not-found"; failurePath = "/track";
  const result = await lane("track");
  assert.equal(result.status, 404);
  assert.equal(counts.writes, 0);
  assert.equal(origins.length, 1);
});
test("genuine empty list is complete and cacheable", async () => {
  empty = true;
  const first = await lane("track");
  assert.equal(first.json.partial, false);
  assert.deepEqual(first.json.groups, []);
  assert.deepEqual([origins.length, counts.reads, counts.writes], [3, 3, 3]);
  origins.length = 0;
  const warm = await lane("track");
  assert.deepEqual(first.json, warm.json);
  assert.equal(origins.length, 0);
  assert.equal(counts.hits, 3);
});
for (const seed of ["track", "artist", "album"] as const) {
  test(`${seed}: no additional cache layer or warm provider reads; unchanged TTL`, async () => {
    // Ensure simultaneous cold requests overlap before either can fill a key.
    delay = 12;
    const cold = await Promise.all([lane(seed, "fast"), lane(seed, "deep")]);
    assert.ok(cold.every(value => value.status === 200 && !value.json.partial));
    const budget = seed === "track" ? 14 : 16;
    assert.deepEqual([origins.length, counts.reads, counts.writes], [budget, budget, budget]);
    const ttls = counts.ttl;
    assert.ok(ttls.includes(86400));
    assert.ok(ttls.includes(300));
    assert.ok(ttls.every(ttl => ttl === 300 || ttl === 86400));
    assert.ok(originPolicies.every(policy => policy === "no-store"));
    origins.length = 0;
    const warm = await Promise.all([lane(seed, "fast"), lane(seed, "deep")]);
    assert.deepEqual(warm.map(v => v.json), cold.map(v => v.json));
    assert.equal(origins.length, 0);
    assert.equal(counts.reads, budget*2);
    assert.equal(counts.hits, budget);
    assert.equal(counts.writes, budget);
    console.log(`${seed}: cold ${budget} reads/${budget} writes/${budget} origin; warm ${budget} hits/0 writes/0 origin`);
  });
}
test("the data cache may be unavailable without repeating a provider request", async () => {
  cacheReadFails = true;
  assert.ok((await validated()).length);
  assert.equal(origins.length, 1);
  fault = "application";
  await assert.rejects(validated());
  assert.equal(origins.length, 2);
});
test("independently cancelled concurrent misses do not share I/O; aborted load is not cached", async () => {
  delay = 45;
  const a = new AbortController();
  const b = new AbortController();
  const one = validated(a.signal);
  const two = validated(b.signal);
  const timer = setTimeout(() => a.abort(new DOMException("Cancelled fixture", "AbortError")), 12);
  try {
    await assert.rejects(one, { name: "AbortError" });
    assert.ok((await two).length);
  } finally { clearTimeout(timer); }
  assert.equal(origins.length, 2);
  assert.equal(abortedSignals.length, 1);
  assert.equal(counts.writes, 1);
  assert.notEqual(activeSignals[0], activeSignals[1]);
  delay = 0;
  assert.ok((await validated()).length);
  assert.equal(origins.length, 2);
});
test("deadline and pre-abort prevent cache admission", async () => {
  delay = 100;
  await assert.rejects(withSearchDeadline((signal) => validated(signal), { timeoutMs: 20 }), { name: "TimeoutError" });
  assert.equal(origins.length, 1);
  assert.equal(counts.writes, 0);
  const aborted = new AbortController();
  aborted.abort();
  await assert.rejects(validated(aborted.signal), { name: "AbortError" });
  assert.equal(origins.length, 1);
  delay = 0;
  assert.ok((await validated()).length);
  assert.equal(counts.writes, 1);
});

test("URL identity and requested limit remain separate data-cache keys", async () => {
  await validated(undefined, 24);
  await validated(undefined, 12);
  await scoped(() => api.getDeezerRelatedArtists("46", 24, { throwOnError: true, validatedCache: true }));
  assert.deepEqual(origins, ["/artist/45/related?limit=24", "/artist/45/related?limit=12", "/artist/46/related?limit=24"]);
  await validated(undefined, 24);
  assert.equal(origins.length, 3);
  assert.equal(counts.hits, 1);
});

test("artist top HTTP failure retains its one transport retry, without admitting a failed result", async () => {
  fault = "http"; failurePath = "/top";
  await assert.rejects(scoped(() => api.getDeezerArtistTopTracks({ id: "45", fan_count: null }, 10, { throwOnError: true, validatedCache: true })));
  assert.equal(origins.length, 2);
  assert.equal(counts.writes, 0);
  fault = null;
  assert.ok((await scoped(() => api.getDeezerArtistTopTracks({ id: "45", fan_count: null }, 10, { throwOnError: true, validatedCache: true }))).length);
  assert.equal(counts.writes, 1);
});

test("expired valid payload is not overwritten by a failing foreground refresh", async (t) => {
  const original = Date.now();
  let now = original;
  t.mock.method(Date, "now", () => now);
  const initial = await validated();
  now += 301000;
  fault = "application";
  await assert.rejects(validated());
  assert.equal(counts.writes, 1);
  fault = null;
  assert.deepEqual(await validated(), initial);
  assert.equal(counts.writes, 2);
  assert.equal(origins.length, 3);
});

test("abort during a data-cache lookup cannot launch a late fill or consume a hit", async () => {
  const cached = await validated();
  assert.ok(cached.length);
  const writes = counts.writes;
  const originCount = origins.length;
  cacheReadDelay = 30;
  for (const limit of [24, 25]) {
    const controller = new AbortController();
    const job = validated(controller.signal, limit);
    const timer = setTimeout(() => controller.abort(new DOMException("Lookup cancelled", "AbortError")), 5);
    try { await assert.rejects(job, { name: "AbortError" }); }
    finally { clearTimeout(timer); }
  }
  assert.equal(counts.writes, writes);
  assert.equal(origins.length, originCount);
});

test("stale fast-path comparison quantifies foreground refresh tradeoff", async (t) => {
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const { getDiscoveryCandidates } = await import("./candidates");
  const rawOptions = <T extends object>(options: T) => ({ ...options, validatedCache: false });
  const source: Parameters<typeof getDiscoveryCandidates>[1] = {
    track: (id, o = {}) => api.getDeezerTrack(id, rawOptions(o)),
    artist: (id, o = {}) => api.getDeezerArtist(id, rawOptions(o)),
    album: (id, o = {}) => api.getDeezerAlbum(id, rawOptions(o)),
    related: (id, limit, o = {}) => api.getDeezerRelatedArtists(id, limit, rawOptions(o)),
    top: (artist, limit, o = {}) => api.getDeezerArtistTopTracks(artist, limit, rawOptions(o)),
    albums: (id, limit, o = {}) => api.getDeezerArtistAlbums(id, limit, rawOptions(o)),
    tracks: (album, artist, limit, o = {}) => api.getDeezerAlbumTracks(album, artist, limit, rawOptions(o)),
  };
  const rawFast = () => scoped(() => getDiscoveryCandidates({ providerId: "123", seedType: "track", lane: "fast", variation: 0 }, source));
  const initialRaw = await rawFast();
  const initialValidated = await lane("track");
  assert.deepEqual(initialRaw, initialValidated.json);
  // Related/top TTL 300s has passed; the seed's 24h entry remains warm.
  now += 301000;
  delay = 20;
  const startRaw = performance.now();
  const rawBefore = { origin: origins.length, reads: counts.reads, writes: counts.writes };
  const staleRaw = await rawFast();
  const rawMs = performance.now() - startRaw;
  assert.deepEqual(staleRaw, initialRaw);
  await new Promise(resolve => setTimeout(resolve, 90));
  const rawDelta = { origin: origins.length - rawBefore.origin, reads: counts.reads - rawBefore.reads, writes: counts.writes - rawBefore.writes };
  const startValidated = performance.now();
  const validatedBefore = { origin: origins.length, reads: counts.reads, writes: counts.writes };
  const staleValidated = await lane("track");
  const validatedMs = performance.now() - startValidated;
  const validatedDelta = { origin: origins.length - validatedBefore.origin, reads: counts.reads - validatedBefore.reads, writes: counts.writes - validatedBefore.writes };
  assert.deepEqual(staleValidated.json, initialRaw);
  assert.deepEqual(validatedDelta, { origin: 5, reads: 6, writes: 5 });
  assert.deepEqual(rawDelta, validatedDelta);
  console.log("Expired fast path (20ms simulated per origin):", {
    rawMs: Math.round(rawMs), validatedMs: Math.round(validatedMs), rawDelta, validatedDelta,
  });
});
