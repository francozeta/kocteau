import { createServer } from "node:http";
import { createHmac } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { setTimeout as delay } from "node:timers/promises";

export async function startJourneyFixture({ reviewCount = 14, providerResponse, secondViewer = false, recommendedFeed = false, starterDelayMs = 0, followingFeed = false, reviewComments = false, trackViewerOrder = false } = {}) {
  const entity = {
    id: "10000000-1234-4000-8000-000000000001",
    short_id: "100000001234",
    provider: "deezer",
    provider_id: "42",
    type: "track",
    title: "Fixture track",
    artist_name: "Fixture artist",
    artist_id: trackViewerOrder ? "30000000-1234-4000-8000-000000000001" : null,
    parent_album_id: trackViewerOrder ? "40000000-1234-4000-8000-000000000001" : null,
    cover_url: null,
    deezer_url: null,
    release_date: null,
    record_type: null,
    disambiguation: null,
    created_at: "2026-10-25T00:00:00Z",
    updated_at: "2026-10-25T00:00:00Z",
    musicbrainz_recording_id: null,
    musicbrainz_release_group_id: null,
    first_release_date: null,
    genres: [],
  };
  const author = {
    id: "20000000-1234-4000-8000-000000000001",
    username: "fixture-listener",
    display_name: "Fixture listener",
    avatar_url: null,
  };
  const reviews = Array.from({ length: reviewCount }, (_, index) => {
    const prefix = (index + 1).toString(16).padStart(8, "0");
    return {
      id: prefix + "-1234-4000-8000-000000000001",
      short_id: prefix + "1234",
      title: "Fixture review " + (index + 1),
      body: "Synthetic listening note for isolated trace verification.",
      rating: 4,
      likes_count: 0,
      comments_count: reviewComments && index === 0 ? 1 : 0,
      is_pinned: false,
      created_at: new Date(Date.UTC(2026, 9, 25, 12, 0, index)).toISOString(),
      entity_id: entity.id,
      author_id: author.id,
      updated_at: "2026-10-25T00:00:00Z",
      entities: entity,
      author,
    };
  });
  const album = {
    ...entity,
    id: "40000000-1234-4000-8000-000000000001",
    short_id: "400000001234",
    provider_id: "43",
    type: "album",
    title: "Fixture album",
    parent_album_id: null,
  };
  const artist = {
    id: "30000000-1234-4000-8000-000000000001",
    short_id: "300000001234",
    provider: "deezer",
    provider_id: "44",
    name: "Fixture artist",
    image_url: null,
    deezer_url: null,
    musicbrainz_id: null,
    musicbrainz_match_score: null,
    artist_type: null,
    country_code: null,
    disambiguation: null,
    life_span_begin: null,
    life_span_end: null,
    genres: [],
    musicbrainz_synced_at: null,
    created_at: "2026-10-25T00:00:00Z",
    updated_at: "2026-10-25T00:00:00Z",
  };
  const authUser = {
    id: author.id,
    aud: "authenticated",
    role: "authenticated",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: "2026-10-25T00:00:00Z",
  };
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const secondUser = { ...authUser, id: "50000000-1234-4000-8000-000000000001" };
  function signAccessToken(user) {
    const unsignedToken = encode({ alg: "HS256", typ: "JWT" }) + "." + encode({
      sub: user.id,
      aud: "authenticated",
      role: "authenticated",
      iss: "http://127.0.0.1:54321/auth/v1",
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    return unsignedToken + "." + createHmac("sha256", "isolated-fixture-only").update(unsignedToken).digest("base64url");
  }
  const accessToken = signAccessToken(authUser);
  const secondAccessToken = signAccessToken(secondUser);
  const viewers = new Map([["Bearer " + accessToken, authUser]]);
  if (secondViewer) viewers.set("Bearer " + secondAccessToken, secondUser);
  const profile = {
    ...author,
    created_at: "2026-10-25T00:00:00Z",
    updated_at: "2026-10-25T00:00:00Z",
    bio: null,
    spotify_url: null,
    apple_music_url: null,
    deezer_url: null,
    onboarded: true,
    taste_onboarded: true,
  };
  const secondProfile = { ...profile, id: secondUser.id, username: "second-listener", display_name: "Second listener" };
  const state = {
    beforeTrackRead: null,
    fail: false,
    failTable: null,
    failRequest: null,
    recommendedFeedFailures: [],
    followingFailures: [],
    followingPagination: false,
    followingReads: [],
    recommendedFeedPagination: false,
    failureStatus: 503,
    identityMode: "normal",
    extraEntities: [],
    extraArtists: [],
    extraProfiles: [],
    headerDelayMs: 80,
    bodyDelayMs: 0,
    reads: 0,
    readQueries: [],
    providerRequests: [],
    starterTracks: [],
    viewerReads: 0,
    authReads: 0,
    authFailure: null,
    authRefreshResponse: null,
    publicIdentityAuthViolations: 0,
    transactions: [],
    envelopeTypes: {},
  };
  const origin = createServer(async (req, res) => {
    const url = new URL(req.url, "http://fixture.local");
    res.setHeader("Content-Type", "application/json");
    if (url.pathname.startsWith("/provider/")) {
      const path = url.pathname.slice("/provider".length);
      state.providerRequests.push(path);
      const response = providerResponse?.(path, url.searchParams);
      if (response) {
        if (response.delayMs) await delay(response.delayMs);
        res.writeHead(response.status ?? 200).end(JSON.stringify(response.body));
      } else {
        res.end('{"data":[]}');
      }
      return;
    }
    const viewer = viewers.get(req.headers.authorization);
    if (secondViewer && url.pathname === "/auth/v1/logout") {
      res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
      res.setHeader("Access-Control-Allow-Headers", "authorization, apikey, x-client-info, x-supabase-api-version, content-type");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.writeHead(req.method === "OPTIONS" || viewer ? 204 : 401).end();
      return;
    }
    if (url.pathname === "/auth/v1/token" && state.authRefreshHandler) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      await state.authRefreshHandler(JSON.parse(Buffer.concat(chunks).toString()), res);
      return;
    }
    if (url.pathname === "/auth/v1/token" && state.authRefreshResponse) {
      res.end(JSON.stringify(state.authRefreshResponse));
      return;
    }
    if (url.pathname === "/auth/v1/user") {
      state.authReads++;
      if (state.authFailure) {
        const {status, code} = state.authFailure;
        res.writeHead(status).end(JSON.stringify({code, message:"Fixture auth unavailable"}));
        return;
      }
      if (viewer)
        res.end(JSON.stringify(viewer));
      else
        res
          .writeHead(401)
          .end(JSON.stringify({ message: "Invalid fixture session" }));
      return;
    }
    if (!url.pathname.startsWith("/rest/v1/")) {
      res.writeHead(404).end("{}");
      return;
    }
    const table = url.pathname.split("/").at(-1);
    state.reads++;
    state.readQueries.push({ table, limit: url.searchParams.get("limit") });
    if (trackViewerOrder && state.beforeTrackRead) await state.beforeTrackRead(table, viewer?.id);
    const isViewer = Boolean(viewer);
    if (isViewer) state.viewerReads++;
    const identityTable = ["reviews", "entities", "artists"].includes(
      url.pathname.split("/").at(-1),
    );
    if (
      isViewer &&
      identityTable &&
      (url.searchParams.has("short_id") || url.searchParams.has("id"))
    )
      state.publicIdentityAuthViolations++;
    const { fail, failureStatus, headerDelayMs, bodyDelayMs, identityMode } =
      state;
    const selected = (!state.failTable || state.failTable === table) &&
      (!state.failRequest || state.failRequest(url));
    const waitMs = table === "starter_tracks" && starterDelayMs ? starterDelayMs : fail && !selected ? 80 : headerDelayMs;
    if (waitMs) await delay(waitMs);
    if (fail && selected) {
      res.writeHead(failureStatus).end(
        JSON.stringify({
          code: "FIXTURE_UNAVAILABLE",
          message: "Isolated synthetic Data API failure",
        }),
      );
      return;
    }

    if (followingFeed && table === "profile_follows") {
      const follower = url.searchParams.get("follower_id");
      state.followingReads.push({ viewerId: viewer?.id ?? null, follower });
      if (!viewer || follower !== "eq." + viewer.id) {
        res.writeHead(403).end(JSON.stringify({ code: "42501", message: "Fixture relationship scope mismatch" }));
        return;
      }
      const failure = state.followingFailures.shift();
      if (failure) {
        res.writeHead(failure.status, { "Retry-After": "0" }).end(JSON.stringify({
          code: failure.code, message: "Fixture relationship failure",
        }));
        return;
      }
      res.end(JSON.stringify(viewer.id === authUser.id ? [{ following_id: author.id }] : []));
      return;
    }
    if (followingFeed && table === "get_viewer_review_collection_state") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const params = JSON.parse(Buffer.concat(chunks).toString());
      if (!viewer) {
        res.writeHead(403).end(JSON.stringify({ code: "42501", message: "Fixture viewer state denied" }));
        return;
      }
      res.end(JSON.stringify(params.p_review_ids.map((review_id) => ({
        review_id, liked: viewer.id === authUser.id, bookmarked: false,
      }))));
      return;
    }
    if (recommendedFeed && table === "get_recommended_feed_bundle") {
      const failure = state.recommendedFeedFailures.shift();
      if (failure) {
        res.writeHead(failure.status).end(JSON.stringify({
          code: failure.code, message: failure.message ?? "Isolated synthetic recommendation failure",
        }));
        return;
      }
      let page = reviews.slice(0, 8);
      if (state.recommendedFeedPagination) {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const params = JSON.parse(Buffer.concat(chunks).toString());
        const start = params.p_cursor_id
          ? reviews.findIndex((review) => review.id === params.p_cursor_id) + 1
          : 0;
        page = reviews.slice(start, start + params.p_limit + 1);
      }
      res.end(JSON.stringify(page.map((review) => ({
        ...review, recommendation_score: 1, recommendation_reason: "popular_recent",
        viewer_has_liked: viewer?.id === authUser.id,
        viewer_has_bookmarked: false,
      }))));
      return;
    }
    let rows =
      table === "reviews"
        ? reviews
        : table === "entities"
          ? [entity, album, ...state.extraEntities]
          : table === "artists"
            ? [artist, ...state.extraArtists]
            : table === "profiles"
              ? [profile, ...(secondViewer ? [secondProfile] : []), ...state.extraProfiles]
              : table === "starter_tracks"
                ? state.starterTracks
                : [];
    if (reviewComments && table === "review_comments") {
      // The second review intentionally advertises zero: direct hash links
      // must still retrieve the referenced reply despite a stale count.
      const reviewId = url.searchParams.get("review_id")?.replace(/^eq\./, "");
      const index = reviews.slice(0, 2).findIndex(review => review.id === reviewId);
      if (index !== -1) {
        rows = [{
          id: "60000000-1234-4000-8000-00000000000" + (index + 1),
          review_id: reviewId, author_id: author.id, parent_id: null,
          body: "Fixture comment loaded automatically", author,
          created_at: "2026-10-25T00:00:00Z", updated_at: "2026-10-25T00:00:00Z",
        }];
      }
    }
    const short = url.searchParams.get("short_id"),
      id = url.searchParams.get("id");
    if (short) {
      const prefix = short.replace(/^(eq|like)\./, "").replace(/%$/, "");
      rows = rows.filter((x) => x.short_id.startsWith(prefix));
    }
    if (id) rows = rows.filter((x) => x.id === id.replace(/^eq\./, ""));
    const authorId = url.searchParams.get("author_id");
    if (authorId?.startsWith("eq.")) rows = rows.filter(row => row.author_id === authorId.slice(3));
    if (followingFeed && table === "reviews" && authorId?.startsWith("in.(")) {
      const authors = authorId.slice(4, -1).split(",");
      rows = rows.filter(row => authors.includes(row.author_id)).sort((a,b) => b.created_at.localeCompare(a.created_at));
      const cursorTime = url.searchParams.get("or")?.match(/created_at\.lt\.([^,)]+)/)?.[1];
      if (cursorTime) rows = rows.filter(row => row.created_at < cursorTime);
      if (!state.followingPagination) rows = rows.slice(0, 6);
    }
    const username = url.searchParams.get("username");
    if (username)
      rows = rows.filter((row) => row.username === username.replace(/^eq\./, ""));
    const type = url.searchParams.get("type");
    if (type)
      rows = rows.filter((row) => row.type === type.replace(/^eq\./, ""));
    if (
      identityMode === "ambiguous" &&
      short?.startsWith("like.") &&
      rows.length
    ) {
      rows = [
        rows[0],
        {
          ...rows[0],
          id: rows[0].id.replace("-1234-", "-9999-"),
          short_id: rows[0].short_id.slice(0, 8) + "9999",
        },
      ];
    }
    if (trackViewerOrder && table === "get_viewer_entity_library_state" && viewer)
      rows = [{ entity_id: entity.id, library: viewer.id === authUser.id }];
    if (trackViewerOrder && table === "get_viewer_review_collection_state" && viewer)
      rows = [{ review_id: reviews[0].id, liked: viewer.id === authUser.id, bookmarked: viewer.id === secondUser.id }];
    if (table === "get_entity_review_summary")
      rows = [{ review_count: reviews.length, average_rating: 4 }];
    const limit = Number(url.searchParams.get("limit"));
    if (limit > 0) rows = rows.slice(0, limit);
    if (url.searchParams.get("select") === "id")
      rows = rows.map((x) => ({ id: x.id }));
    const single = String(req.headers.accept || "").includes(
      "application/vnd.pgrst.object",
    );
    const json = JSON.stringify(single ? (rows[0] ?? null) : rows);
    if (bodyDelayMs) {
      res.writeHead(200);
      res.write(json.slice(0, 1));
      await delay(bodyDelayMs);
      res.end(json.slice(1));
    } else res.end(json);
  });
  const collector = createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Vary", "Origin");
    }
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, sentry-trace, baggage, x-sentry-auth",
    );
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    if (req.method === "OPTIONS") {
      res.writeHead(204).end();
      return;
    }
    if (!req.url?.startsWith("/api/1/envelope/")) {
      res.writeHead(404).end();
      return;
    }
    let body;
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      body = Buffer.concat(chunks);
      if (req.headers["content-encoding"] === "gzip") body = gunzipSync(body);
    } catch {
      if (!res.destroyed) res.writeHead(400).end("{}");
      return;
    }
    const lines = body.toString().split("\n");
    for (let i = 1; i + 1 < lines.length; i += 2) {
      try {
        const header = JSON.parse(lines[i]);
        state.envelopeTypes[header.type] =
          (state.envelopeTypes[header.type] || 0) + 1;
        if (header.type === "transaction")
          state.transactions.push(JSON.parse(lines[i + 1]));
      } catch {
        /* Ignore non-JSON attachment items. */
      }
    }
    res.writeHead(200, { "Content-Type": "application/json" }).end("{}");
  });
  const listen = (server, port) =>
    new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", () => {
        server.removeListener("error", reject);
        resolve(server.address().port);
      });
    });
  try {
    await listen(origin, 54321);
    const collectorPort = await listen(collector, 0);
    return {
      state,
      profile,
      entity,
      album,
      artist,
      reviews,
      accessToken,
      secondAccessToken,
      dsn: "http://public@127.0.0.1:" + collectorPort + "/1",
      close: async () => {
        for (const server of [origin, collector]) server.closeAllConnections();
        await Promise.all(
          [origin, collector].map(
            (server) => new Promise((resolve) => server.close(resolve)),
          ),
        );
      },
    };
  } catch (error) {
    origin.closeAllConnections();
    origin.close();
    collector.close();
    throw error;
  }
}
