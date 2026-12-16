import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicRouteIndex } from "./route-index.mjs";

const track = "/tracks/dream-pop-abcdef123456";
const album = "/albums/dream-pop-abcdef123456";
const user = "/u/listener";
const metadata = { version: "fixture-v1", expiresAt: 1000 };
const index = createPublicRouteIndex([track, album, user], metadata);

test("public canonical hits need no external dependency", () => {
  assert.deepEqual(index.resolve(track, 10), { kind: "found", path: track });
  assert.deepEqual(index.resolve(album, 10), { kind: "found", path: album });
  assert.deepEqual(index.resolve(user, 10), { kind: "found", path: user });
});
test("alternate slugs resolve within their own entity kind", () => {
  assert.deepEqual(index.resolve("/tracks/old-title-abcdef123456", 10),
    { kind: "redirect", path: track });
  assert.deepEqual(index.resolve("/reviews/old-title-abcdef123456", 10), { kind: "missing" });
});
test("unknown valid identities remain misses, not database reads", () => {
  for (let i = 0; i < 10000; i++) {
    assert.deepEqual(index.resolve("/tracks/random-" + i.toString(16).padStart(12, "0"), 10),
      { kind: "missing" });
  }
});
test("expired publication cannot claim absence", () => {
  assert.deepEqual(index.resolve("/tracks/unknown-000000000001", 1000), { kind: "unavailable" });
  assert.deepEqual(index.resolve(track, 1000), { kind: "unavailable" });
});
test("unsupported private, provider, and query-dependent routes do not match", () => {
  for (const path of ["/api/private", "/track/deezer/10", "/u/a", track + "?editReview=1"]) {
    assert.deepEqual(index.resolve(path, 10), { kind: "unsupported" });
  }
});
test("rejects collisions and noncanonical publication inputs", () => {
  assert.throws(() => createPublicRouteIndex([track, "/tracks/other-abcdef123456"], metadata));
  assert.throws(() => createPublicRouteIndex(["/settings"], metadata));
  assert.throws(() => createPublicRouteIndex([track], { version: "", expiresAt: 0 }));
});
