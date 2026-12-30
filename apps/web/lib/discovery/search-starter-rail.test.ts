import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { after, before, beforeEach, test } from "node:test";
import { fixtureModuleSource } from "../testing/module-source.ts";

const calls: unknown[][] = [];
let viewer: string | null = null;
const stubs = {
  auth: { getCurrentUserId: async () => { calls.push(["auth"]); return viewer; } },
  rail: {
    getPublicStarterTracks: async (options: unknown) => { calls.push(["public", options]); return []; },
    getStarterTracksForSurface: async (options: unknown) => { calls.push(["personalized", options]); return []; },
  },
  gallery: { getSearchStarterTracks: async (...args: unknown[]) => {
    calls.push(["gallery", ...args]);
    return Array.from({ length: 32 }, (_, index) => ({ id: String(index) }));
  } },
};

const stubKey = Symbol.for("kocteau.search-starter-rail.test");
let route: typeof import("../../app/api/starter/rail/route");
before(async () => {
  Object.defineProperty(globalThis, stubKey, { value: stubs, configurable: true });
  const modules = new Map([
    ["@/lib/auth/server", "auth"],
    ["@/lib/queries/starter", "rail"],
    ["@/lib/discovery/search-starters", "gallery"],
  ]);
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      const name = modules.get(specifier);
      return name ? { url: "search-starter-rail:" + name, shortCircuit: true } : nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (!url.startsWith("search-starter-rail:")) return nextLoad(url, context);
      return {
        format: "module",
        source: fixtureModuleSource("kocteau.search-starter-rail.test", stubs, url.slice("search-starter-rail:".length)),
        shortCircuit: true,
      };
    },
  });
  try { route = await import("../../app/api/starter/rail/route"); }
  finally { hooks.deregister(); }
});
after(() => Reflect.deleteProperty(globalThis, stubKey));
beforeEach(() => { calls.length = 0; viewer = null; });
const exact = "surface=search&context=search-orbit&limit=32";
function request(query: string) {
  return new Request("https://kocteau.test/api/starter/rail?" + query, {
    headers: { Cookie: "untrusted=fixture" },
  });
}

test("the exact Search gallery request uses only the bounded anonymous loader for any viewer", async () => {
  viewer = "viewer-private-fixture";
  const response = await route.GET(request(exact));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.equal((await response.json()).tracks.length, 32);
  assert.deepEqual(calls, [["gallery"]]);
});

test("other or ambiguous rail queries retain the authenticated path and existing cap", async () => {
  viewer = "viewer-private-fixture";
  for (const query of [
    "surface=search&context=search-orbit&limit=999",
    exact + "&limit=1000",
    exact + "&viewerId=other",
    "surface=search&context=search&limit=32",
  ]) {
    calls.length = 0;
    await route.GET(request(query));
    assert.deepEqual(calls[0], ["auth"]);
    assert.equal(calls[1][0], "personalized");
    assert.equal((calls[1][1] as { limit: number }).limit, 12);
    assert.equal(calls.length, 2);
  }
});

test("the existing guest rail never receives an unbounded limit", async () => {
  await route.GET(request("surface=home&limit=10000"));
  assert.deepEqual(calls, [["auth"], ["public", { limit: 12, contextKey: "home" }]]);
});
