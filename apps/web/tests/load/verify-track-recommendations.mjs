import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { startJourneyFixture } from "./fixtures/journey-tracing-upstreams.mjs";

const [revision = "candidate", root = resolve(import.meta.dirname, "../../../..")] = process.argv.slice(2);
assert.ok(["baseline", "rejected", "candidate", "serve"].includes(revision));
const serve = revision === "serve";
const webRoot = resolve(root, "apps/web");
const require = createRequire(resolve(webRoot, "package.json"));
const port = Number(process.env.TRACK_PREVIEW_PORT ?? (serve ? "3000" : "3200"));
const origin = "http://127.0.0.1:" + port;
const trackPath = "/tracks/fixture-track-fixture-artist-100000001234";
const reviewPath = "/reviews/fixture-track-fixture-artist-000000011234";
let outage = false;
const track = (id, artist = 44) => ({
  id, title: "Fixture track " + id, rank: 100_000,
  artist: { id: artist, name: "Artist " + artist, nb_fan: 1_000 },
});
const fixture = await startJourneyFixture({
  reviewCount: 2,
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
    let cookies = [];
    const auth = createServerClient("http://127.0.0.1:54321", "isolated-fixture-key", {
      cookies: { getAll: () => cookies, setAll: values => { cookies = values; } },
    });
    assert.equal((await auth.auth.setSession({ access_token: fixture.accessToken, refresh_token: "fixture-refresh" })).error, null);
    const { chromium } = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE ?? "playwright");
    browser = await chromium.launch({ executablePath: process.env.TRACK_CHROMIUM_PATH || undefined });
    const verifyRecovery = process.env.TRACK_PARTIAL === "1";
    outage = verifyRecovery;
    const cohorts = verifyRecovery ? [[false, 390]] : [[false, 390], [false, 1280], [true, 390], [true, 1280]];
    for (const [authenticated, width] of cohorts) {
      const context = await browser.newContext({ viewport: { width, height: 700 } });
      await context.route("**/*", route => {
        return new URL(route.request().url()).origin === origin ? route.continue() : route.abort();
      });
      if (authenticated) await context.addCookies(cookies.map(({ name, value }) => ({ name, value, url: origin })));
      const page = await context.newPage();
      const start = await snapshot();
      const t0 = performance.now();
      const response = await page.goto(origin + trackPath, { waitUntil: "commit" });
      assert.equal(response?.status(), 200);
      await page.getByRole("heading", { level: 1, name: "Fixture track" }).waitFor();
      const heroMs = Math.round(performance.now() - t0);
      await page.waitForLoadState("networkidle");
      const initial = delta(start, await snapshot());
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
      const expandStart = await snapshot();
      const t1 = performance.now();
      if (revision === "candidate") {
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
      if (revision === "candidate") assert.ok(await page.locator('meta[name="robots"][content*="noindex"]').count());
      const expansion = delta(expandStart, await snapshot());
      if (revision === "candidate") {
        assert.ok((await page.locator("#music-map").boundingBox()).y < 700);
        if (verifyRecovery) {
          const retry = page.getByRole("button", { name: "Retry recommendations" });
          await retry.waitFor();
          outage = false;
          const previous = fixture.state.providerRequests.length;
          const [retryResponse] = await Promise.all([page.waitForNavigation(), retry.click()]);
          assert.equal(retryResponse?.status(), 200);
          await page.getByRole("heading", { name: "Go deeper", exact: true }).waitFor();
          await retry.waitFor({ state: "hidden" });
          assert.deepEqual(fixture.state.providerRequests.slice(previous).sort(), ["/album/100/tracks", "/artist/50/top"]);
        } else {
          await page.goBack();
          await page.getByRole("link", { name: "Explore more tracks" }).waitFor();
        }
        // An ordinary Link into the track must keep Back and the canonical URL working on mobile.
        if (width === 390 && !verifyRecovery) {
          await page.goto(origin + reviewPath);
          await page.locator('a[href="' + trackPath + '"]:visible').first().click();
          await page.waitForURL("**" + trackPath);
          await page.goBack();
          await page.waitForURL("**" + reviewPath);
        }
      }
      console.log(JSON.stringify({ revision, authenticated, width, initial, expansion, heroMs, mapMs, scripts, groups, tracks }));
      await context.close();
    }
    assert.equal(fixture.state.publicIdentityAuthViolations, 0);
    if (revision === "candidate") {
      const expanded = origin + trackPath + "?musicMap=full";
      const before = fixture.state.providerRequests.length;
      for (const options of [{ method: "HEAD" }, { headers: { "user-agent": "Googlebot" } },
        { headers: { "sec-purpose": "prefetch" } }]) {
        assert.equal((await fetch(expanded, options)).status, 404);
      }
      assert.equal(fixture.state.providerRequests.length, before);
    }
  }
} finally {
  await browser?.close();
  await stop();
}
