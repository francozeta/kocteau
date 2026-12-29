import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalLookupKey, matchesCanonicalIdentity } from "./canonical-identity.ts";

const id = "abcdef12-3456-4000-8000-000000000001";
test("full UUID and canonical short ID share an indexed cache key", () => {
  assert.equal(canonicalLookupKey(id), "abcdef123456");
  assert.equal(canonicalLookupKey(id.toUpperCase()), "abcdef123456");
  assert.equal(canonicalLookupKey("ABCDEF123456"), "abcdef123456");
  assert.equal(canonicalLookupKey("ABCDEF12"), "abcdef12");
});
test("identity resolution never accepts a different complete UUID with the same prefix", () => {
  assert.equal(matchesCanonicalIdentity(id, id.toUpperCase()), true);
  assert.equal(matchesCanonicalIdentity(id, "abcdef12-3456-4000-8000-000000000002"), false);
  assert.equal(matchesCanonicalIdentity("abcdef123456", id), true);
  assert.equal(matchesCanonicalIdentity("abcdef12", id), true);
  assert.equal(matchesCanonicalIdentity("abcdef129999", id), false);
  assert.equal(matchesCanonicalIdentity("abcdef123456", "invalid"), false);
});
test("malformed identifiers do not receive lookup keys", () => {
  for (const value of ["", "abc", "abcdef1234567", "abcdef12%", "abcdef12/"]) {
    assert.equal(canonicalLookupKey(value), null);
    assert.equal(matchesCanonicalIdentity(value, id), false);
  }
});
