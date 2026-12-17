import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewLookupKey, matchesReviewIdentity } from "./canonical-identity.ts";

const id = "abcdef12-3456-4000-8000-000000000001";
test("full UUID and canonical short ID share an indexed cache key", () => {
  assert.equal(reviewLookupKey(id), "abcdef123456");
  assert.equal(reviewLookupKey(id.toUpperCase()), "abcdef123456");
  assert.equal(reviewLookupKey("ABCDEF123456"), "abcdef123456");
  assert.equal(reviewLookupKey("ABCDEF12"), "abcdef12");
});
test("identity resolution never accepts a different complete UUID with the same prefix", () => {
  assert.equal(matchesReviewIdentity(id, id.toUpperCase()), true);
  assert.equal(matchesReviewIdentity(id, "abcdef12-3456-4000-8000-000000000002"), false);
  assert.equal(matchesReviewIdentity("abcdef123456", id), true);
  assert.equal(matchesReviewIdentity("abcdef12", id), true);
  assert.equal(matchesReviewIdentity("abcdef129999", id), false);
  assert.equal(matchesReviewIdentity("abcdef123456", "invalid"), false);
});
test("malformed identifiers do not receive lookup keys", () => {
  for (const value of ["", "abc", "abcdef1234567", "abcdef12%", "abcdef12/"]) {
    assert.equal(reviewLookupKey(value), null);
    assert.equal(matchesReviewIdentity(value, id), false);
  }
});
