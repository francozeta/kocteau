import assert from "node:assert/strict";
import { test } from "node:test";
import { parseProfileRevalidation } from "./profile-revalidation.ts";

test("profile invalidation only accepts normalized usernames or absent fields", () => {
  assert.deepEqual(parseProfileRevalidation({ previousUsername: " OLD_Name ", nextUsername: "new_name" }), { previousUsername: "old_name", nextUsername: "new_name" });
  assert.deepEqual(parseProfileRevalidation({ previousUsername: null, nextUsername: "" }), {});
  for (const value of [null, 4, true, "abc", [], { previousUsername: {} }, { nextUsername: 4 }, { nextUsername: "/../reviews" }, { nextUsername: "ab" }, { nextUsername: "a".repeat(21) }, { nextUsername: "abc?foo" }, { nextUsername: "%2F" }]) {
    assert.equal(parseProfileRevalidation(value), null);
  }
});
