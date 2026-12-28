import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { fixtureModuleSource } from "../testing/module-source.ts";
import { after, before, beforeEach, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import type { EntityPage, EntityTasteTag } from "./entities";
import type { DeezerTrackResult } from "../deezer";

const calls: string[] = [];
let retainTasteCache = false;
let retainArtistCache = false;
const tasteCache = new Map<string, unknown>();
const requests: URL[] = [];
const collectionRequests: string[][] = [];
let loadTags = async (): Promise<EntityTasteTag[]> => [];
let loadSource = async (mode: string) => {
  calls.push(mode);
  return { seedLabel: "Artist", tracks: [] as DeezerTrackResult[] };
};
let queryRows: (table: string, url: URL) => unknown = () => [];
let queryStatus = 200;
let summaryResult: { review_count: number; average_rating: number | null } = {
  review_count: 0, average_rating: null,
};
const client = createClient("https://music.test", "sb_publishable_test", {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: async (input) => {
      const url = new URL(String(input));
      requests.push(url);
      const table = url.pathname.split("/").at(-1) ?? "";
      calls.push(table);
      const rows = queryStatus >= 400 ? queryRows(table, url) : table === "get_entity_review_summary"
        ? summaryResult
        : queryRows(table, url);
      return new Response(JSON.stringify(rows), {
        status: queryStatus,
        headers: { "Content-Type": "application/json" },
      });
    },
  },
});
const stubs = {
  empty: {},
  cache: {
    revalidateTag: () => { assert.fail("Read-only music queries must not invalidate cache tags"); },
    unstable_cache: (run: () => Promise<unknown>, keys: string[]) => async () => {
    const key = JSON.stringify(keys);
    const retain = (retainTasteCache && keys[0] === "entity-taste-tags") ||
      (retainArtistCache && keys[0] === "artist-route-v4");
    if (retain && tasteCache.has(key)) return tasteCache.get(key);
    const result = await run();
    if (retain) tasteCache.set(key, result);
    return result;
  } },
  perf: { measureServerTask: (_name: string, run: () => unknown) => run() },
  public: { supabasePublic: () => client },
  server: { supabaseServer: async () => client },
  viewer: { getViewerReviewCollectionState: async (_viewer: string, reviewIds: string[]) => {
    collectionRequests.push(reviewIds);
    return { likedReviewIds: new Set<string>(), bookmarkedReviewIds: new Set<string>() };
  } },
  tags: { getEntityTasteTags: () => { calls.push("tags"); return loadTags(); } },
  deezer: {
    getDeezerArtist: async () => { calls.push("identity"); return null; },
    getDeezerArtistAlbums: async () => { calls.push("albums"); return []; },
    getDeezerArtistTopTracks: async () => { calls.push("top"); return []; },
    getDeezerAlbum: async () => { calls.push("album"); return { artist_id: "10", artist_name: null }; },
    getDeezerAlbumTracks: async (_album: unknown, artist: { name: string }, limit: number) => {
      calls.push(artist.name, String(limit));
      return [];
    },
    getDeezerTrack: async () => {
      calls.push("catalog");
      return { artist_id: "10", artist_name: "Artist", artist_fan_count: 1000 };
    },
    isDeezerProviderId: (value: string) => /^[1-9]\d{0,19}$/.test(value),
    getDeezerErrorDetails: () => ({ kind: "unavailable" }),
  },
  source: {
    getCandidateSourceTracks: ({ mode }: { mode: string }) => loadSource(mode),
  },
};
const stubKey = Symbol.for("kocteau.music-io.test");
const modules = new Map([
  ["server-only", "empty"],
  ["next/cache", "cache"],
  ["@/lib/perf", "perf"],
  ["@/lib/supabase/public", "public"],
  ["@/lib/supabase/server", "server"],
  ["@/lib/queries/viewer", "viewer"],
  ["@/lib/queries/entities", "tags"],
  ["@/lib/deezer", "deezer"],
  ["@/lib/deezer-candidate-source", "source"],
]);
let pages: typeof import("../catalog/page-data");
let recommendations: typeof import("./track-recommendations");
let entities: typeof import("./entities");
let artists: typeof import("./artists");

before(async () => {
  Object.defineProperty(globalThis, stubKey, { value: stubs, configurable: true });
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      const stub = modules.get(specifier);
      return stub
        ? { url: `music-test:${stub}`, shortCircuit: true }
        : nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (!url.startsWith("music-test:")) return nextLoad(url, context);
      return {
        format: "module",
        source: fixtureModuleSource("kocteau.music-io.test", stubs, url.slice("music-test:".length)),
        shortCircuit: true,
      };
    },
  });
  try {
    pages = await import("../catalog/page-data");
    recommendations = await import("./track-recommendations");
    entities = await import("./entities");
    artists = await import("./artists");
  } finally {
    hooks.deregister();
  }
});
after(() => { Reflect.deleteProperty(globalThis, stubKey); });
beforeEach(() => {
  retainTasteCache = false;
  retainArtistCache = false;
  tasteCache.clear();
  calls.length = 0;
  requests.length = 0;
  collectionRequests.length = 0;
  queryStatus = 200;
  summaryResult = { review_count: 0, average_rating: null };
  loadTags = async () => [];
  loadSource = async (mode) => {
    calls.push(mode);
    return { seedLabel: "Artist", tracks: [] };
  };
  queryRows = () => [];
});
const options = {
  currentEntityId: "00000000-0000-4000-8000-000000000001",
  currentProviderId: "1",
  title: "Track",
  resolveLocalLinks: false,
};

test("external candidates finish while local tag resolution is still pending", async () => {
  let releaseTags!: (tags: EntityTasteTag[]) => void;
  loadTags = () => new Promise((resolve) => { releaseTags = resolve; });
  let completeSources!: () => void;
  const sourcesReady = new Promise<void>((resolve) => { completeSources = resolve; });
  let sources = 0;
  loadSource = async (mode) => {
    calls.push(mode);
    if (++sources === 2) completeSources();
    return { seedLabel: "Artist", tracks: [] };
  };
  const pending = recommendations.getTrackRecommendations(options);
  try {
    await Promise.race([
      sourcesReady,
      new Promise<never>((_, reject) => {
        const timer = setTimeout(() => reject(new Error("external lanes waited for local tags")), 1000);
        sourcesReady.then(() => clearTimeout(timer));
      }),
    ]);
    assert.deepEqual(calls.slice(0, 2), ["tags", "catalog"]);
    assert.ok(calls.includes("related"));
    assert.ok(calls.includes("deep-cut"));
  } finally {
    releaseTags([]);
    await pending;
  }
});

test("an explicitly empty tag result is reused without another tag read", async () => {
  await recommendations.getTrackRecommendations({ ...options, tags: [] });
  assert.equal(calls.filter((call) => call === "tags").length, 0);
  assert.equal(calls.filter((call) => call === "entity_preference_tags").length, 0);
});

test("omitted tags still resolve the entity's local signals", async () => {
  await recommendations.getTrackRecommendations(options);
  assert.equal(calls.filter((call) => call === "tags").length, 1);
});

test("disabled sources do not issue catalog, tag, or provider requests", async () => {
  const groups = await recommendations.getTrackRecommendations({
    ...options,
    includeLocalSignals: false,
    includeRelatedCandidates: false,
    includeDeepCuts: false,
    resolveCatalogContext: false,
  });
  assert.deepEqual(groups, []);
  assert.deepEqual(calls, []);
});

test("a failed external lane keeps candidates from the other lane", async (t) => {
  t.mock.method(console, "warn", () => {});
  loadSource = async (mode) => {
    if (mode === "related") throw new Error("provider unavailable");
    return { seedLabel: "Artist", tracks: [{
      provider: "deezer", provider_id: "200", type: "track", title: "Deep track",
      artist_name: "Other artist", artist_id: "20", cover_url: null, deezer_url: null,
      rank: 1000, artist_fan_count: 1000,
    }] };
  };
  const groups = await recommendations.getTrackRecommendations({ ...options, tags: [] });
  assert.ok(groups.flatMap((group) => group.recommendations)
    .some((track) => track.provider_id === "200"));
});

const entity: EntityPage = {
  id: options.currentEntityId, provider: "deezer", provider_id: "1", type: "track",
  title: "Track", artist_name: "Artist", artist_id: null, parent_album_id: null,
  cover_url: null, deezer_url: null, release_date: null, record_type: null,
  disambiguation: null, musicbrainz_recording_id: null,
  musicbrainz_release_group_id: null, first_release_date: null, genres: [],
};

test("a resolved public entity avoids another entity query", async () => {
  const bundle = await entities.getTrackPublicBundle(entity);
  assert.equal(bundle?.entity, entity);
  assert.deepEqual(calls.sort(), ["reviews"]);
});

test("id-only callers still load the public entity and preserve missing results", async () => {
  queryRows = (table, url) => {
    if (table !== "entities") return [];
    assert.equal(url.searchParams.get("short_id"), "eq.000000000000");
    return [entity];
  };
  const bundle = await entities.getTrackPublicBundle(entity.id);
  assert.deepEqual(bundle?.entity, entity);
  assert.deepEqual(calls.sort(), ["entities", "reviews"]);
  queryRows = (table) => table === "entities" ? [entity] : [];
  assert.equal(await entities.getTrackPublicBundle("00000000-0000-4000-8000-000000000002"), null);
});

test("review summaries preserve a null average for an empty discussion", async () => {
  const summary = await entities.getEntityReviewSummary(entity.id);
  assert.deepEqual(summary, { reviewCount: 0, averageRating: null });
  assert.deepEqual(calls, ["get_entity_review_summary"]);
});

test("review summaries preserve the complete count and fractional average", async () => {
  summaryResult = { review_count: 17, average_rating: 4.25 };
  const summary = await entities.getEntityReviewSummary("00000000-0000-4000-8000-000000000004");
  assert.deepEqual(summary, { reviewCount: 17, averageRating: 4.25 });
  assert.deepEqual(calls, ["get_entity_review_summary"]);
});

test("review cursors traverse equal timestamps without omissions or duplicates", async () => {
  const { decodeEntityReviewCursor } = await import("../reviews/entity-pagination");
  const rows = Array.from({ length: 35 }, (_, i) => ({
    id: `75000000-0000-4000-8000-${String(35 - i).padStart(12, "0")}`,
    created_at: `2026-10-${21 - Math.floor(i / 15)}T12:00:00.123456+00:00`,
    title: null, body: null, rating: 4, likes_count: 0, comments_count: 0,
    is_pinned: false, author: null,
  }));
  queryRows = (table, url) => {
    assert.equal(table, "reviews");
    const params = url.searchParams;
    assert.equal(params.get("entity_id"), "eq." + entity.id);
    assert.equal(params.get("limit"), "13");
    assert.equal(params.get("order"), "created_at.desc,id.desc");
    let filtered = rows;
    const filter = params.get("or");
    if (filter) {
      const match = filter.match(/^\(created_at\.lt\.([^,]+),and\(created_at\.eq\.([^,]+),id\.lt\.([^)]+)\)\)$/);
      assert.ok(match, "cursor filter must keep timestamp and UUID comparisons");
      const [, olderThan, sameTime, id] = match;
      assert.equal(olderThan, sameTime);
      assert.equal(params.get("created_at"), "lte." + olderThan);
      filtered = rows.filter((row) => row.created_at < olderThan
        || (row.created_at === sameTime && row.id < id));
    }
    return filtered.slice(0, Number(params.get("limit")));
  };
  const ids: string[] = [];
  let cursor: string | null = null;
  let pages = 0;
  do {
    const page = await entities.getEntityReviewsPage(entity.id, cursor);
    assert.ok(page.reviews.length <= 12);
    ids.push(...page.reviews.map((review) => review.id));
    if (page.nextCursor) {
      const last = page.reviews.at(-1)!;
      assert.deepEqual(decodeEntityReviewCursor(page.nextCursor), {
        id: last.id, created_at: last.created_at,
      });
    }
    cursor = page.nextCursor;
    assert.ok(++pages <= 3, "pagination must terminate");
  } while (cursor);
  assert.equal(pages, 3);
  assert.deepEqual(ids, rows.map((row) => row.id));
  assert.equal(new Set(ids).size, rows.length);
  const completedRequests = requests.length;
  await assert.rejects(entities.getEntityReviewsPage(entity.id, "invalid"), /Invalid review cursor/);
  assert.equal(requests.length, completedRequests);
});

test("the viewer can edit an older review outside the visible page", async () => {
  const own = { id: "own-review", title: "My title", body: "Older note", rating: 4, is_pinned: false };
  queryRows = () => own;
  const state = await entities.getTrackViewerState("viewer", entity.id, []);
  assert.equal(state.viewerReviewId, own.id);
  assert.deepEqual(state.viewerReview, own);
  assert.equal(requests[0].searchParams.get("author_id"), "eq.viewer");
  assert.equal(requests[0].searchParams.get("entity_id"), "eq." + entity.id);
  assert.deepEqual(collectionRequests, [[]]);
});

test("a visible own review avoids a second read and guests do no private work", async () => {
  const review = {
    id: "own-review", title: null, body: null, rating: 4, likes_count: 0, comments_count: 0,
    created_at: "2026-10-21T12:00:00Z", is_pinned: false,
    author: { id: "viewer", username: "viewer", display_name: null, avatar_url: null },
  };
  const state = await entities.getTrackViewerState("viewer", entity.id, [review]);
  assert.equal(state.viewerReviewId, review.id);
  assert.equal(requests.length, 0);
  assert.deepEqual(collectionRequests, [[review.id]]);
  const guest = await entities.getTrackViewerState(null, entity.id, [review]);
  assert.equal(guest.viewerReviewId, null);
  assert.equal(requests.length, 0);
  assert.equal(collectionRequests.length, 1);
});

test("temporary read failures propagate instead of becoming empty review pages", async () => {
  const entityId = "00000000-0000-4000-8000-000000000003";
  queryStatus = 503;
  queryRows = () => ({ code: "TEST_UNAVAILABLE", message: "temporarily unavailable" });
  await assert.rejects(entities.getEntityReviewsPage(entityId));
  const failedAttempts = requests.length;
  assert.ok(failedAttempts > 0);
  queryStatus = 200;
  queryRows = () => [];
  assert.deepEqual(await entities.getEntityReviewsPage(entityId), { reviews: [], nextCursor: null });
  assert.equal(requests.length, failedAttempts + 1);
});


test("a failed taste-tag lookup does not cache its empty fallback", async (t) => {
  const warning = t.mock.method(console, "warn", () => {});
  retainTasteCache = true;
  queryStatus = 400;
  queryRows = () => ({ message: "temporary fixture failure", code: "fixture" });
  const id = "00000000-0000-4000-8000-000000000099";
  assert.deepEqual(await entities.getEntityTasteTags(id), []);
  assert.deepEqual(warning.mock.calls[0]?.arguments, [
    "[entities.getEntityTasteTags] lookup unavailable",
    { entityId: id, name: "fixture", message: "temporary fixture failure" },
  ]);
  queryStatus = 200;
  queryRows = () => [{
    source: "manual", weight: 2.8,
    preference_tags: { id: "dream-pop", kind: "genre", slug: "dream-pop", label: "Dream pop" },
  }];
  const recovered = await entities.getEntityTasteTags(id);
  assert.equal(recovered[0]?.label, "Dream pop");
  assert.equal(recovered[0]?.weight, 1);
  assert.equal(requests.at(-1)?.searchParams.get("source"), "eq.manual");
  assert.equal(calls.filter((call) => call === "entity_preference_tags").length, 2);
});


test("canonical entity failures reject while optional ID reads retain their fallback", async () => {
  const id = "10000000-1234-4000-8000-000000000001";
  const shortId = "100000001234";
  queryStatus = 403;
  queryRows = () => ({ code: "42501", message: "Fixture read denied" });

  await assert.rejects(entities.getEntityPageByRouteId(shortId), { code: "42501" });
  await assert.rejects(entities.getEntityPageByRouteId(id), { code: "42501" });
  assert.equal(await entities.getEntityPageById(id), null);

  queryStatus = 200;
  queryRows = () => [];
  assert.equal(await entities.getEntityPageByRouteId(shortId), null);
  assert.equal(await entities.getEntityPageByRouteId(id), null);
});

test("catalog pages reuse artist identity and preserve the missing picture fallback", async () => {
  const artist = { provider: "deezer", provider_id: "10", name: "Artist", image_url: "cover" } as import("./artists").ArtistPage;
  const complete = await pages.getArtistPageData(artist);
  assert.equal(complete.artist.picture_url, "cover");
  assert.deepEqual(calls.splice(0), ["albums", "top"]);
  const missing = await pages.getArtistPageData({ ...artist, image_url: null });
  assert.equal(missing.artist.name, artist.name);
  assert.deepEqual(calls, ["identity", "albums", "top"]);
});

test("catalog pages keep local album credit and never send unrelated IDs to Deezer", async () => {
  const album = { provider: "deezer", provider_id: "20", artist_name: "Local artist" } as EntityPage;
  await pages.getAlbumPageData(album);
  assert.deepEqual(calls.splice(0), ["album", "Local artist", "18"]);
  await pages.getAlbumPageData({ ...album, provider: "other" });
  await pages.getArtistPageData({ provider: "other" } as import("./artists").ArtistPage);
  assert.deepEqual(calls, []);
});

test("artist short-id reads reuse a normalized persistent cache key", async () => {
  retainArtistCache = true;
  const artist = { id: "abcdef12-3456-4000-8000-000000000001", name: "Artist" };
  queryRows = () => [artist];
  assert.equal((await artists.getArtistPageByRouteId("abcdef123456"))?.id, artist.id);
  assert.equal((await artists.getArtistPageByRouteId("ABCDEF123456"))?.id, artist.id);
  assert.equal((await artists.getArtistPageById(artist.id))?.id, artist.id);
  assert.equal(await artists.getArtistPageById(artist.id.slice(0,-1)+"2"), null);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].searchParams.get("short_id"), "eq.abcdef123456");
});

test("artist route cache never turns an origin error into a missing record", async (t) => {
  retainArtistCache = true;
  t.mock.method(console, "error", () => {});
  queryStatus = 503;
  queryRows = () => ({ code: "XX000", message: "unavailable" });
  await assert.rejects(artists.getArtistPageByRouteId("abcdef123456"));
  const failed = requests.length;
  queryStatus = 200;
  queryRows = () => [{ id: "abcdef12-3456-4000-8000-000000000001", name: "Artist" }];
  assert.equal((await artists.getArtistPageByRouteId("ABCDEF123456"))?.name, "Artist");
  assert.equal(requests.length, failed + 1);
});

test("canonical track local recommendations do not touch the provider", async () => {
  const groups = await recommendations.getTrackRecommendations({
    ...options, tags: [], includeRelatedCandidates: false, includeDeepCuts: false,
    resolveLocalLinks: false,
  });
  assert.deepEqual(groups, []);
  assert.deepEqual(calls, []);
});

test("a single joint selection reuses the confirmed artist or looks up the track once", async () => {
  const input = { ...options, tags: [], contextArtist: { id: "10", name: "Artist", fan_count: null } };
  await recommendations.getTrackRecommendations(input);
  assert.deepEqual(calls, ["related", "deep-cut"]);
  calls.length = 0;
  await recommendations.getTrackRecommendations({ ...input, contextArtist: null });
  assert.deepEqual(calls, ["catalog", "related", "deep-cut"]);
});

test("complete first-page summaries count reviews without counting null ratings in the average", async () => {
  queryRows = () => [{ rating: 2.5 }, { rating: 4 }, { rating: null }];
  const summary = (await entities.getTrackDiscussion(entity.id, null)).reviewSummary;
  assert.deepEqual(summary, { reviewCount: 3, averageRating: 3.25 });
  assert.deepEqual(calls, ["reviews"]);
});

test("a lookahead row retains the full-discussion summary RPC", async () => {
  queryRows = () => Array.from({ length: 13 }, () => ({ rating: 4 }));
  summaryResult = { review_count: 17, average_rating: 4.25 };
  assert.deepEqual((await entities.getTrackDiscussion(entity.id, null)).reviewSummary,
    { reviewCount: 17, averageRating: 4.25 });
  assert.deepEqual(calls, ["reviews", "get_entity_review_summary"]);
});
