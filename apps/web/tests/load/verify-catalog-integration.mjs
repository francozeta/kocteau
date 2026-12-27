import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const webRoot = resolve(import.meta.dirname, "../..");
const require = createRequire(resolve(webRoot, "package.json"));
const { createClient } = require("@supabase/supabase-js");
const { chromium } = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE || "playwright");
const supabaseUrl = "http://127.0.0.1:54321";
const appUrl = "http://localhost:3000";
const mailpit = "http://127.0.0.1:54324";
const providerPort = 54327;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;

assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, supabaseUrl, "never use a hosted Data API");
assert.equal(process.env.NEXT_PUBLIC_SITE_URL, appUrl, "never target a hosted app");
assert.ok(publicKey && secretKey, "local stack keys required");

const generated = readFileSync(process.env.KOCTEAU_GENERATED_TYPES, "utf8");
const checkedIn = readFileSync(resolve(webRoot, "lib/supabase/database.types.ts"), "utf8");
for (const name of ["materialize_catalog_entity", "publish_catalog_review", "set_verified_library_item"]) {
  const block = (source) => {
    const match = source.match(new RegExp("^ {6}" + name + ": \\{\\n[\\s\\S]*?^ {6}\\}", "m"));
    assert.ok(match, "missing generated RPC: " + name);
    return match[0];
  };
  assert.equal(block(generated), block(checkedIn), "official local RPC signature changed: " + name);
}
console.log("PASS official local Supabase RPC type signatures");

const admin = createClient(supabaseUrl, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
const trackId = "991000001", researchId = "991000002", artistId = "991000003", albumId = "991000004";
const providerReads = [];
const fixtureTitle = (id) => "K1 verified fixture " + id;

const provider = createServer((request, response) => {
  const url = new URL(request.url, "http://127.0.0.1:" + providerPort);
  providerReads.push(url.pathname);
  const [kind, id] = url.pathname.slice(1).split("/");
  const artist = { id: Number(artistId), name: "K1 synthetic artist", nb_fan: 0 };
  const album = { id: Number(albumId), title: "K1 synthetic album", release_date: "2019-01-01", record_type: "album" };
  let body;
  if (kind === "track" && id) {
    body = { id: Number(id), title: fixtureTitle(id), artist, album, duration: 180 };
  } else if (kind === "artist" && id && url.pathname === "/artist/" + id) {
    body = { ...artist, id: Number(id) };
  } else if (kind === "album" && id && url.pathname === "/album/" + id) {
    body = { ...album, id: Number(id), artist };
  } else {
    body = { data: [], total: 0 };
  }
  response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(body));
});
const providerCount = (id) => providerReads.filter((path) => path === "/track/" + id).length;

const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|HOME|LANG|LC_ALL|TZ|CI|NODE_EXTRA_CA_CERTS)$/.test(key))),
  NODE_ENV: "production",
  NEXT_PUBLIC_SITE_URL: appUrl,
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKey,
  SUPABASE_SECRET_KEY: secretKey,
  NEXT_TELEMETRY_DISABLED: "1",
  KOCTEAU_PERF_LOGS: "0",
  NODE_OPTIONS: "--import=" + resolve(import.meta.dirname, "fixtures/catalog-integration-upstreams.mjs"),
};
const nextBin = require.resolve("next/dist/bin/next");
let app, browser;

async function build() {
  const child = spawn(process.execPath, [nextBin, "build"], { cwd: webRoot, env, stdio: "inherit" });
  const exit = await new Promise((resolveExit, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => resolveExit(code));
  });
  assert.equal(exit, 0, "isolated production build failed");
}

async function waitForApp() {
  for (let i = 0; i < 90; i++) {
    if (app.exitCode !== null) throw new Error("local Next process exited");
    try {
      const res = await fetch("http://127.0.0.1:3000/login", { signal: AbortSignal.timeout(2000) });
      if (res.ok) return;
    } catch { /* bounded startup retry */ }
    await delay(500);
  }
  throw new Error("local Next process not ready");
}

async function createAccount(role) {
  const email = "k1-" + randomUUID() + "@example.invalid";
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  assert.ifError(error);
  const id = data.user.id;
  const username = "k1_" + role + "_" + id.replaceAll("-", "").slice(0, 10);
  // Seed authorization only through the disposable database owner, not by
  // giving service_role an extra product permission to modify profile_roles.
  assert.match(id, /^[0-9a-f-]{36}$/i);
  assert.match(username, /^[a-z0-9_]+$/);
  assert.ok(role === "listener" || role === "curator");
  const fixtures = `
    insert into public.profiles(id,username,display_name,onboarded,taste_onboarded)
      values ('${id}','${username}','K1 fixture ${role}',true,true)
      on conflict(id) do update set username=excluded.username,
      display_name=excluded.display_name,onboarded=true,taste_onboarded=true;
    ${role === "curator" ? `insert into public.profile_roles(user_id,role) values ('${id}','curator');` : ""}
  `;
  execFileSync("docker", ["exec", "-i", "supabase_db_kocteau", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], {
    input: fixtures, stdio: ["pipe", "pipe", "pipe"],
  });
  return { email, id };
}

async function capturedOtp(email) {
  for (let i = 0; i < 60; i++) {
    const res = await fetch(mailpit + "/api/v1/messages", { signal: AbortSignal.timeout(2000) });
    if (res.ok) {
      const data = await res.json();
      const hit = data.messages?.find((m) => m.To?.some((to) => to.Address === email));
      if (hit) {
        const message = await fetch(mailpit + "/api/v1/message/" + encodeURIComponent(hit.ID), { signal: AbortSignal.timeout(2000) });
        assert.ok(message.ok, "Mailpit message unavailable");
        const body = await message.json();
        const code = /<code>\s*(\d{6})\s*<\/code>/i.exec(body.HTML ?? "")
          || /\b(\d{6})\b/.exec(body.Text ?? "");
        assert.ok(code, "OTP absent from fixture mail");
        return code[1]; // never log captured codes or tokens
      }
    }
    await delay(500);
  }
  throw new Error("Mailpit did not capture local OTP");
}

async function context() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || ["data:", "blob:", "about:"].includes(url.protocol)) return route.continue();
    return route.abort();
  });
  return ctx;
}

async function signIn(account) {
  const ctx = await context();
  const page = await ctx.newPage();
  await page.goto(appUrl + "/login");
  await page.locator("#auth-email").fill(account.email);
  await page.locator("form button[type=submit]").click();
  await page.locator("#auth-code").waitFor({ timeout: 20000 });
  await page.locator("#auth-code").fill(await capturedOtp(account.email));
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login", { timeout: 30000 });
  assert.ok((await ctx.cookies()).some((cookie) => cookie.name.includes("auth-token")), "real Supabase session not persisted");
  return { ctx, page };
}

async function request(page, path, body) {
  const result = await page.evaluate(async ({ path, body }) => {
    const response = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let json = null;
    try { json = await response.json(); } catch { /* test response status separately */ }
    return { status: response.status, json };
  }, { path, body });
  return result;
}

async function sessionToken(ctx) {
  const cookies = (await ctx.cookies()).filter((c) => /-auth-token(?:\.\d+)?$/.test(c.name));
  cookies.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  let value = cookies.map((c) => c.value).join("");
  value = decodeURIComponent(value);
  if (value.startsWith("base64-")) value = Buffer.from(value.slice(7), "base64url").toString("utf8");
  const session = JSON.parse(value);
  assert.ok(session.access_token, "no access token in synthetic session");
  return session.access_token;
}

async function entityById(id) {
  const { data, error } = await admin.from("entities").select("id,title").eq("id", id).single();
  assert.ifError(error);
  return data;
}

const review = {
  provider: "deezer", provider_id: trackId, type: "track", title: "Untrusted client label",
  artist_name: "Untrusted artist", review_title: "K1 fixture review", review_body: "Only my review text", rating: 4.5,
};

try {
  await new Promise((done, reject) => {
    provider.once("error", reject);
    provider.listen(providerPort, "127.0.0.1", done);
  });
  const ordinary = await createAccount("listener");
  const curator = await createAccount("curator");
  await build();
  app = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", "3000"], {
    cwd: webRoot, env, stdio: "inherit",
  });
  await waitForApp();
  browser = await chromium.launch();

  const guest = await context();
  const guestPage = await guest.newPage();
  await guestPage.goto(appUrl + "/login");
  assert.equal((await request(guestPage, "/api/reviews", review)).status, 401);
  await guestPage.goto(appUrl + "/studio/starter");
  assert.equal(new URL(guestPage.url()).pathname, "/login");
  await guest.close();
  console.log("PASS guest write and Studio denied");

  const a = await signIn(ordinary);
  const b = await signIn(curator);
  console.log("PASS two real browser OTP sessions through local Supabase Auth + Mailpit");

  const beforeCold = providerCount(trackId);
  const first = await request(a.page, "/api/reviews", { ...review, actor: curator.id });
  assert.equal(first.status, 200, "cold review failed: " + first.status + " " + first.json?.code);
  const entityId = first.json?.entityId;
  assert.ok(entityId && first.json?.reviewId, "committed identity missing");
  assert.equal(providerCount(trackId) - beforeCold, 1, "cold requires one verified provider transport");
  assert.deepEqual(await entityById(entityId), { id: entityId, title: fixtureTitle(trackId) });
  console.log("PASS cold review: actual PostgREST, verified provider metadata and stable UUID");

  const b2 = await b.ctx.newPage();
  await b2.goto(appUrl);
  const library = { entity: { provider: "deezer", provider_id: trackId, type: "track", title: "Stale browser label" }, active: true, itemType: "library" };
  const beforeWarm = providerCount(trackId);
  const saves = await Promise.all([request(b.page, "/api/entities/library", library), request(b2, "/api/entities/library", library)]);
  assert.deepEqual(saves.map((x) => x.status), [200, 200]);
  assert.ok(saves.every((x) => x.json?.entityId === entityId), "save changed identity");
  const duplicate = await Promise.all([request(b.page, "/api/reviews", review), request(b2, "/api/reviews", review)]);
  assert.deepEqual(duplicate.map((x) => x.status).sort(), [200, 409]);
  assert.equal(providerCount(trackId), beforeWarm, "warm writes must not consult provider");
  const saved = await admin.from("entity_library_items").select("entity_id,user_id")
    .eq("entity_id", entityId).eq("user_id", curator.id);
  assert.ifError(saved.error);
  assert.equal(saved.data.length, 1);
  const reviews = await admin.from("reviews").select("entity_id,author_id").eq("entity_id", entityId);
  assert.ifError(reviews.error);
  assert.deepEqual(reviews.data.map((x) => x.author_id).sort(), [ordinary.id, curator.id].sort());
  console.log("PASS two-tab concurrency: one saved association, one review per actual actor, zero warm provider calls");

  const token = await sessionToken(a.ctx);
  const denial = await fetch(supabaseUrl + "/rest/v1/entities?id=eq." + entityId, {
    method: "PATCH", headers: { apikey: publicKey, Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Unauthorized metadata" }),
  });
  assert.ok([401, 403].includes(denial.status), "direct listener metadata update must be denied");
  assert.equal((await entityById(entityId)).title, fixtureTitle(trackId));
  console.log("PASS actual PostgREST role cannot alter the shared catalog");

  assert.equal((await a.page.goto(appUrl + "/studio/starter")).status(), 404);
  assert.equal((await request(a.page, "/api/starter/research", { provider_id: researchId })).status, 403);
  const studioPage = await b.page.goto(appUrl + "/studio/starter");
  assert.equal(studioPage.status(), 200);
  assert.match(await b.page.locator('meta[name="robots"]').getAttribute("content"), /noindex/);
  const research = await request(b.page, "/api/starter/research", { provider_id: researchId });
  assert.ok([200, 202].includes(research.status), "curator materialization failed: " + research.status);
  const studioEntity = await admin.from("entities").select("id,title")
    .eq("provider", "deezer").eq("type", "track").eq("provider_id", researchId).single();
  assert.ifError(studioEntity.error);
  assert.equal(studioEntity.data.title, fixtureTitle(researchId));
  console.log("PASS real Studio role separation and catalog materialization (provider fixture; background enrichment not asserted)");

  console.log("CATALOG_INTEGRATION_PASS: local Supabase Auth/PostgREST/PostgreSQL, real Chromium, synthetic provider; no hosted credentials or commercial traffic");
} finally {
  await browser?.close();
  if (app && app.exitCode === null) {
    app.kill("SIGTERM");
    await Promise.race([new Promise((done) => app.once("exit", done)), delay(5000)]);
    if (app.exitCode === null) app.kill("SIGKILL");
  }
  provider.closeAllConnections();
  await new Promise((done) => provider.close(done));
}
