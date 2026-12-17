import assert from "node:assert/strict";
import { test } from "node:test";
import { createIntentPrefetchGate, isIntentPrefetchPath } from "./intent-prefetch.ts";
test("only local non-provider page navigation can be warmed", () => {
  for (const path of ["/", "/home", "/reviews", "/search", "/tracks/song-abcdef123456", "/library"]) assert.equal(isIntentPrefetchPath(path), true);
  for (const path of ["https://example.com", "//example.com", "/api/search", "/auth/callback", "/login", "/signup", "/track/deezer/123", "/album/deezer/123", "/artist/deezer/123", "/search/track/x/123", "/?compose=1", "/reviews#comments", "/\\example.com"]) assert.equal(isIntentPrefetchPath(path), false);
});
test("hover cooldown is bounded and applies independently per route", () => {
  const gate = createIntentPrefetchGate(2, 100);
  assert.equal(gate("/search", 0), true);
  assert.equal(gate("/search", 99), false);
  assert.equal(gate("/reviews", 99), true);
  assert.equal(gate("/search", 100), true);
  assert.equal(gate("/home", 101), true);
  assert.equal(gate("/reviews", 102), true);
});
