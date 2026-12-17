import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyPublicRead, malformedProviderPath, createRouteExistenceHints } from "./traffic-policy.ts";

test("limits costly public reads, not auth callbacks, writes or static assets", () => {
  for (const path of ["/api/search", "/api/deezer/search", "/api/discovery/map", "/search/track/music/123", "/album/deezer/12", "/artist/deezer/12", "/api/og/track/abc", "/tracks/music-abcdef123456/opengraph-image"]) {
    assert.equal(classifyPublicRead("GET", path), "expensive", path);
  }
  for (const path of ["/", "/home", "/tracks/music-abcdef123456", "/reviews/music-abcdef123456", "/u/franco", "/sitemap.xml", "/search", "/docs/architecture", "/api/feed", "/api/starter/rail", "/api/profiles/active", "/api/tracks/recent", "/api/reviews/abc/bundle", "/api/reviews/abc/comments"]) {
    assert.equal(classifyPublicRead("HEAD", path), "documents", path);
  }
  for (const path of ["/auth/callback", "/login", "/_next/static/chunks/a.js", "/logo.svg", "/api/notifications", "/api/searching", "/studio/health"]) {
    assert.equal(classifyPublicRead("GET", path), null, path);
  }
  assert.equal(classifyPublicRead("POST", "/reviews/music-abcdef123456"), null);
});

test("rejects malformed external IDs without changing valid canonical or provider URLs", () => {
  for (const path of ["/album/deezer/abc", "/artist/deezer/0", "/track/deezer/%ZZ", "/search/track/music/12x", "/track/deezer/123456789012345678901"]) {
    assert.equal(malformedProviderPath(path), true, path);
  }
  for (const path of ["/track/deezer/123", "/album/deezer/123/", "/search/album/music/123", "/tracks/music-abcdef123456", "/search", "/search/artist/music/%31"]) {
    assert.equal(malformedProviderPath(path), false, path);
  }
});

test("existence hints expire, distinguish misses and bound memory", () => {
  const hints = createRouteExistenceHints(2);
  hints.set("a", false, 0);
  hints.set("b", true, 0);
  assert.equal(hints.get("a", 14_999), false);
  assert.equal(hints.get("a", 15_000), undefined);
  assert.equal(hints.get("b", 15_000), true);
  hints.set("c", true, 15_001);
  hints.set("d", false, 15_002);
  assert.equal(hints.get("b", 15_003), undefined);
  assert.equal(hints.get("c", 315_001), undefined);
  assert.equal(hints.get("d", 15_003), false);
});
