import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { startJourneyFixture } from "./fixtures/journey-tracing-upstreams.mjs";

// The fixture and real built Worker communicate only with loopback. Never
// import credentials, contact the hosted project, or write to real accounts.
const webRoot = resolve(import.meta.dirname, "../..");
const root = resolve(webRoot, "../..");
const require = createRequire(webRoot + "/package.json");
const { createServerClient } = require("@supabase/ssr");
const { webkit } = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE || "playwright");
const fixture = await startJourneyFixture({ recommendedFeed: true, secondViewer: true, followingFeed: true });
const base = "http://localhost:3000";
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(?:CI|PNPM_HOME|PATH|HOME|LD_LIBRARY_PATH|PLAYWRIGHT_BROWSERS_PATH|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS|HTTP_PROXY|HTTPS_PROXY|ALL_PROXY|NO_PROXY)$/.test(key))),
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "isolated-fixture-key",
  SUPABASE_SECRET_KEY: "isolated-fixture-service-only",
  NEXT_PUBLIC_SITE_URL: base,
  NEXT_PUBLIC_KOCTEAU_ANALYTICS_ENABLED: "0",
  NEXT_PUBLIC_SENTRY_DSN: "",
  NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: "0",
  NEXT_TELEMETRY_DISABLED: "1",
};
const calls = () => fixture.state.readQueries.filter(({table}) => table === "get_recommended_feed_bundle").length;
const transient = { status: 503, code: "57014" };
const denied = { status: 403, code: "42501" };
const disguisedDenial = { status: 503, code: "42501" };
const unknown = { status: 503, code: "UNKNOWN" };

let child, browser, output = "";
try {
  child = spawn(process.execPath, [resolve(webRoot, "tests/load/fixtures/catalog-integration-vinext.mjs")], {
    env, cwd: root, detached: true, stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => {
    output = (output + chunk).slice(-40_000);
  });
  const deadline = Date.now() + 300_000;
  while (!output.includes("PASS local Vinext production Worker bundle")) {
    if (child.exitCode !== null || Date.now() >= deadline) throw new Error(output);
    await delay(200);
  }
  browser = await webkit.launch();
  async function fixtureCookies(token) {
    let cookies = [];
    const auth = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      cookies: { getAll: () => cookies, setAll: (next) => { cookies = next; } },
    });
    const { error } = await auth.auth.setSession({ access_token: token, refresh_token: "isolated-refresh-token" });
    assert.equal(error, null);
    return cookies.map(({ name, value }) => ({ name, value, url: base, sameSite: "Lax" }));
  }
  async function session(token) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (["127.0.0.1", "localhost"].includes(url.hostname) || url.protocol === "about:")
        return route.continue();
      // No telemetry or asset requests may leave the isolated browser.
      return route.fulfill({ status: 204 });
    });
    await context.addCookies(await fixtureCookies(token));
    return context;
  }
  const review = (page) => page.getByText("Fixture review 1", { exact: true }).first();
  const unavailable = (page) => page.getByRole("alert").filter({ hasText: "Reviews unavailable" });
  async function returnFromOtherView(page) {
    await page.getByRole("button", { name: "For You", exact: true }).click();
    await page.getByRole("menuitem", { name: "Trending", exact: true }).click();
    await page.waitForURL(url => url.searchParams.get("view") === "top-rated");
    await page.getByRole("button", { name: "Trending", exact: true }).click();
    await page.getByRole("menuitem", { name: "For You", exact: true }).click();
    await page.waitForURL(url => url.pathname === "/" && !url.searchParams.has("view"));
  }
  async function run(label, failures, expected, healthy, { revisit = false, token = fixture.accessToken } = {}) {
    fixture.state.recommendedFeedFailures = [...failures];
    const before = calls();
    const context = await session(token);
    const page = await context.newPage();
    const responses = [];
    page.on("response", (response) => {
      if (new URL(response.url()).pathname === "/api/feed") responses.push(response);
    });
    try {
      const document = await page.goto(base + "/", { waitUntil: "domcontentloaded" });
      assert.equal(document.status(), 200);
      await (healthy ? review(page) : unavailable(page)).waitFor({ timeout: 20_000 });
      // Longer than normal client retry delay. Focus, persisted pageshow and a
      // view round-trip must not recreate the one-shot recovery.
      await page.evaluate(() => {
        window.dispatchEvent(new Event("focus"));
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      });
      if (revisit) {
        await returnFromOtherView(page);
        await (healthy ? review(page) : unavailable(page)).waitFor({ timeout: 10_000 });
      }
      await delay(5_500);
      assert.equal(calls() - before, expected, label + " upstream read budget");
      const initialFeedResponses = responses.filter(r => !new URL(r.url()).searchParams.has("view"));
      assert.equal(initialFeedResponses.length, expected - 1, label + " browser recovery budget");
      for (const response of initialFeedResponses) {
        assert.equal((await response.allHeaders())["cache-control"], "private, no-store");
      }
      if (!healthy) {
        fixture.state.recommendedFeedFailures = [];
        await page.getByRole("button", { name: "Try again", exact: true }).click();
        await review(page).waitFor({ timeout: 15_000 });
        assert.equal(calls() - before, expected + 1, label + " manual recovery budget");
      }
      console.log("PASS " + label + ": " + expected + " initial recommendation reads; manual retry only after failure");
    } finally {
      await context.close();
    }
  }
  // Root audience selection must not convert an unverified session into a
  // public Home response. Use the real pinned SDK and its loopback Auth endpoint.
  const authContext = await session(fixture.accessToken);
  try {
    const authPage = await authContext.newPage();
    const cookiesBefore = await authContext.cookies();
    const readsBefore = calls();
    const authBefore = fixture.state.authReads;
    fixture.state.authFailure = {status:503, code:"unexpected_failure"};
    const rejected = await authPage.goto(base + "/", { waitUntil:"domcontentloaded" });
    assert.equal(rejected.status(),503);
    assert.equal((await rejected.allHeaders())["cache-control"],"private, no-store");
    assert.equal((await rejected.allHeaders())["retry-after"],"5");
    assert.match((await rejected.allHeaders())["x-robots-tag"], /noindex/);
    assert.equal((await rejected.allHeaders())["set-cookie"], undefined);
    await authPage.getByRole("link",{name:"Try again",exact:true}).waitFor();
    assert.equal(calls(),readsBefore,"no personalized data before token verification");
    assert.equal(fixture.state.authReads-authBefore,1,"one Auth attempt");
    assert.deepEqual(await authContext.cookies(),cookiesBefore);
    const apiFailure = await authContext.request.get(base+"/api/feed");
    assert.equal(apiFailure.status(),503,"a private Feed read cannot silently become Latest");
    assert.equal(apiFailure.headers()["cache-control"],"private, no-store");
    assert.equal((await apiFailure.json()).recoverable,false);
    assert.equal(calls(),readsBefore,"no private Feed RPC on Auth outage");
    fixture.state.authFailure = null;
    await authPage.getByRole("link",{name:"Try again",exact:true}).click();
    await review(authPage).waitFor({timeout:20_000});
    assert.equal(calls()-readsBefore,1,"successful recovery reads one feed page");
    console.log("PASS Auth outage: private 503, session retained, recovery through existing root");
  } finally {
    fixture.state.authFailure = null;
    await authContext.close();
  }

  // A successful refresh can precede a failed JWT verification request. Keep
  // the SDK's rotated cookie batch rather than leaving an obsolete refresh token.
  const rotationContext = await session(fixture.accessToken);
  try {
    const cookie = (await rotationContext.cookies()).find(({name}) => name.endsWith("-auth-token"));
    assert.ok(cookie?.value.startsWith("base64-"));
    const stale = JSON.parse(Buffer.from(cookie.value.slice(7),"base64url").toString());
    stale.expires_at = Math.floor(Date.now()/1000)-60;
    await rotationContext.addCookies([{name:cookie.name, value:"base64-"+Buffer.from(JSON.stringify(stale)).toString("base64url"), url:base, sameSite:"Lax"}]);
    fixture.state.authRefreshResponse = {
      access_token:fixture.accessToken, token_type:"bearer", expires_in:3600,
      refresh_token:"rotated-isolated-token", user:stale.user,
    };
    fixture.state.authFailure = {status:503, code:"unexpected_failure"};
    const denied = await rotationContext.request.get(base+"/");
    assert.equal(denied.status(),503);
    assert.equal(denied.headers()["cache-control"],"private, no-store");
    const rotated = (await rotationContext.cookies()).find(({name}) => name===cookie.name);
    assert.ok(rotated?.value.startsWith("base64-"));
    const state = JSON.parse(Buffer.from(rotated.value.slice(7),"base64url").toString());
    assert.equal(state.refresh_token,"rotated-isolated-token");
    fixture.state.authFailure = null;
    const rotationPage = await rotationContext.newPage();
    await rotationPage.goto(base+"/", {waitUntil:"domcontentloaded"});
    await review(rotationPage).waitFor({timeout:20_000});
    console.log("PASS Auth refresh then outage: rotated token retained; private Feed recovers");
  } finally {
    fixture.state.authFailure = null;
    fixture.state.authRefreshResponse = null;
    await rotationContext.close();
  }

  // A refresh request that cannot return headers must not leave the root
  // document waiting for the SDK's retry window. Two separate cookie jars
  // exercise late response/rotation and healthy concurrent verification.
  async function expiredSession(token, refreshToken) {
    const context = await session(token);
    const cookie = (await context.cookies()).find(({name}) => name.endsWith("-auth-token"));
    assert.ok(cookie?.value.startsWith("base64-"));
    const data = JSON.parse(Buffer.from(cookie.value.slice(7), "base64url").toString());
    data.expires_at = Math.floor(Date.now() / 1000) - 60;
    data.refresh_token = refreshToken;
    await context.addCookies([{ name: cookie.name, value: "base64-" + Buffer.from(JSON.stringify(data)).toString("base64url"), url: base, sameSite: "Lax" }]);
    return { context, cookieName: cookie.name, data };
  }
  // Browser metadata is public, even with an expired or temporarily
  // unverifiable session. Reuse this built Worker; no new browser job.
  const manifestGuest = await browser.newContext();
  const manifestHealthy = await session(fixture.accessToken);
  const manifestExpired = await expiredSession(fixture.accessToken, "manifest-expired");
  try {
    let manifestRefreshes = 0;
    fixture.state.authFailure = { status: 503, code: "unexpected_failure" };
    fixture.state.authRefreshHandler = async (_body, res) => {
      manifestRefreshes++;
      res.writeHead(503, { "Retry-After": "0" }).end(JSON.stringify({ code: "unexpected_failure", message: "Fixture Auth unavailable" }));
    };
    const readsBefore = fixture.state.reads;
    const authBefore = fixture.state.authReads;
    for (const context of [manifestGuest, manifestHealthy, manifestExpired.context]) {
      const before = await context.cookies();
      for (const method of ["GET", "HEAD"]) {
        const response = await context.request.fetch(base + "/manifest.webmanifest", { method, timeout: 7_000 });
        assert.equal(response.status(), 200);
        assert.equal(response.headers()["set-cookie"], undefined);
        if (method === "GET") {
          const manifest = await response.json();
          assert.equal(manifest.name, "Kocteau");
          assert.equal(manifest.start_url, "/");
        } else assert.equal((await response.body()).length, 0);
        assert.deepEqual(await context.cookies(), before);
      }
    }
    assert.equal(manifestRefreshes, 0, "no Auth refresh for static metadata");
    assert.equal(fixture.state.authReads, authBefore, "no Auth identity read for metadata");
    assert.equal(fixture.state.reads, readsBefore, "no Data API read for metadata");
    console.log("PASS static manifest: guest, healthy and expired session GET/HEAD; no Auth/Data API, no cookie mutation");
  } finally {
    fixture.state.authFailure = null;
    fixture.state.authRefreshHandler = null;
    await Promise.all([manifestGuest.close(), manifestHealthy.close(), manifestExpired.context.close()]);
  }
  const late = await expiredSession(fixture.accessToken, "expired-a");
  const healthy = await expiredSession(fixture.secondAccessToken, "expired-b");
  const refreshes = [];
  let mode = "late";
  let releaseLate;
  const pendingLate = new Promise(resolve => { releaseLate = resolve; });
  try {
    fixture.state.authRefreshHandler = async ({refresh_token}, res) => {
      refreshes.push(refresh_token);
      const second = refresh_token === "expired-b";
      const source = second ? healthy : late;
      if (!second && mode === "late") await pendingLate;
      if (res.destroyed) return;
      res.end(JSON.stringify({
        access_token: second ? fixture.secondAccessToken : fixture.accessToken,
        token_type: "bearer", expires_in: 3600,
        refresh_token: second ? "rotated-b" : "rotated-a", user: source.data.user,
      }));
    };
    const latePage = await late.context.newPage();
    const healthyPage = await healthy.context.newPage();
    const before = await late.context.cookies();
    const start = performance.now();
    const failing = latePage.goto(base + "/", { waitUntil: "domcontentloaded", timeout: 10_000 });
    const successful = healthyPage.goto(base + "/", { waitUntil: "domcontentloaded" });
    const rejected = await failing;
    assert.equal(rejected.status(), 503);
    assert.equal((await rejected.allHeaders())["cache-control"], "private, no-store");
    await latePage.getByRole("heading", { name: "Kocteau is temporarily unavailable" }).waitFor();
    const elapsed = performance.now() - start;
    assert.ok(elapsed < 6_500, "Root must show its response within deadline plus test scheduling: " + elapsed);
    assert.deepEqual(await late.context.cookies(), before);
    assert.equal((await successful).status(), 200);
    await review(healthyPage).waitFor({timeout:20_000});
    const secondCookie = (await healthy.context.cookies()).find(({name}) => name === healthy.cookieName);
    assert.ok(secondCookie?.value.startsWith("base64-"));
    assert.equal(JSON.parse(Buffer.from(secondCookie.value.slice(7), "base64url").toString()).refresh_token, "rotated-b");
    assert.deepEqual(refreshes.slice().sort(), ["expired-a", "expired-b"]);
    // The simulated upstream may already have committed the rotation. A late
    // response must not mutate the unavailable document's cookie snapshot.
    releaseLate();
    await delay(1500);
    assert.deepEqual(await late.context.cookies(), before);
    assert.deepEqual(refreshes.slice().sort(), ["expired-a", "expired-b"]);
    mode = "healthy";
    const recovered = latePage.waitForNavigation({waitUntil:"domcontentloaded"});
    await latePage.getByRole("link",{name:"Try again",exact:true}).click();
    assert.equal((await recovered).status(),200);
    await review(latePage).waitFor({timeout:20_000});
    const rotated = (await late.context.cookies()).find(({name}) => name === late.cookieName);
    assert.ok(rotated?.value.startsWith("base64-"));
    assert.equal(JSON.parse(Buffer.from(rotated.value.slice(7), "base64url").toString()).refresh_token, "rotated-a");
    assert.equal(refreshes.filter(token => token === "expired-a").length, 2, "one failed read and one explicit recovery");
    console.log("PASS Auth deadline: visible 503 " + Math.round(elapsed) + "ms; no late mutation, independent healthy rotation, manual recovery");
  } finally {
    releaseLate();
    fixture.state.authRefreshHandler = null;
    await late.context.close();
    await healthy.context.close();
  }

  await run("healthy initial feed", [], 1, true, { revisit: true });
  await run("transient then healthy", [transient], 2, true, { revisit: true });
  await run("persistent transient", [transient, transient], 2, false, { revisit: true });
  await run("transient then denied", [transient, denied], 2, false);
  await run("denied initial feed", [denied], 1, false, { revisit: true });
  await run("masked denial with 503", [disguisedDenial], 1, false);
  await run("missing ranking function", [{
    status: 404, code: "PGRST202", message: "Missing public.get_recommended_feed_bundle",
  }], 1, false);
  await run("unclassified 503", [unknown], 1, false, { token: fixture.secondAccessToken });

  // A failed next-page request leaves hasNextPage true. Re-observing the
  // sentinel after every failure otherwise starts a fresh retry cycle.
  fixture.state.recommendedFeedPagination = true;
  async function runPagination(label, failure, expectedAttempts) {
    fixture.state.recommendedFeedFailures = [];
    const context = await session(fixture.accessToken);
    const page = await context.newPage();
    const responses = [];
    page.on("response", (response) => {
      const url = new URL(response.url());
      if (url.pathname === "/api/feed" && url.searchParams.has("cursor")) responses.push(response);
    });
    try {
      const before = calls();
      await page.goto(base + "/", { waitUntil: "domcontentloaded" });
      await review(page).waitFor();
      assert.equal(calls() - before, 1, label + " initial read");
      fixture.state.recommendedFeedFailures = Array(10).fill(failure);
      await page.getByText("Fixture review 8", { exact: true }).first().scrollIntoViewIfNeeded();
      const retry = page.getByRole("button", { name: "Try again", exact: true });
      await retry.waitFor({ timeout: 20_000 });
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await review(page).scrollIntoViewIfNeeded();
      await page.getByText("Fixture review 8", { exact: true }).first().scrollIntoViewIfNeeded();
      await delay(5_500);
      assert.equal(calls() - before, 1 + expectedAttempts, label + " bounded page attempts");
      assert.equal(responses.length, expectedAttempts, label + " browser page requests");
      for (const response of responses) {
        assert.equal(response.status(), 503);
        assert.equal((await response.allHeaders())["cache-control"], "private, no-store");
      }
      assert.ok(await review(page).isVisible(), label + " previous cards retained");
      fixture.state.recommendedFeedFailures = [];
      await retry.click();
      await page.getByText("Fixture review 14", { exact: true }).first().waitFor();
      assert.ok(await review(page).isVisible());
      assert.equal(calls() - before, 2 + expectedAttempts, label + " manual next page only");
      assert.equal(responses.length, 1 + expectedAttempts);
      console.log("PASS " + label + ": " + expectedAttempts + " failed next-page attempts; manual retry appends cards");
    } finally {
      await context.close();
    }
  }
  await runPagination("denied pagination", denied, 1);
  await runPagination("persistent transient pagination", transient, 2);

  // Following uses the same isolated Worker and browser, with relationship reads tracked separately.
  {
    const calls = () => fixture.state.followingReads.length;
    const url = base + "/?view=following";
    const card = (page, index = 14) => page.getByText("Fixture review " + index, { exact: true }).first();
    const unavailable = (page) => page.getByRole("alert").filter({ hasText: "Reviews unavailable" });
    const failedRefresh = (page) => page.getByRole("alert").filter({ hasText: "Reviews could not be refreshed" });
    const retry = (page) => page.getByRole("button", { name: "Try again", exact: true });
    function followResponses(page) {
      const events = [];
      page.on("response", (response) => {
        const requestUrl = new URL(response.url());
        if (requestUrl.pathname === "/api/feed" && requestUrl.searchParams.get("view") === "following") {
          events.push({ response, cursor: requestUrl.searchParams.has("cursor") });
        }
      });
      return events;
    }

    async function assertFailure(response, recoverable) {
      assert.equal(response.status(), 503);
      assert.equal((await response.allHeaders())["cache-control"], "private, no-store");
      const payload = await response.json();
      assert.equal(payload.recoverable, recoverable);
      assert.equal(payload.feed, undefined);
      assert.equal(payload.nextCursor, undefined);
    }
    async function initial(label, failure) {
      fixture.state.followingPagination = false;
      fixture.state.followingFailures = Array(8).fill(failure);
      const context = await session(fixture.accessToken);
      const page = await context.newPage();
      const responses = followResponses(page);
      try {
        const before = calls();
        const document = await page.goto(url, { waitUntil: "domcontentloaded" });
        assert.equal(document.status(), 200);
        await unavailable(page).waitFor();
        await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
        await delay(5500);
        assert.equal(calls() - before, 1, label + " initial SDK attempt");
        assert.equal(responses.length, 0, label + " no automatic SSR recovery");
        assert.equal(await card(page).count(), 0);
        fixture.state.followingFailures = [];
        await retry(page).click();
        await card(page).waitFor();
        assert.equal(calls() - before, 2, label + " manual first-page recovery");
        assert.equal(responses.length, 1);
        assert.equal(responses[0].response.status(), 200);
        console.log("PASS Following " + label + ": 1 SSR attempt; 1 manual retry");
      } finally { await context.close(); }
    }
    await initial("denied initial", denied);
    await initial("masked denial initial", disguisedDenial);
    await initial("transient initial", transient);

    async function pagination(label, failure, expectedAttempts, recoverable) {
      fixture.state.followingFailures = [];
      fixture.state.followingPagination = true;
      const context = await session(fixture.accessToken);
      const page = await context.newPage();
      const responses = followResponses(page);
      try {
        const before = calls();
        await page.goto(url, { waitUntil: "domcontentloaded" });
        await card(page).waitFor();
        assert.equal(calls() - before, 1);
        fixture.state.followingFailures = Array(8).fill(failure);
        await card(page,7).scrollIntoViewIfNeeded();
        await retry(page).waitFor({ timeout: 20000 });
        await card(page).scrollIntoViewIfNeeded();
        await card(page,7).scrollIntoViewIfNeeded();
        await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
        await delay(5500);
        assert.equal(calls() - before, 1 + expectedAttempts);
        assert.equal(responses.length, expectedAttempts);
        for (const entry of responses) {
          assert.ok(entry.cursor, "Only next-page requests should fail");
          await assertFailure(entry.response, recoverable);
        }
        assert.equal(await card(page).count(), 1);
        fixture.state.followingFailures = [];
        await retry(page).click();
        await card(page,1).waitFor();
        assert.equal(await card(page).count(), 1);
        assert.equal(calls() - before, 2 + expectedAttempts);
        assert.equal(responses.length, 1 + expectedAttempts);
        assert.equal(responses.at(-1).cursor, true);
        assert.equal(responses.at(-1).response.status(), 200);
        console.log("PASS Following " + label + ": " + expectedAttempts + " failed page attempts; existing cards retained; single manual append");
      } finally { await context.close(); }
    }
    await pagination("masked denial pagination", disguisedDenial, 1, false);
    await pagination("transient pagination", transient, 2, true);

    fixture.state.followingFailures = [];
    fixture.state.followingPagination = true;
    const context = await session(fixture.accessToken);
    try {
      const page = await context.newPage();
      const responses = followResponses(page);
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await card(page).waitFor();
      await page.getByRole("button", { name: "Following", exact: true }).click();
      await page.getByRole("menuitem", { name: "For You", exact: true }).click();
      await page.waitForURL(base + "/");
      await card(page,1).waitFor();
      const before = calls();
      fixture.state.followingFailures = Array(8).fill(disguisedDenial);
      // Advance only the stale-time clock; use actual Feed tab controls to
      // remount the stale query, not a private test hook.
      await page.evaluate(() => {
        const now = Date.now.bind(Date);
        Date.now = () => now() + 121000;
      });
      await page.getByRole("button", { name: "For You", exact: true }).click();
      await page.getByRole("menuitem", { name: "Following", exact: true }).click();
      await page.waitForURL(url);
      await failedRefresh(page).waitFor({ timeout: 20000 });
      assert.equal(await card(page).count(), 1);
      await card(page,7).scrollIntoViewIfNeeded();
      await delay(5500);
      assert.equal(calls() - before, 1);
      assert.equal(responses.length, 1);
      assert.equal(responses[0].cursor, false);
      await assertFailure(responses[0].response, false);
      fixture.state.followingFailures = [];
      const [recovered] = await Promise.all([
        page.waitForResponse(response => {
          const requestUrl = new URL(response.url());
          return requestUrl.pathname === "/api/feed" &&
            requestUrl.searchParams.get("view") === "following" &&
            !requestUrl.searchParams.has("cursor");
        }),
        retry(page).click(),
      ]);
      assert.equal(recovered.status(), 200);
      await failedRefresh(page).waitFor({ state: "hidden" });
      assert.equal(await card(page).count(), 1);
      assert.equal(responses.filter(entry => !entry.cursor).length, 2);
      console.log("PASS Following masked-denial stale refresh: no pagination after failure; valid cards; manual initial-page retry");

      // A frozen document may miss an account change. Use real browser SDK
      // cookie storage and the existing persisted pageshow recovery.
      await context.clearCookies();
      await context.addCookies(await fixtureCookies(fixture.secondAccessToken));
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
      await page.locator('[data-feed-view="following"]').getByText("No reviews yet", { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 20000 });
      assert.equal(await card(page).count(), 0, "account B must not inherit account A's cards");
      assert.ok(fixture.state.followingReads.some(read => read.viewerId !== fixture.profile.id && read.follower === "eq." + read.viewerId));
      const beforeGuest = calls();
      const guest = await browser.newContext();
      try {
        const response = await guest.request.get(base + "/api/feed?view=following");
        assert.equal(response.status(),200);
        const guestBody = await response.json();
        assert.equal(guestBody.requiresAuth,true);
        assert.deepEqual(guestBody.feed,[]);
        assert.equal(calls(),beforeGuest);
      } finally { await guest.close(); }
      console.log("PASS Following account switch + guest: no A cards in B; zero guest relationship reads");
    } finally { await context.close(); }
  }
} catch (error) {
  console.error(output.slice(-8_000));
  throw error;
} finally {
  await browser?.close();
  if (child && child.exitCode === null) {
    const done = once(child, "exit");
    try { process.kill(-child.pid, "SIGTERM"); } catch {}
    await Promise.race([done, delay(5_000)]);
    if (child.exitCode === null) try { process.kill(-child.pid, "SIGKILL"); } catch {}
  }
  await fixture.close();
}
