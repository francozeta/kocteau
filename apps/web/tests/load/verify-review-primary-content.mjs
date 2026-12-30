import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { startJourneyFixture } from "./fixtures/journey-tracing-upstreams.mjs";

// The built Worker and all browser requests stay on loopback. Use the same
// pinned runtime/browser as the existing native navigation checks.
const webRoot = resolve(import.meta.dirname, "../..");
const root = resolve(webRoot, "../..");
const require = createRequire(webRoot + "/package.json");
const { createServerClient } = require("@supabase/ssr");
const { webkit } = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE || "playwright");
const fixture = await startJourneyFixture({ reviewComments: true, secondViewer: true, trackViewerOrder: true });
const base = "http://localhost:3000";
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(?:CI|PNPM_HOME|PATH|HOME|LD_LIBRARY_PATH|PLAYWRIGHT_BROWSERS_PATH|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS|HTTP_PROXY|HTTPS_PROXY|ALL_PROXY|NO_PROXY)$/.test(key))),
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "isolated-fixture-key",
  SUPABASE_SECRET_KEY: "isolated-fixture-service-only",
  NEXT_PUBLIC_SITE_URL: base,
  NEXT_PUBLIC_SENTRY_DSN: "",
  NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: "0",
  NEXT_TELEMETRY_DISABLED: "1",
};
const commentsReads = () => fixture.state.readQueries.filter(({ table }) => table === "review_comments").length;
const detailBody = "Synthetic listening note for isolated trace verification.";
const commentBody = "Fixture comment loaded automatically";
const hash = "#comment-60000000-1234-4000-8000-000000000002";
const body = page => page.locator("section:has(> #review-structured-data)").getByText(detailBody, { exact: true });
let child, browser, output = "";

try {
  child = spawn(process.execPath, [resolve(webRoot, "tests/load/fixtures/catalog-integration-vinext.mjs")], {
    env, cwd: root, detached: true, stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => {
    output = (output + chunk).slice(-40_000);
  });
  const deadline = Date.now() + 300_000;
  while (!output.includes("PASS local Vinext production Worker bundle")) {
    if (child.exitCode !== null || Date.now() >= deadline) throw new Error(output);
    await delay(200);
  }

  // Follow the actual client reference through its Vite import graph. The
  // entry is a small registration wrapper; holding just that wrapper would
  // not test whether the real comments implementation blocks other content.
  const assets = resolve(webRoot, ".cloudflare/output/v1/workers/default/assets");
  const manifest = JSON.parse(await readFile(resolve(assets, ".vite/manifest.json"), "utf8"));
  const refs = Object.keys(manifest).filter(key =>
    /^virtual:vinext-client-reference-module\/[^/]+\/review-comments-panel$/.test(key));
  assert.equal(refs.length, 1, "Resolve exactly one emitted review comments reference");
  const dependencies = new Set();
  function visit(key) {
    if (dependencies.has(key)) return;
    const item = manifest[key];
    assert.ok(item, "Missing emitted import: " + key);
    dependencies.add(key);
    for (const dependency of item.imports ?? []) visit(dependency);
  }
  visit(refs[0]);
  const implementations = [];
  for (const key of dependencies) {
    const file = manifest[key].file;
    if (file.endsWith(".js") && (await readFile(resolve(assets, file), "utf8")).includes("Comments are temporarily unavailable.")) {
      implementations.push("/" + file);
    }
  }
  assert.equal(implementations.length, 1, "Resolve exactly one comments implementation from its reference graph");
  const implementation = implementations[0];
  console.log("Comments implementation (manifest + existing error message): " + implementation);

  browser = await webkit.launch();
  async function newContext({ auth = false, desktop = false, second = false } = {}) {
    const context = await browser.newContext({
      viewport: desktop ? { width: 1366, height: 900 } : { width: 390, height: 844 },
      isMobile: !desktop, hasTouch: !desktop, reducedMotion: "reduce",
    });
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      return ["localhost", "127.0.0.1"].includes(url.hostname) || url.protocol === "about:"
        ? route.continue() : route.fulfill({ status: 204 });
    });
    if (auth) {
      let cookies = [];
      const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
        cookies: { getAll: () => cookies, setAll: next => { cookies = next; } },
      });
      const { error } = await client.auth.setSession({ access_token: second ? fixture.secondAccessToken : fixture.accessToken, refresh_token: "isolated-refresh-token" });
      assert.equal(error, null);
      await context.addCookies(cookies.map(({ name, value }) => ({ name, value, url: base, sameSite: "Lax" })));
    }
    return context;
  }

  // Obtain canonical links from the real list route, not guessed URLs.
  async function list(page, index) {
    assert.equal((await page.goto(base + "/reviews", { waitUntil: "domcontentloaded" })).status(), 200);
    const link = page.locator('a[href^="/reviews/"][href$="' + fixture.reviews[index].short_id + '"]').first();
    await link.waitFor({ state: "visible" });
    await page.waitForLoadState("networkidle");
    return link;
  }
  async function assertReadable(page) {
    // Playwright visible alone allows opacity:0 and offscreen text.
    const visible = await body(page).evaluate(element => {
      for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
        const css = getComputedStyle(node);
        if (css.visibility !== "visible" || css.display === "none" || Number(css.opacity) < 0.95 ||
            (css.filter !== "none" && !css.filter.includes("blur(0px)"))) return false;
      }
      const rect = element.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.bottom <= innerHeight &&
        Boolean(hit && (hit === element || element.contains(hit)));
    });
    assert.ok(visible, "Review text must actually be readable in the viewport");
  }

  // Cold authenticated Track: the artist lookup must not gate the already
  // available discussion's private collection state. Hold only the origin
  // artist response, with a bounded release below its public read deadline.
  const trackContext = await newContext({ auth: true });
  try {
    const page = await trackContext.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const review = await list(page, 0);
    await review.tap();
    const link = page.locator("section:has(> #review-structured-data) h1").first();
    await link.waitFor({ state: "visible" });
    await page.waitForLoadState("networkidle");
    const href = await link.evaluate(node => node.closest("a")?.getAttribute("href"));
    assert.ok(href?.startsWith("/tracks/"));
    let artistStarted = false, artistReleased = false, privateBeforeArtistRelease = false;
    let privateViewerId;
    let unblockArtist;
    const privateStarted = new Promise(resolve => { unblockArtist = resolve; });
    const before = fixture.state.readQueries.length;
    fixture.state.beforeTrackRead = async (table, viewerId) => {
      if (table === "artists") {
        artistStarted = true;
        await Promise.race([privateStarted, delay(1500)]);
        artistReleased = true;
      }
      if (table === "get_viewer_review_collection_state") {
        privateViewerId = viewerId;
        privateBeforeArtistRelease = !artistReleased;
        unblockArtist();
        await delay(250);
      }
    };
    await link.tap();
    await page.waitForURL(url => url.pathname === href);
    await page.getByRole("heading", { name: "Fixture track", exact: true }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Edit review", exact: true }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Remove from library", exact: true }).waitFor({ state: "visible" });
    assert.ok(artistStarted && artistReleased && privateBeforeArtistRelease, "Private collection reading must overlap the pending cold artist response");
    assert.equal(privateViewerId, fixture.profile.id);
    const reads = fixture.state.readQueries.slice(before);
    for (const table of ["artists", "get_viewer_review_collection_state", "get_viewer_entity_library_state"]) {
      assert.equal(reads.filter(read => read.table === table).length, 1, "One Track read of " + table);
    }
    assert.equal(await page.locator("#track-structured-data").count(), 1);
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.locator("section:has(> #review-structured-data) h1").waitFor({ state: "visible" });
    assert.deepEqual(errors, []);
    console.log("PASS Track starts authenticated collection read while cold artist response is held; correct owner actions, one read each, Back");
  } finally {
    fixture.state.beforeTrackRead = null;
    await trackContext.close();
  }

  const otherViewer = await newContext({ auth: true, second: true, desktop: true });
  try {
    const page = await otherViewer.newPage();
    const track = "/tracks/fixture-track-fixture-artist-" + fixture.entity.short_id;
    assert.equal((await page.goto(base + track, { waitUntil: "domcontentloaded" })).status(), 200);
    await page.getByRole("button", { name: "Review track", exact: true }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Add to library", exact: true }).waitFor({ state: "visible" });
    assert.equal(await page.getByRole("button", { name: "Edit review", exact: true }).count(), 0);
    assert.equal(await page.locator("#reviews").getByRole("button", { name: "Remove from saved reviews", exact: true }).count(), 1);
    console.log("PASS warm Track is scoped to second authenticated identity");
  } finally { await otherViewer.close(); }

  // Hold the real module until the body has painted. This tests ordering, not
  // machine-dependent millisecond thresholds; an unguarded baseline deadlocks
  // the condition and fails within the bounded assertion timeout.
  const guest = await newContext();
  let release;
  try {
    const page = await guest.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const link = await list(page, 0);
    const href = await link.getAttribute("href");
    const before = commentsReads();
    let requested = false;
    const held = new Promise(resolve => { release = resolve; });
    await page.route(url => url.pathname === implementation, async route => {
      requested = true;
      await held;
      await route.continue();
    });
    await link.tap({ noWaitAfter: true });
    await page.waitForURL(url => url.pathname === href);
    const holdDeadline = Date.now() + 10_000;
    while (!requested && Date.now() < holdDeadline) await delay(40);
    assert.ok(requested, "Comments implementation must actually be held");
    await body(page).waitFor({ state: "visible", timeout: 10_000 });
    await assertReadable(page);
    assert.equal(await page.locator("#review-replies[aria-busy=true]").count(), 1);
    assert.equal(commentsReads(), before, "No comments API read before the held module is available");
    release();
    await page.getByText(commentBody, { exact: true }).waitFor({ state: "visible" });
    await page.waitForFunction(() => document.querySelectorAll("#review-replies").length === 1 && !document.querySelector("#review-replies[aria-busy=true]"));
    assert.equal(commentsReads() - before, 1, "Positive count automatically loads once");
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForURL(url => url.pathname === "/reviews");
    await link.waitFor({ state: "visible" });
    assert.deepEqual(errors, []);
    console.log("PASS guest review visible before held comments implementation; automatic replies and Back");
  } finally {
    release?.();
    await guest.close();
  }

  const hashContext = await newContext();
  try {
    const page = await hashContext.newPage();
    const link = await list(page, 1);
    const href = await link.getAttribute("href");
    const before = commentsReads();
    assert.equal((await page.goto(base + href + hash, { waitUntil: "domcontentloaded" })).status(), 200);
    await page.getByText(commentBody, { exact: true }).waitFor({ state: "visible" });
    await page.waitForFunction(hash => {
      const rect = document.querySelector(hash)?.getBoundingClientRect();
      return rect && rect.top >= 0 && rect.bottom <= innerHeight;
    }, hash);
    assert.equal(commentsReads() - before, 1, "Hash opens comments even with a stale zero count");
    await page.waitForFunction(() => document.querySelectorAll("#review-replies").length === 1 && !document.querySelector("#review-replies[aria-busy=true]"));
    console.log("PASS direct comment hash with stale zero count");
  } finally { await hashContext.close(); }

  const zeroContext = await newContext();
  try {
    const page = await zeroContext.newPage();
    const link = await list(page, 2);
    const before = commentsReads();
    const href = await link.getAttribute("href");
    await link.tap();
    await page.waitForURL(url => url.pathname === href);
    await body(page).waitFor({ state: "visible" });
    await page.locator("#review-replies:not([aria-busy=true])").waitFor({ state: "attached" });
    await page.waitForFunction(() => document.querySelectorAll("#review-replies").length === 1);
    await page.waitForLoadState("networkidle");
    assert.equal(await page.locator("#review-replies[aria-busy=true]").count(), 0);
    assert.equal(commentsReads(), before, "Guest zero count and no hash must not request comments");
    console.log("PASS guest zero-count skip");
  } finally { await zeroContext.close(); }

  const failureContext = await newContext();
  try {
    const page = await failureContext.newPage();
    const link = await list(page, 0);
    fixture.state.fail = true;
    fixture.state.failTable = "review_comments";
    fixture.state.failureStatus = 503;
    const href = await link.getAttribute("href");
    await link.tap();
    await page.waitForURL(url => url.pathname === href);
    await page.getByText("Comments are temporarily unavailable.", { exact: true }).waitFor({ state: "visible" });
    await body(page).waitFor({ state: "visible" });
    assert.equal(await page.locator("#review-replies[aria-busy=true]").count(), 0);
    console.log("PASS isolated upstream comments 503 retains the main review and error state");
  } finally {
    fixture.state.fail = false;
    fixture.state.failTable = null;
    await failureContext.close();
  }

  const authenticated = await newContext({ auth: true, desktop: true });
  try {
    const page = await authenticated.newPage();
    const link = await list(page, 0);
    const href = await link.getAttribute("href");
    await link.click();
    await page.waitForURL(url => url.pathname === href);
    await page.getByRole("button", { name: "Reply to this review" }).click();
    await page.waitForFunction(() => document.activeElement?.id === "review-reply-composer");
    assert.equal(await page.locator("#review-replies[aria-busy=true]").count(), 0);
    console.log("PASS authenticated desktop Reply retains composer focus");
  } finally { await authenticated.close(); }

  assert.equal(fixture.state.publicIdentityAuthViolations, 0);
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
