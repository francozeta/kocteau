import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { fixtureModuleSource } from "../testing/module-source.ts";

test("track expansion validates before reading and returns retryable, public-only lanes", async () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const calls: string[] = [];
  let fail = false;
  const stubs = {
    entities: { getEntityPageByRouteId: async () => {
      calls.push("entity");
      return { id, provider: "deezer", provider_id: "1", type: "track", title: "Track",
        artist_name: "Artist", artist_id: "artist" };
    } },
    artists: { getArtistPageById: async () => {
      calls.push("artist");
      return { provider: "deezer", provider_id: "10", name: "Artist" };
    } },
    recs: { getTrackRecommendations: async (options: {
      includeLocalSignals: boolean; includeRelatedCandidates: boolean;
      includeDeepCuts: boolean; contextArtist: { id: string }; strictProvider: boolean;
    }) => {
      calls.push(options.includeDeepCuts ? "deep" : "related");
      assert.equal(options.includeLocalSignals, false);
      assert.notEqual(options.includeRelatedCandidates, options.includeDeepCuts);
      assert.equal(options.contextArtist.id, "10");
      assert.equal(options.strictProvider, true);
      if (fail) throw new Error("unavailable");
      return [];
    } },
  };
  const symbol = "kocteau.track-expansion.test";
  Object.defineProperty(globalThis, Symbol.for(symbol), { value: stubs, configurable: true });
  const modules = new Map([["@/lib/queries/entities", "entities"], ["@/lib/queries/artists", "artists"],
    ["@/lib/queries/track-recommendations", "recs"]]);
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      const stub = modules.get(specifier);
      return stub ? { url: "expansion-test:" + stub, shortCircuit: true } : nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (!url.startsWith("expansion-test:")) return nextLoad(url, context);
      return { format: "module", source: fixtureModuleSource(symbol, stubs, url.slice("expansion-test:".length)), shortCircuit: true };
    },
  });
  try {
    const { GET, HEAD } = await import("../../app/api/discovery/map/track-recommendations/route");
    const base = "https://kocteau.com/api/discovery/map/track-recommendations";
    assert.equal(HEAD().status, 405);
    assert.equal((await GET(new Request(base + "?entityId=bad&lane=related"))).status, 400);
    assert.deepEqual(calls, []);
    const related = await GET(new Request(base + "?entityId=" + id + "&lane=related"));
    assert.equal(related.status, 200);
    assert.match(related.headers.get("Cache-Control") ?? "", /s-maxage=300/);
    assert.deepEqual(calls, ["entity", "artist", "related"]);
    const deep = await GET(new Request(base + "?entityId=" + id + "&lane=deep", { headers: { cookie: "session=fixture" } }));
    assert.equal(deep.headers.get("Cache-Control"), "private, no-store");
    assert.deepEqual(calls.slice(3), ["entity", "artist", "deep"]);
    fail = true;
    const error = await GET(new Request(base + "?entityId=" + id + "&lane=related"));
    assert.equal(error.status, 503);
    assert.equal(error.headers.get("Cache-Control"), "no-store");
  } finally {
    hooks.deregister();
    Reflect.deleteProperty(globalThis, Symbol.for(symbol));
  }
});
