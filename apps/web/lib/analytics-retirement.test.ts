import assert from "node:assert/strict";
import test from "node:test";
import { POST } from "../app/api/analytics/events/route";

test("a stale tab's analytics endpoint ignores the historical opt-in and never reads or writes data", async () => {
  const flag = process.env.NEXT_PUBLIC_KOCTEAU_ANALYTICS_ENABLED;
  const originalFetch = globalThis.fetch;
  process.env.NEXT_PUBLIC_KOCTEAU_ANALYTICS_ENABLED = "1";
  globalThis.fetch = async () => { throw new Error("Retired endpoint must not perform I/O"); };
  try {
    const result = POST();
    assert.equal(result.status, 204);
    assert.equal(result.headers.get("cache-control"), "private, no-store");
    assert.equal(await result.text(), "");
  } finally {
    globalThis.fetch = originalFetch;
    if (flag === undefined) delete process.env.NEXT_PUBLIC_KOCTEAU_ANALYTICS_ENABLED;
    else process.env.NEXT_PUBLIC_KOCTEAU_ANALYTICS_ENABLED = flag;
  }
});
