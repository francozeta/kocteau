import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { initialAssetRecoveryScript } from "../../lib/initial-asset-recovery.ts";

const require = createRequire(import.meta.url);
const { chromium, webkit } = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE || "playwright");
const engine = process.env.ASSET_RECOVERY_BROWSER === "chromium" ? chromium : webkit;
const old = "a".repeat(40), next = "b".repeat(40);
const draft = "Unsent fixture review";
let scenario;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.url === "/version.txt") {
    scenario.versionRequests++;
    if (scenario.holdVersion) await scenario.holdVersion;
    res.setHeader("Content-Type", "text/plain");
    return res.end(`0.3.16+git.${(scenario.sameVersion ? old : next).slice(0, 12)}\n`);
  }
  if (req.url?.startsWith("/_next/static/")) {
    const oldAsset = req.url.includes("-a.");
    const css = req.url.endsWith(".css");
    const fails = oldAsset && (css ? scenario.failCss : scenario.failJs) || !oldAsset && scenario.failAgain;
    if (fails && scenario.holdAsset) await scenario.holdAsset;
    if (fails) { res.writeHead(404); return res.end(); }
    res.setHeader("Content-Type", css ? "text/css" : "text/javascript");
    return res.end(css ? "body { background: rgb(10,10,10) }" : "document.getElementById('open').onclick=()=>document.getElementById('result').textContent='Ready';");
  }
  const first = ++scenario.documents === 1;
  const commit = first ? old : next;
  const suffix = first ? "a" : "b";
  res.setHeader("Content-Type", "text/html");
  res.end(`<!doctype html><html><head><script>${initialAssetRecoveryScript(commit)}</script><link rel="stylesheet" href="/_next/static/css/fixture-${suffix}.css"><script defer src="/_next/static/chunks/fixture-${suffix}.js"></script></head><body><input aria-label="Draft"><button id="open">Open</button><span id="result"></span></body></html>`);
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const url = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await engine.launch({ headless: true, ...(engine === chromium ? {
    args: ["--no-sandbox"], ...(process.env.ASSET_RECOVERY_CHROMIUM_EXECUTABLE ? { executablePath: process.env.ASSET_RECOVERY_CHROMIUM_EXECUTABLE } : {}),
  } : {}) });
  async function run(label, options, expected, operate) {
    scenario = { documents: 0, versionRequests: 0, ...options };
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await context.route("**/*", route => route.request().url().startsWith(url) ? route.continue() : route.abort());
    await context.addInitScript(value => { if (!localStorage.getItem("kocteau:pending-review-draft")) localStorage.setItem("kocteau:pending-review-draft", value); }, draft);
    const page = await context.newPage();
    try {
      const target = url + "/fixture?draft=review#edit";
      await page.goto(target, { waitUntil: "commit" });
      await operate?.(page);
      await page.waitForFunction(() => document.readyState === "complete");
      // A confirmed initial deployment transition can finish after DOM load.
      if (expected.documents === 2) {
        const end = Date.now() + 8000;
        while (scenario.documents < 2 && Date.now() < end) await delay(25);
        await page.waitForFunction(() => document.readyState === "complete");
      }
      await delay(200);
      assert.equal(page.url(), target, label + " URL and fragment");
      assert.equal(scenario.documents, expected.documents, label + " document count");
      assert.equal(scenario.versionRequests, expected.versionRequests, label + " version requests");
      assert.equal(await page.evaluate(() => localStorage.getItem("kocteau:pending-review-draft")), draft);
      if (expected.input) assert.equal(await page.getByRole("textbox", { name: "Draft" }).inputValue(), draft);
      if (expected.ready) {
        await page.getByRole("button", { name: "Open" }).click();
        await page.getByText("Ready", { exact: true }).waitFor();
      }
      console.log(`PASS ${label}: ${scenario.documents} document(s), ${scenario.versionRequests} version check(s)`);
    } finally { await context.close(); }
  }
  await run("healthy document", {}, { documents: 1, versionRequests: 0, ready: true });
  await run("missing old JS", { failJs: true }, { documents: 2, versionRequests: 1, ready: true });
  await run("missing old CSS", { failCss: true }, { documents: 2, versionRequests: 1, ready: true });
  await run("same build fails", { failJs: true, sameVersion: true }, { documents: 1, versionRequests: 1 });
  await run("failed replacement does not loop", { failJs: true, failAgain: true }, { documents: 2, versionRequests: 2 });
  let release;
  const holdAsset = new Promise(done => { release = done; });
  await run("interaction before missing asset", { failJs: true, holdAsset }, { documents: 1, versionRequests: 0, input: true }, async page => {
    try { await page.getByRole("textbox", { name: "Draft" }).fill(draft); } finally { release(); }
  });
  const holdVersion = new Promise(done => { release = done; });
  await run("interaction during version check", { failJs: true, holdVersion }, { documents: 1, versionRequests: 1, input: true }, async page => {
    try {
      const end = Date.now() + 5000;
      while (scenario.versionRequests === 0 && Date.now() < end) await delay(25);
      assert.equal(scenario.versionRequests, 1);
      await page.getByRole("textbox", { name: "Draft" }).fill(draft);
    } finally { release(); }
  });
  await run("post-load resource failure does not reload", { sameVersion: false }, { documents: 1, versionRequests: 0, ready: true }, async page => {
    await page.waitForLoadState("load");
    scenario.failJs = true;
    await page.evaluate(() => {
      const script = document.createElement("script");
      script.src = "/_next/static/chunks/late-a.js";
      document.head.append(script);
    });
  });
} finally {
  await browser?.close();
  await new Promise(done => server.close(done));
}
