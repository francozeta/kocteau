import assert from "node:assert/strict";
import test from "node:test";
import { GET, POST } from "../../app/api/starter/proposals/route";
import { GET as getById } from "../../app/api/starter/proposals/[id]/route";

test("old editors cannot restart retired context generation", async () => {
  const result = GET();
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await result.json(), { proposal: null, available: false, stale: false, needsResearch: false });
  for (const response of [POST(), getById()]) {
    assert.equal(response.status, 410);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
  }
});
