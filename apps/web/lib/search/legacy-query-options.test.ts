import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { deezerTrackSearchQueryOptions } from "../../queries/tracks";

test("legacy track search attempts once, then recovers only on explicit retry", { timeout: 3000 }, async (t) => {
  let requests = 0;
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    requests++ === 0
      ? Response.json({ error: "Provider unavailable" }, { status: 502 })
      : Response.json([{ provider_id: "12", title: "Recovered" }]),
  );
  const client = new QueryClient();
  const options = { ...deezerTrackSearchQueryOptions("cocteau"), gcTime: Infinity };
  const observer = new QueryObserver(client, options);
  let unsubscribe: (() => void) | undefined;
  try {
    await assert.rejects(client.fetchQuery({ ...options, retryDelay: 0 }), /Provider unavailable/);
    assert.equal(fetchMock.mock.callCount(), 1);
    unsubscribe = observer.subscribe(() => {});
    client.getQueryCache().onFocus();
    client.getQueryCache().onOnline();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(fetchMock.mock.callCount(), 1, "failed search must not automatically refresh");
    const result = await observer.refetch();
    assert.equal(result.data?.[0]?.provider_id, "12");
    assert.equal(fetchMock.mock.callCount(), 2);
    assert.deepEqual(await client.fetchQuery(options), result.data);
    assert.equal(fetchMock.mock.callCount(), 2, "fresh results must be reused");
  } finally {
    unsubscribe?.();
    client.clear();
  }
});

test("stale successful legacy track search still refreshes on mount", { timeout: 3000 }, async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    Response.json([{ provider_id: "12", title: "Refreshed" }]),
  );
  const client = new QueryClient();
  const options = { ...deezerTrackSearchQueryOptions("cocteau"), gcTime: Infinity };
  client.setQueryData(options.queryKey, [], { updatedAt: Date.now() - 61_000 });
  const observer = new QueryObserver(client, options);
  let unsubscribe: (() => void) | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      unsubscribe = observer.subscribe((result) => {
        if (result.isError) reject(result.error);
        if (result.isSuccess && !result.isFetching) resolve();
      });
    });
    assert.equal(fetchMock.mock.callCount(), 1);
    assert.equal(observer.getCurrentResult().data?.[0]?.provider_id, "12");
  } finally {
    unsubscribe?.();
    client.clear();
  }
});
