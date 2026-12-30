import assert from "node:assert/strict";
import { test } from "node:test";
import { feedInfiniteQueryOptions, type FeedInfiniteQueryData } from "../../queries/feed";
import { FetchJsonError, fetchJson } from "../../queries/http";

test("feed retries only an explicitly recoverable 503, once", () => {
  const options = feedInfiniteQueryOptions("for-you");
  assert.equal(typeof options.retry, "function");
  if (typeof options.retry !== "function") return;
  assert.equal(options.retry(0, new FetchJsonError("Unavailable", 503, true)), true);
  assert.equal(options.retry(1, new FetchJsonError("Unavailable", 503, true)), false);
  for (const status of [401, 403, 429, 500, 503, 504]) {
    assert.equal(options.retry(0, new FetchJsonError("Denied or unknown", status)), false);
  }
  for (const status of [401, 403, 429]) {
    assert.equal(options.retry(0, new FetchJsonError("Denied", status, true)), false);
  }
  assert.equal(options.retryOnMount, false);
  assert.equal(options.refetchOnReconnect, false);
  assert.equal(options.retryDelay, 5_000);
});

test("client accepts only a literal recoverable flag from the private error", async (t) => {
  for (const recoverable of [true, false, undefined, "true"]) {
    const mock = t.mock.method(globalThis, "fetch", async () => Response.json(
      { error: "Unavailable", recoverable }, { status: 503 },
    ));
    await assert.rejects(fetchJson("/api/feed"), (error: unknown) =>
      error instanceof FetchJsonError && error.status === 503 &&
      error.recoverable === (recoverable === true));
    mock.mock.restore();
  }
});

test("a denied refresh preserves the successful infinite-query cards", async (t) => {
  const { QueryClient } = await import("@tanstack/react-query");
  const client = new QueryClient();
  const options = feedInfiniteQueryOptions("for-you");
  const previous: FeedInfiniteQueryData = {
    pages: [{
      feed: [{ id: "fixture-card", title: "Fixture review", body: null, rating: 4,
        likes_count: 0, comments_count: 0, created_at: "2026-10-25T00:00:00Z",
        author: null, entities: null }],
      activeUsers: [], nextCursor: null, view: "for-you",
    }],
    pageParams: [null],
  };
  client.setQueryData(options.queryKey, previous);
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(
    { error: "Unavailable", recoverable: false }, { status: 503 },
  ));
  try {
    await assert.rejects(client.fetchInfiniteQuery({ ...options, staleTime: 0 }));
    assert.deepEqual(client.getQueryData(options.queryKey), previous);
    assert.equal(fetch.mock.callCount(), 1);
    assert.equal(client.getQueryState(options.queryKey)?.status, "error");
    const query = client.getQueryCache().find({ queryKey: options.queryKey });
    assert.ok(query);
    assert.equal(typeof options.refetchOnMount, "function");
    assert.equal(typeof options.refetchOnWindowFocus, "function");
    if (typeof options.refetchOnMount === "function") assert.equal(Reflect.apply(options.refetchOnMount, undefined, [query]), false);
    if (typeof options.refetchOnWindowFocus === "function") assert.equal(Reflect.apply(options.refetchOnWindowFocus, undefined, [query]), false);
  } finally {
    client.clear();
  }
});

test("Following terminal refresh keeps cards and allows a single manual recovery", async (t) => {
  const { QueryClient, InfiniteQueryObserver } = await import("@tanstack/react-query");
  const client = new QueryClient();
  const options = feedInfiniteQueryOptions("following");
  const previous: FeedInfiniteQueryData = {
    pages: [{
      feed: [{ id: "fixture-card", title: "Fixture review", body: null, rating: 4,
        likes_count: 0, comments_count: 0, created_at: "2026-10-25T00:00:00Z",
        author: null, entities: null }],
      activeUsers: [], nextCursor: "fixture-cursor", view: "following",
    }],
    pageParams: [null],
  };
  client.setQueryData(options.queryKey, previous);
  const observer = new InfiniteQueryObserver(client, { ...options, enabled: false });
  let denied = true;
  const fetch = t.mock.method(globalThis, "fetch", async () => denied
    ? Response.json({ error: "Unavailable", recoverable: false }, { status: 503 })
    : Response.json(previous.pages[0]));
  try {
    await observer.refetch({ cancelRefetch: false });
    const failed = observer.getCurrentResult();
    assert.equal(failed.isRefetchError, true);
    assert.equal(failed.isFetchNextPageError, false);
    assert.equal(failed.hasNextPage, true);
    assert.deepEqual(failed.data, previous);
    assert.equal(fetch.mock.callCount(), 1);
    denied = false;
    await observer.refetch({ cancelRefetch: false });
    const recovered = observer.getCurrentResult();
    assert.equal(recovered.isSuccess, true);
    assert.equal(recovered.isRefetchError, false);
    assert.deepEqual(recovered.data, previous);
    assert.equal(fetch.mock.callCount(), 2);
  } finally {
    observer.destroy();
    client.clear();
  }
});
