import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicRouteIndex } from "./route-index.mjs";
import { classifyPublicRead, createRouteExistenceHints } from "./traffic-policy.ts";
import { buildEntityCanonicalPath, getShortRouteId, parseSeoRouteSegment, slugifyForUrl } from "../seo-routes.ts";
import { safeInternalPath } from "../internal-path.ts";
import { attachEntityIds } from "../search/entity-links.ts";
import { resolveProviderMetadata } from "../catalog/provider-metadata.ts";
import { withSearchDeadline } from "../search/deadline.ts";
import { searchPhasesToRefetch } from "../search/client-readiness.ts";

const uuid = (i: number) => i.toString(16).padStart(8, "0") + "-abcd-4000-8000-000000000001";
const titles = ["Sea, Swallow Me", "東京", "Sueño & Noise", "a/b?c#d", "", "A--B", "50%_", "😀", "  ", "Μουσική"];
const kinds = ["track", "album", "artist"] as const;
test("property: canonical identity survives arbitrary label/provider changes and aliases terminate", () => {
  for (let i = 0; i < 256; i++) for (const type of kinds) {
    const id = uuid(i);
    const title = titles[i % titles.length]!;
    const path = buildEntityCanonicalPath({ id, title, type, provider: "deezer", provider_id: "12" });
    assert.equal(path, buildEntityCanonicalPath({ id, title, type, provider: "other", provider_id: "98" }));
    const segment = path.split("/").at(-1)!;
    assert.equal(parseSeoRouteSegment(segment)?.id, getShortRouteId(id));
    assert.equal(slugifyForUrl(slugifyForUrl(title)), slugifyForUrl(title));
    const index = createPublicRouteIndex([path], { version: "fixture", expiresAt: 100 });
    const alias = path.replace(segment, "old-label-" + getShortRouteId(id));
    const resolved = index.resolve(alias, 99);
    assert.equal(resolved.kind, alias === path ? "found" : "redirect");
    assert.deepEqual(index.resolve(path, 99), { kind: "found", path });
    assert.deepEqual(index.resolve(path, 100), { kind: "unavailable" });
  }
});
test("counterexample: 48-bit compact route IDs are not injective over UUIDs", () => {
  const a = "abcdef12-3456-4000-8000-000000000001";
  const b = "abcdef12-3456-4000-8000-000000000002";
  assert.notEqual(a, b);
  assert.equal(getShortRouteId(a), getShortRouteId(b));
  assert.throws(() => createPublicRouteIndex([
    buildEntityCanonicalPath({ id: a, title: "A", type: "track" }),
    buildEntityCanonicalPath({ id: b, title: "B", type: "track" }),
  ], { version: "fixture", expiresAt: 100 }));
});
test("property: allowed internal redirects remain same-origin", () => {
  const parts = ["", "/", "https:", "evil.test", "\\", "%2f", "%5c", "..", "%2e%2e", "\t", "\n", "?", "#", "x"];
  for (const a of parts) for (const b of parts) for (const c of parts) {
    const candidate = "/" + a + b + c;
    const path = safeInternalPath(candidate);
    if (path !== null) {
      const url = new URL(path, "https://kocteau.local");
      assert.equal(url.origin, "https://kocteau.local", candidate);
      assert.ok(!url.pathname.startsWith("//"), candidate);
    }
  }
});
test("property: no write or auth callback falls under public-read policy", () => {
  for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) {
    for (const path of ["/", "/api/search", "/api/discovery/map", "/tracks/x-abcdef123456", "/auth/callback", "/login", "/api/reviews"]) {
      assert.equal(classifyPublicRead(method, path), null);
    }
  }
  for (const path of ["/auth/callback", "/login", "/signup", "/_next/static/chunks/a.js"]) {
    for (const method of ["GET", "HEAD"]) assert.equal(classifyPublicRead(method, path), null);
  }
});
test("property: bounded route hints agree with independent LRU model over generated operations", () => {
  for (const capacity of [0, 1, 2, 4, 16]) {
    const hints = createRouteExistenceHints(capacity);
    let model: { key: string; exists: boolean; until: number }[] = [];
    let seed = 42;
    let now = 0;
    for (let n = 0; n < 2048; n++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const key = String((seed >>> 8) % 24);
      now += (seed >>> 16) % 3000;
      if (seed & 1) {
        const exists = Boolean(seed & 2);
        hints.set(key, exists, now);
        if (capacity) model = [...model.filter(x => x.key !== key), { key, exists, until: now + (exists ? 300000 : 15000) }].slice(-capacity);
      } else {
        const found = model.find(x => x.key === key);
        const valid = found && found.until > now ? found : undefined;
        model = model.filter(x => x.key !== key);
        if (valid) model.push(valid);
        assert.equal(hints.get(key, now), valid?.exists, `capacity=${capacity}, step=${n}`);
      }
    }
  }
  for (const capacity of [Infinity, NaN, -1, 0.5]) assert.throws(() => createRouteExistenceHints(capacity), RangeError);
});
test("property: canonical linking never guesses on conflict or re-queries known identities", async () => {
  for (let n = 1; n <= 128; n++) {
    const known = String(n);
    const unknown = String(n + 1000);
    const input = [{ provider_id: known, entity_id: "a" }, { provider_id: known, entity_id: "b" }, { provider_id: known }, { provider_id: unknown }];
    for (const ordered of [input, [...input].reverse()]) {
      let calls = 0;
      const output = await attachEntityIds(ordered, async ids => {
        calls++;
        assert.deepEqual(ids, [unknown]);
        return new Map([[unknown, "c"]]);
      });
      assert.equal(calls, 1);
      assert.deepEqual(output.map(x => x.entity_id), ordered.map(x => x.entity_id ?? (x.provider_id === unknown ? "c" : null)));
    }
  }
});
test("property: provider metadata does zero remote reads for known or invalid IDs", async () => {
  for (let n = 0; n < 256; n++) {
    let locals = 0, remotes = 0;
    const valid = n % 3 !== 0, known = n % 3 === 1;
    const result = await resolveProviderMetadata(String(n), () => valid,
      async () => { locals++; return known ? { id: n } : null; },
      async () => { remotes++; return { id: n }; });
    assert.equal(locals, valid ? 1 : 0);
    assert.equal(remotes, valid && !known ? 1 : 0);
    assert.equal(result.kind, !valid ? "missing" : known ? "local" : "remote");
  }
});
test("property: refresh selects precisely failed phases or all phases on explicit healthy refresh", () => {
  for (let mask = 0; mask < 256; mask++) {
    const phases = Array.from({ length: 8 }, (_, i) => ({ isError: Boolean(mask & (1 << i)) }));
    assert.deepEqual(searchPhasesToRefetch(phases), phases.map(x => mask === 0 || x.isError));
  }
});
test("counterexample regression: non-cooperative provider cannot keep caller waiting forever", async () => {
  const started = performance.now();
  await assert.rejects(withSearchDeadline(() => new Promise<never>(() => {}), { timeoutMs: 10 }), { name: "TimeoutError" });
  assert.ok(performance.now() - started < 1500, "scheduler tolerance, not a latency SLA");
});

test("counterexample regression: identical slug and compact prefix cannot hide duplicate publication rows", () => {
  const path = "/tracks/same-title-abcdef123456";
  assert.throws(() => createPublicRouteIndex([path, path], { version: "fixture", expiresAt: 100 }), /Duplicate public path/);
});
