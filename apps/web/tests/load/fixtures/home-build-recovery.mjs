import assert from "node:assert/strict";

const homeQueryLimits = new Map([
  ["reviews", "7"],
  ["starter_tracks", "72"],
]);
const isHomeQuery = ({ table, limit }) => homeQueryLimits.get(table) === limit;
const homeReads = (fixture) => fixture.state.readQueries.filter(isHomeQuery);
const documentHtml = (html) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
const text = (html) => html.replace(/<!--.*?-->/gs, "").replace(/<[^>]+>/g, " ").replaceAll("&amp;", "&").replace(/\s+/g, " ").trim();
function assertLandingIdentity(html) {
  const document = documentHtml(html);
  const headings = [...document.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  assert.equal(headings.length, 1, "The public document has one semantic H1");
  assert.equal(text(headings[0][1]), "Music reviews, curation & discovery.");
  const title = document.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
  assert.ok(title);
  assert.equal(text(title), "Kocteau — Music Reviews, Curation & Discovery");
  assert.ok(document.includes('id="home-preview-review"'), "Public review preview renders server-side");
  assert.ok(document.includes("data-home-preview-shell"));
  assert.ok(document.includes("data-home-preview-review-stack"));
  assert.ok(document.includes("data-home-preview-feed-header"));
  assert.doesNotMatch(document, /Curated picks|Feed preview/);
  assert.doesNotMatch(document, /Writers to notice|Lee Robinson|Evil Rabbit|Reviewing lately|Mock review/i);
}

export function prepareHomeBuildFailure(fixture) {
  fixture.state.fail = true;
  fixture.state.headerDelayMs = 3100;
  fixture.state.failRequest = (url) => isHomeQuery({
    table: url.pathname.split("/").at(-1),
    limit: url.searchParams.get("limit"),
  });
  fixture.state.starterTracks = [{
    id: "50000000-1234-4000-8000-000000000001",
    provider: "deezer",
    provider_id: "4201",
    type: "track",
    title: "Home recovery starter",
    artist_name: "Fixture artist",
    cover_url: null,
    deezer_url: null,
    prompt: null,
    editorial_note: null,
    is_featured: true,
    sort_order: 0,
    created_at: "2026-10-25T00:00:00Z",
  }];
}

export function assertHomeBuildIsolation(fixture, manifest) {
  assert.equal(homeReads(fixture).length, 0,
    "The build must not require public /home data while its origin is unavailable");
  const route = Object.entries(manifest.dynamicRoutes).find(
    ([pathname]) => /^\/home\/\[\[\.\.\.[^/]+\]\]$/.test(pathname),
  );
  assert.ok(route, "Public /home must retain an on-demand static route");
  assert.equal(route[1].fallback, null,
    "The first /home generation must block for complete public HTML");
}

export async function verifyHomeRuntimeRecovery(fixture, appUrl) {
  const results = [];
  const request = async (pathname) => {
    const response = await fetch(appUrl + pathname, {
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    return { response, html: await response.text() };
  };
  const assertContent = ({ response, html }) => {
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control") ?? "", /\bs-maxage=300\b/,
      "The generated public page must keep its effective 300-second ISR policy");
    const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/)?.[1];
    assert.ok(canonical, "Public landing must emit a canonical link");
    assert.equal(new URL(canonical).origin, "https://kocteau.com");
    assert.equal(new URL(canonical).pathname, "/");
    assert.ok(html.includes('id="home-page-structured-data"'));
    assert.ok(html.includes('id="home-structured-data"'));
    const document = documentHtml(html);
    assertLandingIdentity(html);
    assert.ok(document.includes(fixture.reviews[0].title),
      "Public reviews must be in server HTML, not only a script payload");
    assert.ok(document.includes("Home recovery starter"),
      "A failed build or first fill must not pin an empty catalog example");
  };
  try {
    const before = homeReads(fixture).length;
    const failureStartedAt = performance.now();
    const failed = await request("/home");
    const attempts = homeReads(fixture).slice(before);
    assert.ok(attempts.some(({ table }) => table === "reviews"),
      "The first runtime generation must actually exercise the unavailable review origin");
    assert.notEqual(failed.response.headers.get("x-nextjs-cache"), "HIT",
      "A failed first generation must not become a reusable successful page");
    assert.ok(!documentHtml(failed.html).includes(fixture.reviews[0].title));
    results.push({
      journey: "home-first-generation-failure",
      http: failed.response.status,
      homeReads: attempts.length,
      contentWaitMs: Math.round(performance.now() - failureStartedAt),
      cachedHit: false,
    });

    fixture.state.fail = false;
    fixture.state.headerDelayMs = 80;
    const recoveryReadStart = homeReads(fixture).length;
    const recovered = await request("/home");
    assertContent(recovered);
    const recoveryQueries = homeReads(fixture).slice(recoveryReadStart);
    assert.equal(recoveryQueries.filter(({ table }) => table === "reviews").length, 1,
      "The mini review and recent review list reuse the same public read");
    assert.equal(recoveryQueries.filter(({ table }) => table === "starter_tracks").length, 1,
      "Preview and features reuse the existing starter read");
    assert.equal(recovered.response.headers.get("x-nextjs-cache"), "MISS");
    results.push({ journey: "home-runtime-recovery", cache: "MISS", isrSeconds: 300, serverContent: true });

    // The public root is a rewrite, not a redirect or a separate private render.
    const root = await request("/");
    assert.equal(root.response.status, 200);
    assert.equal(root.response.headers.get("location"), null);
    const rootCanonical = root.html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/)?.[1];
    assert.ok(rootCanonical, "Rewritten root must emit a canonical link");
    assert.equal(new URL(rootCanonical).origin, "https://kocteau.com");
    assert.equal(new URL(rootCanonical).pathname, "/");
    assert.ok(documentHtml(root.html).includes(fixture.reviews[0].title));
    assertLandingIdentity(root.html);
    results.push({ journey: "guest-root-canonical", status: 200, redirect: false, canonical: "/" });

    fixture.state.fail = true;
    fixture.state.headerDelayMs = 3100;
    const readsBeforeHit = fixture.state.reads;
    const cached = await request("/home");
    assertContent(cached);
    assert.equal(cached.response.headers.get("x-nextjs-cache"), "HIT");
    assert.equal(fixture.state.reads, readsBeforeHit,
      "A repeated public page must reuse the good ISR page during an origin outage");
    results.push({ journey: "home-cached-during-outage", cache: "HIT", originReads: 0 });

    for (const pathname of ["/home/unexpected", "/home/unexpected/nested"]) {
      const readsBeforeMissing = fixture.state.reads;
      const missing = await request(pathname);
      assert.equal(missing.response.status, 404);
      assert.match(missing.html, /<meta\b[^>]*name="robots"[^>]*content="noindex/);
      assert.equal(fixture.state.reads, readsBeforeMissing,
        "Rejected /home suffixes must not start public data reads");
      results.push({ journey: "home-extra-path", pathname, status: 404, originReads: 0 });
    }
    return results;
  } finally {
    fixture.state.fail = false;
    fixture.state.failRequest = null;
    fixture.state.headerDelayMs = 80;
    fixture.state.starterTracks = [];
  }
}
