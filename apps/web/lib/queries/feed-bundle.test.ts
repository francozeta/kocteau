import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { registerHooks } from "node:module";
import { fixtureModuleSource } from "../testing/module-source.ts";
import { after, before, beforeEach, test } from "node:test";
import { PostgrestClient } from "@supabase/postgrest-js";

const entries = new Map<string, { value: unknown }>();
const requests: {
  path: string;
  viewer: string | null;
  body: Record<string, unknown>;
}[] = [];
let viewer: string | null = "viewer-a";
let identityUnavailable = false;
let followingFailure: { code: string; message: string; status: number } | null = null;
let followingAuthors = ["fixture-author"];
let nextFollowingTimeout = false;
let failure: { code: string; message: string; status: number } | null = null;
const review = {
  id: "00000000-0000-4000-8000-000000000001",
  title: null,
  body: null,
  rating: 4,
  likes_count: 1,
  comments_count: 0,
  created_at: "2026-10-25T00:00:00Z",
  entities: {
    id: "fixture-track",
    provider: "deezer",
    provider_id: "42",
    type: "track",
    title: "Fixture track",
  },
  author: {
    id: "fixture-author",
    username: "fixture-listener",
    display_name: "Fixture listener",
  },
};
let rows: Record<string, unknown>[] = [];
function client(actor: string | null) {
  return new PostgrestClient("https://bundle.test/rest/v1", {
    retry: actor !== null,
    headers: actor ? { "x-fixture-viewer": actor } : {},
    fetch: async (input, init) => {
      const path = new URL(String(input)).pathname;
      const caller = new Headers(init?.headers).get("x-fixture-viewer");
      requests.push({
        path,
        viewer: caller,
        body: init?.body ? JSON.parse(String(init.body)) : {},
      });
      let data: unknown;
      let status = 200;
      if (path.endsWith("/get_recommended_feed_bundle")) {
        if (failure) {
          data = failure;
          status = failure.status;
        } else
          data = rows.map((row) => ({
            ...row,
            viewer_has_liked: caller === "viewer-a" && row.id === review.id,
            viewer_has_bookmarked:
              caller === "viewer-a" && row.id === review.id,
          }));
      } else if (path === "/rest/v1/profile_follows") {
        if (nextFollowingTimeout) {
          assert.ok(init?.signal, "Following must attach the read deadline");
          throw new DOMException("The operation timed out", "TimeoutError");
        }
        if (followingFailure) {
          data = followingFailure;
          status = followingFailure.status;
        } else {
          data = followingAuthors.map((following_id) => ({ following_id }));
        }
      } else if (path === "/rest/v1/reviews") {
        data = [review];
      } else if (path.endsWith("/get_viewer_review_collection_state")) {
        data = [
          {
            review_id: review.id,
            liked: caller === "viewer-a",
            bookmarked: caller === "viewer-a",
          },
        ];
      } else throw new Error("Unexpected origin call: " + path);
      return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json", "Retry-After": "0" },
      });
    },
  });
}
const profiles = [
  {
    id: "active-fixture",
    username: "active-fixture",
    display_name: "Fixture listener",
    avatar_url: null,
  },
];
const stubs = {
  empty: {},
  perf: { measureServerTask: (_name: string, run: () => unknown) => run() },
  server: { supabaseServer: async () => client(viewer) },
  public: { supabasePublic: () => client(null) },
  identity: { getCurrentFeedIdentity: async () => ({ userId: viewer, unavailable: identityUnavailable }) },
  profiles: { getRecentlyActiveProfiles: async () => profiles },
};
const key = Symbol.for("kocteau.feed-bundle.test");
const modules = new Map([
  ["server-only", "empty"],
  ["@/lib/perf", "perf"],
  ["@/lib/auth/server", "identity"],
  ["@/lib/supabase/server", "server"],
  ["@/lib/supabase/public", "public"],
  ["@/lib/queries/profiles", "profiles"],
]);
let feed: typeof import("./feed");
let getFeedResponse: typeof import("../../app/api/feed/route").GET;
before(async () => {
  Object.defineProperty(globalThis, "AsyncLocalStorage", {
    value: AsyncLocalStorage,
    configurable: true,
  });
  Object.defineProperty(globalThis, "__incrementalCache", {
    configurable: true,
    value: {
      generateSimpleCacheKey: async (value: string) => value,
      get: async (value: string) => entries.get(value) ?? null,
      set: async (value: string, data: unknown) => {
        entries.set(value, { value: data });
      },
    },
  });
  Object.defineProperty(globalThis, key, { value: stubs, configurable: true });
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      const name = modules.get(specifier);
      return name
        ? { url: "bundle-test:" + name, shortCircuit: true }
        : nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (!url.startsWith("bundle-test:")) return nextLoad(url, context);
      return {
        format: "module",
        source: fixtureModuleSource("kocteau.feed-bundle.test", stubs, url.slice("bundle-test:".length)),
        shortCircuit: true,
      };
    },
  });
  try {
    feed = await import("./feed");
    getFeedResponse = (await import("../../app/api/feed/route")).GET;
  } finally {
    hooks.deregister();
  }
});
after(() => {
  Reflect.deleteProperty(globalThis, key);
  Reflect.deleteProperty(globalThis, "__incrementalCache");
  Reflect.deleteProperty(globalThis, "AsyncLocalStorage");
});
beforeEach(() => {
  entries.clear();
  requests.length = 0;
  viewer = "viewer-a";
  identityUnavailable = false;
  followingFailure = null;
  followingAuthors = ["fixture-author"];
  nextFollowingTimeout = false;
  failure = null;
  rows = [
    {
      ...review,
      recommendation_score: "3.5",
      recommendation_reason: "taste_match",
    },
    {
      ...review,
      id: "00000000-0000-4000-8000-000000000002",
      recommendation_score: "2.5",
      recommendation_reason: "popular_recent",
    },
  ];
});
test("one authenticated call supplies bounded cards and flags without serializing private fields into public card data", async () => {
  const result = await feed.getFeedPageBundle(viewer, "for-you", { limit: 1 });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].path, "/rest/v1/rpc/get_recommended_feed_bundle");
  assert.deepEqual(Object.keys(requests[0].body), ["p_limit"]);
  assert.equal(result.feed.length, 1);
  assert.equal(result.feed[0].title, null);
  assert.equal(result.feed[0].body, null);
  assert.equal(result.feed[0].recommendation_score, 3.5);
  assert.deepEqual([...result.likedReviewIds], [review.id]);
  assert.deepEqual([...result.bookmarkedReviewIds], [review.id]);
  assert.equal(Object.hasOwn(result.feed[0], "viewer_has_liked"), false);
  assert.equal(Object.hasOwn(result.feed[0], "viewer_has_bookmarked"), false);
  assert.equal(entries.size, 0);
});
test("lookahead creates a deterministic cursor and sends it to the next RPC", async () => {
  const first = await feed.getFeedPageBundle(viewer, "for-you", { limit: 1 });
  assert.ok(first.nextCursor);
  const cursor = JSON.parse(
    Buffer.from(first.nextCursor, "base64url").toString(),
  );
  assert.deepEqual(cursor, {
    id: review.id,
    created_at: review.created_at,
    score: 3.5,
  });
  await feed.getFeedPageBundle(viewer, "for-you", {
    limit: 1,
    cursor: first.nextCursor,
  });
  assert.deepEqual(requests[1].body, {
    p_limit: 1,
    p_cursor_score: 3.5,
    p_cursor_created_at: review.created_at,
    p_cursor_id: review.id,
  });
});
test("account switching obtains each caller's flags without a shared private cache", async () => {
  const a = await feed.getFeedPageBundle(viewer, "for-you");
  viewer = "viewer-b";
  const b = await feed.getFeedPageBundle(viewer, "for-you");
  assert.deepEqual(a.feed, b.feed);
  assert.deepEqual([...a.likedReviewIds], [review.id]);
  assert.deepEqual([...b.likedReviewIds], []);
  assert.deepEqual([...b.bookmarkedReviewIds], []);
  assert.deepEqual(
    requests.map((r) => r.viewer),
    ["viewer-a", "viewer-b"],
  );
  assert.equal(entries.size, 0);
});
test("guests make no personalized origin calls and retain optional active profiles", async () => {
  const result = await feed.getFeedPageBundle(null, "for-you", {
    includeActiveUsers: true,
  });
  assert.deepEqual(result.feed, []);
  assert.deepEqual(result.activeUsers, profiles);
  assert.equal(requests.length, 0);
});
test("successful empty personalized results are not stored in the public cache", async () => {
  rows = [];
  assert.deepEqual((await feed.getFeedPageBundle(viewer, "for-you")).feed, []);
  rows = [
    {
      ...review,
      recommendation_score: 1,
      recommendation_reason: "popular_recent",
    },
  ];
  assert.equal(
    (await feed.getFeedPageBundle(viewer, "for-you")).feed.length,
    1,
  );
  assert.equal(requests.length, 2);
  assert.equal(entries.size, 0);
});
for (const error of [
  { code: "57014", message: "Statement timeout", status: 503, recoverable: true },
  { code: "PGRST003", message: "Pool timeout", status: 504, recoverable: true },
  { code: "42501", message: "Permission denied", status: 403, recoverable: false },
  { code: "42501", message: "Permission denied", status: 503, recoverable: false },
  { code: "PGRST301", message: "Invalid token", status: 401, recoverable: false },
  { code: "57014", message: "Rate limit", status: 429, recoverable: false },
  { code: "42883", message: "Some other function does not exist", status: 404, recoverable: false },
  { code: "UNKNOWN", message: "Unknown failure", status: 503, recoverable: false },
])
  test(
    "unexpected RPC failure " + error.code + " rejects after one origin call",
    async (t) => {
      t.mock.method(console, "error", () => {});
      failure = error;
      await assert.rejects(feed.getFeedPageBundle(viewer, "for-you"),
        (caught: unknown) => feed.canRecoverFeedRead(caught) === error.recoverable);
      assert.equal(requests.length, 1);
      assert.equal(entries.size, 0);
    },
  );
for (const code of ["PGRST202", "42883"])
  test(
    "missing recommendation bundle " + code + " fails closed without relabeling Latest",
    async (t) => {
      t.mock.method(console, "error", () => {});
      failure = {
        code,
        message: "Could not find function public.get_recommended_feed_bundle",
        status: 404,
      };
      const response = await getFeedResponse(new Request("http://localhost/api/feed?view=for-you"));
      assert.equal(response.status, 503);
      assert.equal(response.headers.get("cache-control"), "private, no-store");
      assert.equal(response.headers.get("retry-after"), "5");
      const body = await response.json();
      assert.equal(body.feed, undefined);
      assert.equal(body.recoverable, false);
      assert.deepEqual(requests.map((r) => r.path), [
        "/rest/v1/rpc/get_recommended_feed_bundle",
      ]);
      assert.equal(entries.size, 0);
    },
  );
test("the RPC input clamps requested page sizes to its documented budget", async () => {
  await feed.getFeedPageBundle(viewer, "for-you", { limit: 100 });
  await feed.getFeedPageBundle(viewer, "for-you", { limit: 0 });
  assert.deepEqual(
    requests.map((r) => r.body.p_limit),
    [30, 1],
  );
});

for (const error of [
  { status: 401, code: "PGRST301", message: "Invalid token", recoverable: false },
  { status: 403, code: "42501", message: "Permission denied", recoverable: false },
  { status: 429, code: "57014", message: "Rate limit", recoverable: false },
  { status: 503, code: "42501", message: "Permission denied", recoverable: false },
  { status: 503, code: "57014", message: "Statement timeout", recoverable: true },
  { status: 504, code: "PGRST003", message: "Pool timeout", recoverable: true },
  { status: 503, code: "UNKNOWN", message: "Unknown failure", recoverable: false },
]) {
  test("Following failure " + error.code + " " + error.status + " is not an empty successful page", async (t) => {
    t.mock.method(console, "error", () => {});
    followingFailure = error;
    const response = await getFeedResponse(new Request("http://localhost/api/feed?view=following"));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.get("retry-after"), "5");
    const body = await response.json();
    assert.equal(body.recoverable, error.recoverable);
    assert.equal(body.feed, undefined);
    assert.equal(body.nextCursor, undefined);
    assert.deepEqual(requests.map((r) => r.path), ["/rest/v1/profile_follows"]);
    assert.equal(entries.size, 0);
  });
}

test("Following healthy and genuinely empty reads preserve account boundaries", async () => {
  const response = await getFeedResponse(new Request("http://localhost/api/feed?view=following"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const body = await response.json();
  assert.equal(body.feed.length, 1);
  assert.equal(body.feed[0].viewer_has_liked, true);
  assert.equal(body.feed[0].viewer_has_bookmarked, true);
  assert.equal(body.requiresAuth, false);
  assert.deepEqual(requests.map((r) => [r.path,r.viewer]), [
    ["/rest/v1/profile_follows","viewer-a"],
    ["/rest/v1/reviews",null],
    ["/rest/v1/rpc/get_viewer_review_collection_state","viewer-a"],
  ]);
  assert.equal(entries.size, 0);
  requests.length = 0;
  viewer = "viewer-b";
  followingAuthors = [];
  const empty = await getFeedResponse(new Request("http://localhost/api/feed?view=following"));
  assert.equal(empty.status, 200);
  assert.deepEqual((await empty.json()).feed, []);
  assert.deepEqual(requests.map((r) => [r.path,r.viewer]), [
    ["/rest/v1/profile_follows","viewer-b"],
  ]);
  assert.equal(entries.size, 0);
});

test("Following distinguishes guest access from unavailable identity without origin reads", async () => {
  viewer = null;
  const guest = await getFeedResponse(new Request("http://localhost/api/feed?view=following"));
  assert.equal(guest.status, 200);
  const body=await guest.json();
  assert.equal(body.requiresAuth, true);
  assert.deepEqual(body.feed, []);
  identityUnavailable=true;
  const unavailable = await getFeedResponse(new Request("http://localhost/api/feed?view=following"));
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get("cache-control"), "private, no-store");
  assert.equal((await unavailable.json()).recoverable, false);
  assert.equal(requests.length, 0);
});

test("Following SDK timeout is classified once without reading reviews", async (t) => {
  t.mock.method(console, "error", () => {});
  nextFollowingTimeout = true;
  const response = await getFeedResponse(new Request("http://localhost/api/feed?view=following"));
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.recoverable, true);
  assert.equal(body.feed, undefined);
  assert.deepEqual(requests.map((r) => r.path), ["/rest/v1/profile_follows"]);
});
