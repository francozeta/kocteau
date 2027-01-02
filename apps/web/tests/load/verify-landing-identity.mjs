import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import { startJourneyFixture } from "./fixtures/journey-tracing-upstreams.mjs";
import {
  assertHomeBuildIsolation,
  prepareHomeBuildFailure,
  verifyHomeRuntimeRecovery,
} from "./fixtures/home-build-recovery.mjs";

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const repositoryRoot = resolve(webRoot, "../..");
const require = createRequire(join(webRoot, "package.json"));
const { webkit } = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE || "playwright");

for (const name of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  assert.equal(await stat(join(webRoot, name)).then(() => true, () => false), false,
    "Use an isolated checkout without application credentials");
}

const evidence = join(repositoryRoot, ".codex-private/landing-identity");
await mkdir(evidence, { recursive: true });
const fixture = await startJourneyFixture();
prepareHomeBuildFailure(fixture);
const preserved = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  /^(?:CI|PATH|HTTP_PROXY|HTTPS_PROXY|ALL_PROXY|NO_PROXY|SSL_CERT_FILE|SSL_CERT_DIR|NODE_EXTRA_CA_CERTS|PLAYWRIGHT_BROWSERS_PATH)$/.test(key),
));
const env = {
  ...preserved,
  NODE_ENV: "production",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "isolated-fixture-key",
  NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3000",
  NEXT_PUBLIC_SENTRY_DSN: fixture.dsn,
  KOCTEAU_PERF_LOGS: "0",
  NODE_OPTIONS: "--import=" + join(webRoot, "tests/load/fixtures/isolate-upstreams.mjs"),
};

let build, app, browser, appUrl;
let buildOutput = "", serverOutput = "";
const results = [];
async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  try { process.kill(-child.pid, "SIGTERM"); } catch {}
  await Promise.race([once(child, "exit"), delay(5000, undefined, { ref: false })]);
  if (child.exitCode === null) {
    try { process.kill(-child.pid, "SIGKILL"); } catch {}
  }
}

try {
  build = spawn("pnpm", ["--filter", "web", "build"], {
    cwd: repositoryRoot, env, detached: true, stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [build.stdout, build.stderr])
    stream.on("data", (chunk) => { buildOutput = (buildOutput + chunk).slice(-50000); });
  const built = await Promise.race([
    once(build, "exit"),
    delay(480000, undefined, { ref: false }).then(() => { throw new Error("Build timed out"); }),
  ]);
  assert.equal(built[0], 0, buildOutput.slice(-5000));
  const manifest = JSON.parse(await readFile(join(webRoot, ".next/prerender-manifest.json"), "utf8"));
  assertHomeBuildIsolation(fixture, manifest);

  app = spawn(process.execPath, [
    require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "0",
  ], { cwd: webRoot, env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [app.stdout, app.stderr])
    stream.on("data", (chunk) => { serverOutput = (serverOutput + chunk).slice(-50000); });
  const deadline = Date.now() + 45000;
  while (!appUrl || !serverOutput.includes("Ready")) {
    if (app.exitCode !== null || Date.now() > deadline) throw new Error(serverOutput);
    appUrl = stripVTControlCharacters(serverOutput).match(/- Local:\s+(http:\/\/127\.0\.0\.1:\d+)/)?.[1];
    await delay(100);
  }

  results.push(...await verifyHomeRuntimeRecovery(fixture, appUrl));
  browser = await webkit.launch();
  for (const [name, width, height] of [["mobile", 390, 844], ["desktop", 1440, 960]]) {
    const context = await browser.newContext({
      viewport: { width, height }, reducedMotion: "reduce",
    });
    try {
      const errors = [];
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        return url.hostname === "127.0.0.1" || url.protocol === "data:"
          ? route.continue() : route.abort();
      });
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(error.message));
      const response = await page.goto(appUrl + "/", { waitUntil: "domcontentloaded" });
      assert.equal(response.status(), 200);
      await page.screenshot({ path: join(evidence, name + "-hero.png") });
      const heading = page.locator("h1");
      assert.equal(await heading.count(), 1);
      assert.equal((await heading.innerText()).replace(/\s+/g, " ").trim(),
        "Music reviews, curation & discovery.");
      assert.equal(await page.title(), "Kocteau — Music Reviews, Curation & Discovery");
      assert.equal(new URL(await page.locator('link[rel="canonical"]').getAttribute("href")).pathname, "/");
      assert.equal(await page.locator("#home-preview-review").count(), 1);
      const illustration = page.locator(".kocteau-product-preview");
      assert.equal(await illustration.locator("aside").count(), 2, "retain original preview composition");
      assert.equal(await illustration.getByText("Selections", { exact: true }).count(), 1);
      assert.equal(await illustration.getByText("Activity", { exact: true }).count(), 0);
      assert.equal(await illustration.locator("aside").first().evaluate((node) => getComputedStyle(node).userSelect), "none", "static navigation chrome is not selectable");
      assert.notEqual(await page.locator("#home-preview-review").evaluate((node) => getComputedStyle(node).userSelect), "none", "real review copy stays selectable");
      assert.notEqual(await heading.evaluate((node) => getComputedStyle(node).userSelect), "none", "heading stays selectable");
      assert.equal(await illustration.getByText("Writers to notice", { exact: true }).count(), 1);
      assert.equal(await illustration.locator("[data-preview-writer]").count(), 1, "multiple reviews by one public author do not duplicate writers");
      assert.equal(await illustration.locator("[data-preview-writer]").getAttribute("data-preview-writer"), "fixture-listener");
      assert.equal(await illustration.locator("[data-preview-writer]").getByText("Fixture listener", { exact: true }).count(), 1);
      assert.equal(await illustration.locator("aside").last().locator("footer").count(), 1);
      assert.equal(await illustration.getByText("Lee Robinson", { exact: true }).count(), 0);
      assert.equal(await illustration.getByText("Evil Rabbit", { exact: true }).count(), 0);
      assert.equal(await page.getByText("Health", { exact: true }).count(), 0);
      assert.ok(await page.getByRole("link", { name: "Join Kocteau", exact: true }).first().isVisible());
      assert.ok(await page.getByRole("link", { name: "Read recent reviews", exact: true }).isVisible());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.locator(".kocteau-product-preview").scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(evidence, name + "-preview.png") });
      assert.deepEqual(errors, []);
      results.push({ name, width, height, h1: true, canonical: "/", publicPreview: true, originalPreviewComposition: true, selectableReviewCopy: true, nonselectableChrome: true, overflow: false, pageErrors: errors });
    } finally {
      await context.close();
    }
  }
  console.log(JSON.stringify({ verified: true, engine: "WebKit", fixture: "isolated loopback Next production build", results }));
} catch (error) {
  console.error(error, serverOutput.slice(-5000));
  process.exitCode = 1;
} finally {
  await writeFile(join(evidence, "results.json"), JSON.stringify({ results }, null, 2));
  await writeFile(join(evidence, "build.log"), buildOutput);
  await writeFile(join(evidence, "server.log"), serverOutput);
  await browser?.close();
  await stop(app);
  await stop(build);
  await fixture.close();
  // This gate runs before the existing native journey on the same disposable CI checkout.
  // Do not let generated ISR/Data Cache output become the next fixture\x27s baseline.
  if (process.env.CI === "true") {
    await rm(join(webRoot, ".next"), { recursive: true, force: true });
  }
}
