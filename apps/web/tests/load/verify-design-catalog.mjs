import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE || "playwright");
const base = "http://127.0.0.1:4173";
const executablePath = process.env.KOCTEAU_CHROMIUM_EXECUTABLE;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === base || url.protocol === "data:") return route.continue();
    external.push(url.origin);
    return route.abort();
  });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Design system", exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1440);
  await page.getByRole("button", { name: "Light", exact: true }).click();
  assert.equal(await page.locator("html").getAttribute("class"), "");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  assert.equal(await page.locator("html").getAttribute("class"), "dark");
  const buttonExample = page.locator("#buttons");
  await buttonExample.getByText("Show code", { exact: true }).click();
  await buttonExample.getByRole("button", { name: "Copy", exact: true }).click();
  await buttonExample.getByRole("status").filter({ hasText: "Copied" }).waitFor();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Publish/);
  await page.getByRole("button", { name: "Open dialog" }).click();
  assert(await page.getByRole("dialog").isVisible());
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Open dialog");
  const search = page.getByRole("textbox", { name: "Search music" });
  await search.fill("Slowdive");
  assert.equal(await search.inputValue(), "Slowdive");
  await page.getByRole("tab", { name: "Following" }).click();
  assert.equal(await page.getByRole("tabpanel").innerText(), "Following reviews");
  await page.getByRole("radio", { name: "5 stars", exact: true }).focus();
  await page.keyboard.press("End");
  assert.equal(await page.locator("output").innerText(), "5.0");
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.locator(".mobile-nav summary").click();
    await page.locator(".mobile-nav").getByRole("link", { name: "Input", exact: true }).click();
    assert.equal(new URL(page.url()).hash, "#inputs");
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log("Design catalog: passed desktop, mobile, theme, copy, dialog, inputs, tabs, rating, and network isolation checks.");
} finally {
  await browser.close();
}
