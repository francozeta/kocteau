import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { startJourneyFixture } from "./fixtures/journey-tracing-upstreams.mjs";

const [revision = "reviews", root = resolve(import.meta.dirname, "../../../..")] = process.argv.slice(2);
assert.ok(["reviews", "baseline", "rejected", "corrected", "candidate", "serve"].includes(revision));
const serve = revision === "serve";
const webRoot = resolve(root, "apps/web");
const require = createRequire(resolve(webRoot, "package.json"));
const port = Number(process.env.TRACK_PREVIEW_PORT ?? (serve ? "3000" : "3200"));
const origin = "http://127.0.0.1:" + port;
const trackPath = "/tracks/fixture-track-fixture-artist-100000001234";
const mapPath = "/api" + trackPath + "/music-map";
const reviewPath = "/reviews/fixture-track-fixture-artist-000000011234";
const verifyAccounts = process.env.TRACK_ACCOUNTS === "1";
let outage = false;
const track = (id, artist = 44) => ({
  id, title: "Fixture track " + id, rank: 100_000,
  artist: { id: artist, name: "Artist " + artist, nb_fan: 1_000 },
});
const fixture = await startJourneyFixture({
  reviewCount: 2,
  secondViewer: verifyAccounts,
  providerResponse(path) {
    if (outage && ["/artist/50/top", "/album/100/tracks"].includes(path)) {
      return { status: 403, body: { error: "fixture failure" } };
    }
    let body;
    if (path === "/track/42") body = track(42);
    else if (path.endsWith("/related")) body = {
      data: Array.from({ length: 8 }, (_, index) => ({ id: 50 + index, name: "Artist " + (50 + index), nb_fan: 1000 })),
    };
    else if (path.endsWith("/albums")) body = {
      data: Array.from({ length: 5 }, (_, index) => ({ id: 100 + index, title: "Album " + index, record_type: "album" })),
    };
    else {
      const id = Number(path.split("/")[2]);
      const isAlbum = path.endsWith("/tracks");
      body = { data: [track(id * 10 + 1, isAlbum ? 44 : id), track(id * 10 + 2, isAlbum ? 44 : id)] };
    }
    return { body, delayMs: 35 };
  },
});
const app = spawn(process.execPath, [
  require.resolve("next/dist/bin/next"), "start", "-p", String(port), "-H", serve ? "0.0.0.0" : "127.0.0.1",
], {
  cwd: webRoot, stdio: ["ignore", "inherit", "inherit"],
  env: {
    ...process.env,
    NEXT_PUBLIC_SITE_URL: "https://kocteau.com",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "isolated-fixture-key",
    NODE_OPTIONS: "--import=" + resolve(webRoot, "tests/load/fixtures/isolate-upstreams.mjs"),
  },
});
const stop = async () => {
  app.kill();
  await fixture.close();
};
process.once("SIGTERM", () => void stop());
process.once("SIGINT", () => void stop());

const readCpu = async () => {
  const stat = await readFile("/proc/" + app.pid + "/stat", "utf8");
  const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  return Number(fields[11]) + Number(fields[12]);
};
const snapshot = async () => ({
  cpuTicks: await readCpu(),
  provider: fixture.state.providerRequests.length,
  publicSql: fixture.state.reads - fixture.state.viewerReads,
  privateSql: fixture.state.viewerReads,
  auth: fixture.state.authReads,
});
const delta = (start, end) => Object.fromEntries(Object.keys(start).map(key => [key, end[key] - start[key]]));

let browser;
try {
  for (let tries = 0; ; tries++) {
    if (app.exitCode !== null || tries >= 100) throw new Error("Production Next server failed to start");
    if (await fetch(origin + "/logo.svg").then(response => response.ok, () => false)) break;
    await delay(100);
  }
  if (serve) {
    console.log("Fixture preview ready at " + trackPath);
    await new Promise(resolve => app.once("exit", resolve));
  } else {
    const { createServerClient } = require("@supabase/ssr");
    async function viewerCookies(access_token) {
      let cookies = [];
      const auth = createServerClient("http://127.0.0.1:54321", "isolated-fixture-key", {
        cookies: { getAll: () => cookies, setAll: values => { cookies = values; } },
      });
      assert.equal((await auth.auth.setSession({ access_token, refresh_token: "fixture-refresh" })).error, null);
      return cookies.map(({ name, value }) => ({ name, value, url: origin }));
    }
    const cookies = await viewerCookies(fixture.accessToken);
    const { chromium } = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE ?? "playwright");
    browser = await chromium.launch({ executablePath: process.env.TRACK_CHROMIUM_PATH || undefined });
    const verifyRecovery = process.env.TRACK_PARTIAL === "1";
    outage = verifyRecovery;
    const cohorts = verifyRecovery ? [[false, 390]]
      : verifyAccounts ? [[true, 1280]]
      : [[false, 390], [false, 1280], [true, 390], [true, 1280]];
    for (const [authenticated, width] of cohorts) {
      const context = await browser.newContext({ viewport: { width, height: 700 } });
      await context.route("**/*", route => {
        const url = new URL(route.request().url());
        const logout = verifyAccounts && url.origin === "http://127.0.0.1:54321" && url.pathname === "/auth/v1/logout";
        return url.origin === origin || logout ? route.continue() : route.abort();
      });
      if (authenticated) await context.addCookies(cookies);
      const page = await context.newPage();
      const trackNavigation = [];
      page.on("request", request => {
        const path = new URL(request.url()).pathname;
        if (path === trackPath) trackNavigation.push(path);
      });
      const firstQuery = fixture.state.readQueries.length;
      const start = await snapshot();
      const t0 = performance.now();
      const response = await page.goto(origin + trackPath, { waitUntil: "commit" });
      assert.equal(response?.status(), 200);
      await page.getByRole("heading", { level: 1, name: "Fixture track" }).waitFor();
      const heroMs = Math.round(performance.now() - t0);
      await page.waitForLoadState("networkidle");
      const initial = delta(start, await snapshot());
      const initialQueries = fixture.state.readQueries.slice(firstQuery);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), "https://kocteau.com" + trackPath);
      const json = JSON.parse(await page.locator("#track-structured-data").textContent());
      assert.match(JSON.stringify(json), /MusicRecording/);
      assert.match(JSON.stringify(json), /"reviewCount":2/);
      assert.equal(await page.locator('meta[name="robots"][content*="noindex"]').count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
      if (authenticated) {
        await page.getByRole("button", { name: "Edit review", exact: true }).first().waitFor();
      } else {
        assert.equal(await page.getByRole("button", { name: "Edit review", exact: true }).count(), 0);
      }
      const scripts = await page.evaluate(() => performance.getEntriesByType("resource")
        .filter(resource => new URL(resource.name).pathname.endsWith(".js"))
        .reduce((size, resource) => size + resource.encodedBodySize, 0));
      async function switchAccounts() {
        await page.getByRole("button", { name: /Fixture listener.*fixture-listener/i }).click();
        await page.getByRole("menuitem", { name: "Log out" }).click();
        await Promise.all([
          page.waitForURL("**/login"),
          page.getByRole("alertdialog").getByRole("button", { name: "Log out" }).click(),
        ]);
        assert.ok(!(await context.cookies()).some(cookie => cookie.name.startsWith("sb-")));
        await page.goto(origin + trackPath);
        assert.equal(await page.getByRole("button", { name: "Edit review", exact: true }).count(), 0);
        await context.addCookies(await viewerCookies(fixture.secondAccessToken));
        await page.reload();
        await page.getByRole("button", { name: /Second listener.*second-listener/i }).waitFor();
        assert.equal(await page.getByRole("button", { name: "Edit review", exact: true }).count(), 0);
      }
      async function checkMobileBack() {
        // An ordinary Link into the track must keep Back and the canonical URL working on mobile.
        if (width === 390 && !verifyRecovery) {
          await page.goto(origin + reviewPath);
          await page.locator('a[href="' + trackPath + '"]:visible').first().click();
          await page.waitForURL("**" + trackPath);
          await page.waitForLoadState("networkidle");
          await page.goBack();
          await page.waitForURL("**" + reviewPath);
        }
      }
      if (revision === "reviews") {
        assert.equal(initial.provider, 0);
        assert.ok(initial.publicSql <= 4, JSON.stringify(initialQueries));
        assert.doesNotMatch(JSON.stringify(initialQueries), /entity_preference_tags/);
        assert.equal(await page.locator("#music-map, #track-routes-title").count(), 0);
        assert.equal(await page.locator('#reviews article[id^="review-"]').count(), 2);
        assert.equal(await page.getByRole("region", { name: "Track reviews" }).count(), 1);
        assert.equal(await page.locator("#track-reviews-title").count(), 0);
        assert.equal(await page.locator("#reviews").getByText(/4\.0 \/ 5/).count(), 0);
        await checkMobileBack();
        if (width === 390 && !authenticated) {
          await page.goto(origin + "/reviews", { waitUntil: "networkidle" });
          const cards = page.locator('article[id^="review-"]');
          const link = cards.last().locator('a[href="' + trackPath + '"]:visible').first();
          await link.scrollIntoViewIfNeeded();
          const top = await link.evaluate(el => el.getBoundingClientRect().top);
          await link.click();
          await page.waitForURL("**" + trackPath);
          await page.locator("#reviews").waitFor();
          await page.goBack();
          await page.waitForURL(origin + "/reviews");
          await page.waitForLoadState("networkidle");
          const restored = await link.evaluate(el => el.getBoundingClientRect().top);
          assert.ok(Math.abs(restored - top) <= 24, JSON.stringify({ top, restored }));
        }
        if (verifyAccounts) await switchAccounts();
        console.log(JSON.stringify({ revision, authenticated, width, initial, initialQueries, heroMs, scripts }));
        await context.close();
        continue;
      }
      const firstExpansionQuery = fixture.state.readQueries.length;
      const expandStart = await snapshot();
      const t1 = performance.now();
      if (revision === "candidate") {
        assert.equal(initial.provider, 0);
        await page.getByRole("button", { name: "Explore more tracks" }).click();
      } else if (revision === "corrected") {
        assert.equal(initial.provider, 0);
        await page.getByRole("link", { name: "Explore more tracks" }).click();
      } else if (revision === "rejected") {
        await page.getByRole("button", { name: "Go deeper" }).click();
      }
      await page.getByRole("heading", { name: "Go deeper", exact: true }).waitFor();
      const mapMs = Math.round(performance.now() - (revision === "baseline" ? t0 : t1));
      await page.waitForLoadState("networkidle");
      const groups = await page.locator('section[aria-labelledby="track-routes-title"] h3').allTextContents();
      const tracks = await page.locator('section[aria-labelledby="track-routes-title"] a').evaluateAll(links =>
        links.map(link => [link.pathname, link.firstElementChild?.nextElementSibling?.children[1]?.textContent]));
      assert.equal(new Set(tracks.map(([href]) => href)).size, tracks.length);
      assert.ok(groups.includes("Go stranger") && groups.includes("Go deeper"));
      if (revision === "corrected") assert.ok(await page.locator('meta[name="robots"][content*="noindex"]').count());
      const expansion = delta(expandStart, await snapshot());
      const expansionQueries = fixture.state.readQueries.slice(firstExpansionQuery);
      if (revision === "candidate") {
        assert.equal(expansion.privateSql, 0);
        assert.equal(expansion.auth, 0);
        assert.ok(initial.publicSql + expansion.publicSql <= 4, JSON.stringify({ initial, initialQueries, expansion, expansionQueries, mapMs }));
        assert.equal(trackNavigation.length, 1);
        assert.match(page.url(), /musicMap=full#music-map$/);
        assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), "https://kocteau.com" + trackPath);
        assert.equal(await page.locator("#track-structured-data").textContent(), JSON.stringify(json));
        assert.equal(await page.getByRole("button", { name: "Edit review", exact: true }).count() > 0, authenticated);
        assert.equal(groups.length, 4);
        assert.equal(tracks.length, 12);
        if (!verifyRecovery) assert.equal(new Set(tracks.map(([, artist]) => artist)).size, 6);
        assert.ok((await page.locator("#music-map").boundingBox()).y < 700);
        if (verifyRecovery) {
          const retry = page.getByRole("button", { name: "Retry recommendations" });
          await retry.waitFor();
          outage = false;
          const previous = fixture.state.providerRequests.length;
          const beforeRetry = await snapshot();
          const [retryResponse] = await Promise.all([
            page.waitForResponse(response => new URL(response.url()).pathname === mapPath),
            retry.click(),
          ]);
          assert.equal(retryResponse?.status(), 200);
          await page.getByRole("heading", { name: "Go deeper", exact: true }).waitFor();
          await retry.waitFor({ state: "hidden" });
          assert.deepEqual(fixture.state.providerRequests.slice(previous).sort(), ["/album/100/tracks", "/artist/50/top"]);
          assert.equal((await snapshot()).privateSql, beforeRetry.privateSql);
        } else {
          await page.goBack();
          await page.getByRole("button", { name: "Explore more tracks" }).waitFor();
          await page.goForward();
          await page.getByRole("heading", { name: "Go deeper", exact: true }).waitFor();
          assert.equal(trackNavigation.length, 1);
        }
        await checkMobileBack();
      }
      console.log(JSON.stringify({ revision, authenticated, width, initial, expansion, initialQueries, expansionQueries, heroMs, mapMs, scripts, groups, tracks }));
      if (verifyAccounts) {
        await switchAccounts();
        const before = await snapshot();
        await page.getByRole("button", { name: "Explore more tracks" }).click();
        await page.getByRole("heading", { name: "Go deeper", exact: true }).waitFor();
        const secondTracks = await page.locator('section[aria-labelledby="track-routes-title"] a').evaluateAll(links =>
          links.map(link => link.pathname));
        assert.deepEqual(secondTracks, tracks.map(([href]) => href));
        const secondExpansion = delta(before, await snapshot());
        assert.equal(secondExpansion.privateSql + secondExpansion.auth, 0);
        console.log(JSON.stringify({ loggedOut: true, isolatedAccounts: true, secondExpansion }));
      }
      await context.close();
    }
    assert.equal(fixture.state.publicIdentityAuthViolations, 0);
    if (revision === "corrected") {
      const expanded = origin + trackPath + "?musicMap=full";
      const before = fixture.state.providerRequests.length;
      for (const options of [{ method: "HEAD" }, { headers: { "user-agent": "Googlebot" } },
        { headers: { "sec-purpose": "prefetch" } }]) {
        assert.equal((await fetch(expanded, options)).status, 404);
      }
      assert.equal(fixture.state.providerRequests.length, before);
    }
    if (revision === "candidate") {
      const previous = await snapshot();
      const mapUrl = origin + mapPath;
      const intent = { "x-kocteau-music-map": "1" };
      for (const [url, options] of [
        [mapUrl, {}],
        [mapUrl, { method: "HEAD", headers: intent }],
        [mapUrl, { headers: { ...intent, "user-agent": "Googlebot" } }],
        [mapUrl, { headers: { ...intent, "sec-purpose": "prefetch" } }],
        [mapUrl, { headers: { ...intent, "next-router-prefetch": "1" } }],
        [mapUrl + "?retry=1", { headers: intent }],
        [origin + "/api/tracks/invalid/music-map", { headers: intent }],
      ]) {
        const response = await fetch(url, options);
        assert.equal(response.status, 404, url);
        assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/);
      }
      const denied = delta(previous, await snapshot());
      assert.equal(denied.provider + denied.publicSql + denied.privateSql + denied.auth, 0);

      const direct = await fetch(origin + trackPath + "?musicMap=full");
      assert.equal(direct.status, 200);
      const html = await direct.text();
      assert.match(html, /<meta name="robots" content="noindex/);
      assert.ok(html.includes("Explore more tracks"));
      assert.equal((await snapshot()).provider, previous.provider);
    }
  }
} finally {
  await browser?.close();
  await stop();
}
