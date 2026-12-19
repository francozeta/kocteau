import assert from "node:assert/strict";
import { test } from "node:test";
import { enforceEdgeReadPolicy } from "./edge-read-policy.ts";

function fixture() {
  const calls: string[] = [];
  const env = {
    KOCTEAU_DOCUMENT_LIMIT: { async limit({ key }: { key: string }) { calls.push(key); return { success: true }; } },
    KOCTEAU_RESOLVER_LIMIT: { async limit({ key }: { key: string }) { calls.push(key); return { success: false }; } },
    KOCTEAU_EXPENSIVE_LIMIT: { async limit({ key }: { key: string }) { calls.push(key); return { success: false }; } },
  };
  return { env, calls };
}

test("malformed provider IDs never reach limit bindings or origin", async () => {
  const { env, calls } = fixture();
  const response = await enforceEdgeReadPolicy(new Request("https://kocteau.com/album/deezer/invalid", { headers: { "CF-Connecting-IP": "192.0.2.1" } }), env);
  assert.equal(response?.status, 404);
  assert.equal(calls.length, 0);
});

test("rate limits use the ingress IP and independent route classes", async () => {
  const { env, calls } = fixture();
  const headers = { "CF-Connecting-IP": "192.0.2.1", "X-Forwarded-For": "192.0.2.99", "User-Agent": "Mozilla/5.0" };
  assert.equal(await enforceEdgeReadPolicy(new Request("https://kocteau.com/reviews", { headers }), env), null);
  const result = await enforceEdgeReadPolicy(new Request("https://kocteau.com/api/search?q=fixture", { headers, method: "HEAD" }), env);
  assert.equal(result?.status, 429);
  assert.equal(result?.body, null);
  assert.equal(result?.headers.get("Retry-After"), "60");
  assert.deepEqual(calls, ["kocteau:documents:192.0.2.1", "kocteau:expensive:192.0.2.1"]);
});

test("writes, auth callbacks and local reads without CF IP bypass this read-only policy", async () => {
  const { env, calls } = fixture();
  const headers = { "CF-Connecting-IP": "192.0.2.1" };
  for (const request of [
    new Request("https://kocteau.com/api/search", { method: "POST", headers }),
    new Request("https://kocteau.com/auth/callback", { headers }),
    new Request("http://localhost:4173/api/search"),
    new Request("https://kocteau.com/_next/static/chunks/a.js", { headers }),
  ]) assert.equal(await enforceEdgeReadPolicy(request, env), null);
  assert.equal(calls.length, 0);
});

test("binding errors deny expensive work with a retryable uncached 503", async () => {
  const { env } = fixture();
  env.KOCTEAU_EXPENSIVE_LIMIT.limit = async () => { throw new Error("binding unavailable"); };
  const result = await enforceEdgeReadPolicy(new Request("https://kocteau.com/api/discovery/map", { headers: { "CF-Connecting-IP": "192.0.2.1" } }), env);
  assert.equal(result?.status, 503);
  assert.equal(result?.headers.get("Cache-Control"), "no-store");
  assert.equal(result?.headers.get("Retry-After"), "10");
});

test("declared crawlers are denied before provider reads or rate-limiter calls", async () => {
  const {env,calls} = fixture();
  const headers = {"CF-Connecting-IP":"192.0.2.1","User-Agent":"Googlebot"};
  for (const path of ["/api/search","/api/deezer/search","/api/discovery/map","/track/deezer/12","/album/deezer/12","/search/track/music/12","/tracks/broken"]) {
    assert.equal((await enforceEdgeReadPolicy(new Request("https://kocteau.com"+path,{headers}),env))?.status,404);
  }
  assert.equal(calls.length,0);
  assert.equal(await enforceEdgeReadPolicy(new Request("https://kocteau.com/reviews",{headers}),env),null);
  assert.equal(calls.length,1);
});

test("resolver aliases share a budget isolated from search and canonical reads", async () => {
  const { env, calls } = fixture();
  const headers = { "CF-Connecting-IP": "192.0.2.1", "User-Agent": "Mozilla/5.0" };
  const read = (path: string) => enforceEdgeReadPolicy(new Request("https://kocteau.com" + path, { headers }), env);
  for (const path of ["/track/deezer/42?x=1", "/search/album/music/123", "/artist/deezer/9"]) {
    assert.equal((await read(path))?.status, 429);
  }
  assert.deepEqual(calls, Array(3).fill("kocteau:resolver:192.0.2.1"));
  env.KOCTEAU_EXPENSIVE_LIMIT.limit = async () => ({ success: true });
  assert.equal(await read("/api/search?q=test"), null);
  assert.equal(await read("/tracks/music-abcdef123456"), null);
  assert.equal(await read("/auth/callback"), null);
  assert.equal(calls.length, 4);
});
