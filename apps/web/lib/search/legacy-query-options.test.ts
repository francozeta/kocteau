import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { deezerTrackSearchQueryOptions } from "../../queries/tracks";

test("legacy track search has one browser attempt and explicit recovery", async (t) => {
  let requests = 0;
  const fetchMock = t.mock.method(globalThis, "fetch", async () => {
    requests++;
    return requests === 1
      ? Response.json({ error: "Provider unavailable" }, { status: 502 })
      : Response.json([{ provider_id: "12", title: "Recovered" }]);
  });
  const client = new QueryClient();
  const options = { ...deezerTrackSearchQueryOptions("cocteau"), gcTime: Infinity };
  try {
    assert.equal(options.retry, false);
    assert.equal(options.retryOnMount, false);
    assert.equal(options.refetchOnWindowFocus, false);
    assert.equal(options.refetchOnReconnect, false);
    await assert.rejects(client.fetchQuery(options), /Provider unavailable/);
    assert.equal(fetchMock.mock.callCount(), 1);
    const result = await client.fetchQuery(options);
    assert.equal(result[0]?.provider_id, "12");
    assert.equal(fetchMock.mock.callCount(), 2);
    assert.deepEqual(await client.fetchQuery(options), result);
    assert.equal(fetchMock.mock.callCount(), 2, "fresh results must be reused");
  } finally {
    client.clear();
  }
});
