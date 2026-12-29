import assert from "node:assert/strict";
import { test } from "node:test";
import { applyEdgeResponsePolicy } from "./edge-response.ts";

test("preview hosts never index or cache application responses", () => {
  for (const host of ["localhost:4173", "kocteau.example.workers.dev", "preview.kocteau.com"]) {
    const result = applyEdgeResponsePolicy(new Request("https://" + host + "/reviews"), new Response("public", { headers: { "Cache-Control": "public, max-age=300" } }));
    assert.equal(result.headers.get("Cache-Control"), "private, no-store");
    assert.match(result.headers.get("X-Robots-Tag")!, /noindex/);
  }
});

test("canonical anonymous reads retain their original policy", () => {
  const original = new Response("public", { headers: { "Cache-Control": "public, max-age=300" } });
  assert.equal(applyEdgeResponsePolicy(new Request("https://kocteau.com/reviews"), original), original);
});

test("session-bearing, private, failed and unsafe responses cannot become shared cache entries", async () => {
  for (const req of [
    new Request("https://kocteau.com/", { headers: { cookie: "session=a" } }),
    new Request("https://kocteau.com/reviews", { headers: { authorization: "Bearer fixture" } }),
    new Request("https://kocteau.com/auth/callback?code=fixture"),
    new Request("https://kocteau.com/api/viewer/saved-reviews"),
    new Request("https://kocteau.com/api/feed"),
    new Request("https://kocteau.com/?code=fixture"),
    new Request("https://kocteau.com/home?code=fixture"),
    new Request("https://kocteau.com/reviews", { headers: { rsc: "1" } }),
    new Request("https://kocteau.com/reviews", { headers: { "next-router-state-tree": "fixture" } }),
    new Request("https://kocteau.com/api/reviews", { method: "POST" }),
  ]) {
    const result = applyEdgeResponsePolicy(req, new Response("fixture", { headers: { "Cache-Control": "public, max-age=300" } }));
    assert.equal(result.headers.get("Cache-Control"), "private, no-store");
    assert.equal(await result.text(), "fixture");
  }
  const result = applyEdgeResponsePolicy(new Request("https://kocteau.com/"), new Response(null, { status: 429, headers: { "Retry-After": "60" } }));
  assert.equal(result.status, 429);
  assert.equal(result.headers.get("Retry-After"), "60");
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
});

test("redirect and multiple Set-Cookie fields survive policy application", () => {
  const headers = new Headers({ Location: "/home" });
  headers.append("Set-Cookie", "a=1; Path=/; HttpOnly");
  headers.append("Set-Cookie", "b=2; Path=/; HttpOnly");
  const result = applyEdgeResponsePolicy(new Request("https://kocteau.com/auth/callback"), new Response(null, { status: 303, headers }));
  assert.equal(result.status, 303);
  assert.equal(result.headers.get("Location"), "/home");
  assert.deepEqual(result.headers.getSetCookie(), headers.getSetCookie());
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
});
