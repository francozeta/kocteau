import assert from "node:assert/strict";
import { test } from "node:test";
import { isIntentPrefetchPath } from "./intent-prefetch.ts";
test("prefetch only known navigation targets, not arbitrary identities or private routes", () => {
  for (const path of ["/home","/search","/help"]) assert.equal(isIntentPrefetchPath(path),true);
  for (const path of ["/","/docs","/docs/architecture","/reviews","/library","/api/search","/login","/track/deezer/123","/tracks/music-abcdef123456","/search/track/x/123","/reviews?q=x","//example.com","https://example.com"]) assert.equal(isIntentPrefetchPath(path),false);
});
