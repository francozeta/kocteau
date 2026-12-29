import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyPublicRead, malformedProviderPath, deniedPublicRead } from "./traffic-policy.ts";

test("limits costly public reads, not auth callbacks, writes or static assets", () => {
  for (const path of ["/search/track/music/123", "/album/deezer/12", "/artist/deezer/12", "/track/deezer/12"]) {
    assert.equal(classifyPublicRead("GET", path), "resolver", path);
  }
  for (const path of ["/api/search", "/api/deezer/search", "/api/discovery/map", "/api/og/track/abc", "/tracks/music-abcdef123456/opengraph-image"]) {
    assert.equal(classifyPublicRead("GET", path), "expensive", path);
  }
  for (const path of ["/", "/home", "/tracks/music-abcdef123456", "/reviews/music-abcdef123456", "/u/franco", "/sitemap.xml", "/search", "/help/terms", "/api/feed", "/api/starter/rail", "/api/profiles/active", "/api/tracks/recent", "/api/reviews/abc/bundle", "/api/reviews/abc/comments"]) {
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

test("crawlers cannot trigger interactive provider work, but canonical content stays reachable", () => {
  for (const userAgent of ["Googlebot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "GPTBot"]) {
    const headers = { "user-agent": userAgent };
    for (const path of ["/search", "/search/track/x/12", "/track/deezer/12", "/album/deezer/12", "/artist/deezer/12", "/api/search", "/api/deezer/search", "/api/discovery/map"]) {
      for (const method of ["GET", "HEAD"]) assert.equal(deniedPublicRead(new Request("https://kocteau.com"+path, {headers, method})), 404, path);
    }
    for (const path of ["/", "/reviews", "/tracks/music-abcdef123456", "/reviews/music-abcdef123456", "/albums/music-abcdef123456", "/artists/music-abcdef123456", "/u/franco", "/robots.txt", "/sitemap.xml", "/llms.txt", "/help", "/tracks/music-abcdef123456/opengraph-image"]) {
      assert.equal(deniedPublicRead(new Request("https://kocteau.com"+path, {headers})), null, path);
    }
  }
  for (const path of ["/search", "/track/deezer/12", "/api/search"]) assert.equal(deniedPublicRead(new Request("https://kocteau.com"+path, {headers: {"user-agent":"Mozilla/5.0"}})), null);
  assert.equal(deniedPublicRead(new Request("https://kocteau.com/api/search", {method:"POST", headers:{"user-agent":"Googlebot"}})), null);
});
test("malformed canonical and legacy IDs stop before origin regardless of user agent", () => {
  for (const path of ["/tracks/nonsense", "/reviews/bogus", "/albums/foo/bad", "/artists/foo/%ZZ", "/reviews/nope/slug", "/u/!bad"]) assert.equal(deniedPublicRead(new Request("https://kocteau.com"+path)), 404, path);
  for (const path of ["/tracks/music-abcdef123456", "/reviews/abcdef12/slug", "/artists/foo/abcdef12", "/tracks/foo/abcdef12-3456-4000-8000-000000000001", "/u/franco"]) assert.equal(deniedPublicRead(new Request("https://kocteau.com"+path)), null, path);
});

test("social image routes validate their parent identity instead of treating the image as an ID", () => {
  for (const path of ["/tracks/music-abcdef123456/opengraph-image", "/tracks/music-abcdef123456/twitter-image", "/reviews/abcdef12/slug/opengraph-image", "/tracks/music-abcdef123456/opengraph-image/abc"]) assert.equal(deniedPublicRead(new Request("https://kocteau.com"+path)), null, path);
  for (const path of ["/tracks/bogus/opengraph-image", "/reviews/bogus/twitter-image"]) assert.equal(deniedPublicRead(new Request("https://kocteau.com"+path)), 404, path);
});

test("image transforms and legacy identities are bounded before expensive rendering", () => {
  assert.equal(classifyPublicRead("GET", "/_next/image"),"expensive");
  assert.equal(classifyPublicRead("GET", "/_next/static/chunks/a.js"),null);
  for (const path of ["/review/bad","/track/bad","/tracks/old/bad/provider"]) assert.equal(deniedPublicRead(new Request("https://kocteau.com"+path)),404);
  for (const path of ["/review/abcdef12","/track/abcdef123456","/tracks/old/abcdef123456/provider"]) assert.equal(deniedPublicRead(new Request("https://kocteau.com"+path)),null);
});


test("retired track maps reject even the former intent header", () => {
  const url = new URL("https://kocteau.com/api/tracks/music-abcdef123456/music-map");
  const headers = { "x-kocteau-music-map": "1" };
  assert.equal(classifyPublicRead("GET", url.pathname), "expensive");
  assert.equal(deniedPublicRead(new Request(url, { headers })), 404);
  assert.equal(deniedPublicRead(new Request(url)), 404);
  assert.equal(deniedPublicRead(new Request(url, { method: "HEAD", headers })), 404);
  const legacy = new URL("/tracks/music-abcdef123456?musicMap=full", url);
  assert.equal(deniedPublicRead(new Request(legacy)), null);
  assert.equal(classifyPublicRead("GET", legacy.pathname), "documents");
  assert.equal(deniedPublicRead(new Request(legacy, { headers: { "user-agent": "Googlebot" } })), 404);
});

test("retired documentation is missing for people and crawlers, including raw text and variants", () => {
  for (const path of ["/docs", "/docs/", "/docs/current", "/docs/current/raw", "/docs/llms.txt", "/docs/architecture?x=1", "/docs/opengraph-image"]) {
    for (const method of ["GET", "HEAD"]) {
      const url = new URL(path, "https://kocteau.com");
      assert.equal(classifyPublicRead(method, url.pathname), "missing", path);
      for (const agent of ["Mozilla/5.0", "Googlebot"]) {
        assert.equal(deniedPublicRead(new Request(url, { method, headers: { "user-agent": agent } })), 404, path);
      }
    }
  }
  for (const path of ["/help", "/help/terms", "/help/changelog", "/llms.txt", "/docs-other"]) {
    assert.equal(deniedPublicRead(new Request("https://kocteau.com" + path)), null, path);
  }
});
