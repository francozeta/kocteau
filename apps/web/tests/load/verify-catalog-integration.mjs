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
const browserName = process.env.KOCTEAU_BROWSER || "chromium";
const runtime = process.env.KOCTEAU_RUNTIME || "next";
assert.ok(["chromium", "webkit"].includes(browserName), "unsupported browser");
assert.ok(["next", "vinext"].includes(runtime), "unsupported runtime");
const playwright = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE || "playwright");
const browserType = playwright[browserName];
const runtimeLauncher = process.env.KOCTEAU_RUNTIME_LAUNCHER;
if (runtime === "vinext") assert.ok(runtimeLauncher && resolve(runtimeLauncher) === runtimeLauncher,
  "Vinext requires an explicit isolated local runtime launcher");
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
const trackId = "991000001", researchId = "991000002", artistId = "991000003", albumId = "991000004", draftId = "991000005", incompleteId = "991000006";
const providerReads = [];
const raceTrackId = "991000008";
const truncatedTrackId = "991000010", truncatedIsrc = "XXABC2600002";
const exactIsrc = "XXABC2600001", exactRecordingId = "00000000-0000-4000-8000-000000000123";
let beforeRaceResponse;
const fixtureTitle = (id) => "K1 verified fixture " + id;

const provider = createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1:" + providerPort);
  providerReads.push(url.pathname);
  const [kind, id] = url.pathname.slice(1).split("/");
  const artist = { id: Number(artistId), name: "K1 synthetic artist", nb_fan: 0 };
  const album = { id: Number(albumId), title: "K1 synthetic album", release_date: "2019-01-01", record_type: "album" };
  const secondArtist = { id: 991000009, name: "K1 synthetic collaborator", role: "Main" };
  let body;
  if (kind === "track" && id) {
    if (id === raceTrackId && beforeRaceResponse) {
      const mutate = beforeRaceResponse;
      beforeRaceResponse = undefined;
      try { await mutate(); }
      catch {
        response.writeHead(500).end();
        return;
      }
    }
    body = { id: Number(id), title: fixtureTitle(id), artist, album, duration: 180,
      ...((id === researchId || id === truncatedTrackId) ? {
        isrc: id === researchId ? exactIsrc : truncatedIsrc, contributors: [{ ...artist, role: "Main" }, secondArtist] } : {}) };
  } else if (url.pathname === "/ws/2/recording") {
    const query = url.searchParams.get("query");
    assert.ok(["isrc:" + exactIsrc, "isrc:" + truncatedIsrc].includes(query));
    const truncated = query === "isrc:" + truncatedIsrc;
    const recording = { id: exactRecordingId, score: 100, title: fixtureTitle(truncated ? truncatedTrackId : researchId),
      length: 181200, isrcs: [truncated ? truncatedIsrc : exactIsrc], "artist-credit": [{ name: artist.name, joinphrase: " & " }, { name: secondArtist.name }], "first-release-date": "2019-01-01" };
    body = { count: truncated ? 11 : 1, offset: 0, recordings: truncated
      ? [recording, ...Array.from({ length: 9 }, (_, i) => ({ ...recording, title: "Other synthetic recording " + i }))]
      : [recording] };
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
  for (let i = 0; i < 240; i++) {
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
  // Match the public/editor username contract (3–20), not the wider historical DB constraint.
  const username = "k1_" + (role === "listener" ? "l" : "c") + "_" + id.replaceAll("-", "").slice(0, 10);
  // Seed authorization only through the disposable database owner, not by
  // giving service_role an extra product permission to modify profile_roles.
  assert.match(id, /^[0-9a-f-]{36}$/i);
  assert.match(username, /^[a-z0-9_]{3,20}$/);
  assert.ok(role === "listener" || role === "curator");
  const fixtures = `
    insert into public.profiles(id,username,display_name,onboarded,taste_onboarded)
      values ('${id}',${role === "listener" ? "null" : "'" + username + "'"},${role === "listener" ? "null" : "'K1 fixture curator'"},${role === "curator"},${role === "curator"})
      on conflict(id) do update set username=excluded.username,
      display_name=excluded.display_name,onboarded=excluded.onboarded,taste_onboarded=excluded.taste_onboarded;
    ${role === "curator" ? `insert into public.profile_roles(user_id,role) values ('${id}','curator');` : ""}
  `;
  execFileSync("docker", ["exec", "-i", "supabase_db_kocteau", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], {
    input: fixtures, stdio: ["pipe", "pipe", "pipe"],
  });
  return { email, id, username };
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

async function signIn(account, existing) {
  const ctx = existing?.ctx ?? await context();
  const page = existing?.page ?? await ctx.newPage();
  if (!existing) await page.goto(appUrl + "/login");
  assert.equal(new URL(page.url()).pathname, "/login");
  // The isolated auth page has no persistent network activity. Wait for its
  // first document/assets to settle before interacting; never resend blindly.
  await page.waitForLoadState("networkidle", { timeout: 15000 });
  const otpEndpoint = (req) => new URL(req.url()).origin === supabaseUrl &&
    new URL(req.url()).pathname === "/auth/v1/otp" && req.method() === "POST";
  let sends = 0, otpStatus = null, failedSends = 0;
  const onRequest = (req) => { if (otpEndpoint(req)) sends++; };
  const onResponse = (res) => { if (otpEndpoint(res.request())) otpStatus = res.status(); };
  const onFailed = (req) => { if (otpEndpoint(req)) failedSends++; };
  page.on("request", onRequest);
  page.on("response", onResponse);
  page.on("requestfailed", onFailed);
  try {
    await page.locator("#auth-email").fill(account.email);
    const [sent] = await Promise.all([
      page.waitForResponse((res) => otpEndpoint(res.request()), { timeout: 20000 }),
      page.locator("form button[type=submit]").click(),
    ]);
    assert.equal(sent.status(), 200, "local Auth rejected the OTP send");
    await page.locator("#auth-code").waitFor({ timeout: 20000 });
    assert.equal(sends, 1, "exactly one OTP send per real login");
    console.log("PASS local Auth OTP send HTTP 200 and code step visible");
  } catch (error) {
    console.log("CATALOG_OTP_DIAGNOSTIC", { sends, otpStatus, failedSends,
      path: new URL(page.url()).pathname,
      emailStep: await page.locator("#auth-email").count(),
      codeStep: await page.locator("#auth-code").count(),
      invalidField: await page.locator('[aria-invalid="true"]').count(),
    });
    throw error;
  } finally {
    page.off("request", onRequest);
    page.off("response", onResponse);
    page.off("requestfailed", onFailed);
  }
  await page.locator("#auth-code").fill(await capturedOtp(account.email));
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/login", { timeout: 30000 });
  assert.ok((await ctx.cookies()).some((cookie) => cookie.name.includes("auth-token")), "real Supabase session not persisted");
  return { ctx, page };
}

async function request(page, path, body, method = body === undefined ? "GET" : "POST") {
  const result = await page.evaluate(async ({ path, body, method }) => {
    const response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let json = null;
    try { json = await response.json(); } catch { /* test response status separately */ }
    return { status: response.status, json, cacheControl: response.headers.get("cache-control") };
  }, { path, body, method });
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

function fixtureRows(sql, ...ids) {
  for (const id of ids) assert.match(id, /^[0-9a-f-]{36}$/i);
  const query = sql.replace(/\$(\d+)/g, (_, n) => {
    assert.ok(ids[Number(n) - 1]);
    return "'" + ids[Number(n) - 1] + "'";
  });
  return JSON.parse(execFileSync("docker", ["exec", "-i", "supabase_db_kocteau", "psql", "-X", "-qAt",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"], {
    input: "select coalesce(json_agg(q), '[]') from (" + query + ") q;",
    encoding: "utf8",
  }));
}

async function uiMutation(page, path, method, action) {
  const [response] = await Promise.all([
    page.waitForResponse((res) => new URL(res.url()).pathname === path &&
      res.request().method() === method, { timeout: 20000 }),
    action(),
  ]);
  assert.equal(response.status(), 200, method + " " + path + " failed");
  return await response.json();
}

async function assertReviewRow(reviewId, expected) {
  const { data, error } = await admin.from("reviews")
    .select("id,entity_id,author_id,title,body,rating")
    .eq("id", reviewId).single();
  assert.ifError(error);
  for (const [key, value] of Object.entries(expected)) assert.deepEqual(data[key], value, key);
}

async function showReview(page, reviewId) {
  await page.goto(appUrl + "/review/" + reviewId);
  assert.match(new URL(page.url()).pathname, /^\/reviews\//, "canonical review redirect");
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),
    "https://kocteau.com" + new URL(page.url()).pathname);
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
  if (runtime === "next") await build();
  const runtimeArgs = runtime === "next" ?
    [nextBin, "start", "-H", "127.0.0.1", "-p", "3000"] : [runtimeLauncher];
  app = spawn(process.execPath, runtimeArgs, {
    cwd: webRoot, env, stdio: "inherit", detached: true,
  });
  await waitForApp();
  browser = await browserType.launch();

  const guest = await context();
  const guestPage = await guest.newPage();
  await guestPage.goto(appUrl + "/login");
  assert.equal((await request(guestPage, "/api/reviews", review)).status, 401);
  await guestPage.goto(appUrl + "/studio/starter");
  assert.equal(new URL(guestPage.url()).pathname, "/login");
  await guest.close();
  console.log("PASS guest write and Studio denied");

  // Real OTP starts an incomplete profile. Complete the existing profile UI,
  // without choosing taste tags, and preserve an intentional internal return.
  const aContext = await context();
  const aPage = await aContext.newPage();
  await aPage.goto(appUrl + "/login?next=%2Fsearch");
  const a = await signIn(ordinary, { ctx: aContext, page: aPage });
  await a.page.waitForURL((url) => url.pathname === "/onboarding");
  assert.equal(new URL(a.page.url()).searchParams.get("next"), "/search");
  // The isolated profile document, like login, must hydrate before form input.
  // Use real keyboard events rather than a pre-hydration input fill in WebKit.
  await a.page.waitForLoadState("networkidle", { timeout: 15000 });
  const nameInput = a.page.getByPlaceholder("Fran Cocteau", { exact: true });
  await nameInput.click();
  await nameInput.pressSequentially("K1 fixture listener", { delay: 25 });
  assert.equal(await nameInput.inputValue(), "K1 fixture listener");
  await a.page.getByRole("button", { name: "Continue", exact: true }).click();
  const handleInput = a.page.getByPlaceholder("fran_cocteau", { exact: true });
  await handleInput.fill(ordinary.username);
  await a.page.getByRole("button", { name: "Continue", exact: true }).click();
  await a.page.getByText("Choose a profile image.", { exact: true }).waitFor();
  await a.page.getByRole("button", { name: "Continue", exact: true }).click();
  await a.page.getByText("Write a short taste note.", { exact: true }).waitFor();
  await a.page.getByRole("button", { name: "Continue", exact: true }).click();
  await a.page.waitForURL((url) => url.pathname === "/search", { timeout: 30000 });
  // Read fixture state through the existing disposable DB owner helper.
  // service_role deliberately has no direct SELECT grant on profiles.
  const [newProfile] = fixtureRows("select username,onboarded,taste_onboarded from public.profiles where id=$1", ordinary.id);
  assert.deepEqual(newProfile, { username: ordinary.username, onboarded: true, taste_onboarded: false });
  const [tags] = fixtureRows("select count(*)::int as count from public.user_preference_tags where user_id=$1", ordinary.id);
  assert.equal(tags.count, 0, "Skipping taste must not fabricate preferences");
  await a.page.goto(appUrl + "/onboarding/taste?next=%2Fsearch");
  await a.page.waitForURL((url) => url.pathname === "/search");
  assert.equal((await request(a.page, "/api/feed?view=for-you")).status, 200);
  console.log("PASS real OTP and profile completion without taste: next preserved, zero tags, legacy redirect and Feed 200");

  const beforeCold = providerCount(trackId);
  const first = await request(a.page, "/api/reviews", { ...review, actor: curator.id });
  assert.equal(first.status, 200, "cold review failed: " + first.status + " " + first.json?.code);
  const entityId = first.json?.entityId;
  assert.ok(entityId && first.json?.reviewId, "committed identity missing");
  assert.equal(providerCount(trackId) - beforeCold, 1, "cold requires one verified provider transport");
  assert.deepEqual(await entityById(entityId), { id: entityId, title: fixtureTitle(trackId) });
  console.log("PASS cold review: actual PostgREST, verified provider metadata and stable UUID");
  const cutover = process.env.KOCTEAU_CUTOVER_SCRIPT;
  if (cutover) {
    assert.equal(resolve(cutover), cutover, "cutover script must use an absolute path");
    await showReview(a.page, first.json.reviewId);
    execFileSync("bash", [cutover, "gate"], { cwd: webRoot, stdio: "inherit", timeout: 120000 });
    await showReview(a.page, first.json.reviewId);
    await assertReviewRow(first.json.reviewId, { entity_id: entityId, author_id: ordinary.id });
    console.log("PASS compatible runtime wrote before gate; gate applied in same runtime");
  }

  // Create a separate entity through the actual write path. It is not a review
  // yet, so recovering an anonymous draft does not interfere with duplicate tests.
  const preparedDraft = await request(a.page, "/api/entities/library", {
    entity: { provider: "deezer", provider_id: draftId, type: "track", title: "Draft fixture" },
    active: true, itemType: "library",
  });
  assert.equal(preparedDraft.status, 200);
  const draftEntityId = preparedDraft.json.entityId;
  const bContext = await context();
  const draftPage = await bContext.newPage();
  await draftPage.goto(appUrl + "/track/" + draftEntityId);
  assert.match(new URL(draftPage.url()).pathname, /^\/tracks\//);
  await draftPage.getByRole("button", { name: "Review track", exact: true }).click();
  const draftTitle = "K1 anonymous draft", draftBody = "Draft survives real OTP session";
  await draftPage.locator("#review-title").fill(draftTitle);
  await draftPage.locator("#review-body").fill(draftBody);
  await draftPage.getByRole("radio", { name: "4 stars", exact: true }).press("Space");
  await draftPage.getByRole("button", { name: "Publish", exact: true }).click();
  await draftPage.waitForURL((url) => url.pathname === "/login");
  const draftBefore = await draftPage.evaluate(() => JSON.parse(localStorage.getItem("kocteau:pending-review-draft")));
  assert.equal(draftBefore.title, draftTitle);
  assert.equal(draftBefore.body, draftBody);
  assert.equal(draftBefore.rating, 4);
  assert.equal(draftBefore.selection.entity_id, draftEntityId);
  const b = await signIn(curator, { ctx: bContext, page: draftPage });
  await b.page.locator("#review-title").waitFor({ state: "visible" });
  assert.equal(await b.page.locator("#review-title").inputValue(), draftTitle);
  assert.equal(await b.page.locator("#review-body").inputValue(), draftBody);
  const draftPublished = await uiMutation(b.page, "/api/reviews", "POST", () =>
    b.page.getByRole("button", { name: "Publish", exact: true }).click());
  await b.page.waitForFunction(() => !localStorage.getItem("kocteau:pending-review-draft"));
  await assertReviewRow(draftPublished.reviewId, { entity_id: draftEntityId, author_id: curator.id,
    title: draftTitle, body: draftBody, rating: 4 });
  assert.notEqual(await sessionToken(a.ctx), await sessionToken(b.ctx), "sessions must differ");
  console.log("PASS two isolated real OTP sessions; guest draft restored after OTP, preserved identity and cleared after commit");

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
  // Exercise the old deployed RPC shapes with the real listener access token.
  // The inference RPC deliberately returns zero; sync remains denied. Neither
  // may mutate any existing global tags, even with a valid canonical UUID.
  const rpcHeaders = { apikey: publicKey, Authorization: "Bearer " + token, "Content-Type": "application/json" };
  const tagsBefore = fixtureRows("select tag_id, source, weight from public.entity_preference_tags where entity_id=$1 order by tag_id", entityId);
  const legacyInfer = await fetch(supabaseUrl + "/rest/v1/rpc/infer_entity_preference_tags_from_user", {
    method: "POST", headers: rpcHeaders, body: JSON.stringify({ p_entity_id: entityId, p_signal_weight: 99 }),
  });
  assert.equal(legacyInfer.status, 200);
  assert.equal(await legacyInfer.json(), 0);
  const legacySync = await fetch(supabaseUrl + "/rest/v1/rpc/sync_entity_tags_from_starter_track", {
    method: "POST", headers: rpcHeaders,
    body: JSON.stringify({ p_entity_id: entityId, p_provider: "deezer", p_provider_id: trackId, p_type: "track", p_signal_weight: 99 }),
  });
  assert.ok([401, 403].includes(legacySync.status), "legacy sync must fail closed");
  assert.deepEqual(fixtureRows("select tag_id, source, weight from public.entity_preference_tags where entity_id=$1 order by tag_id", entityId), tagsBefore);

  // The gate changes writes, not the existing private read contracts. Repeat
  // reads in two sessions to avoid mistaking a shared cache for user state.
  for (const page of [a.page, b.page]) {
    for (const path of ["/api/feed?view=for-you", "/api/starter/rail?surface=home&context=signal-gate&limit=4"]) {
      const read = await request(page, path);
      assert.equal(read.status, 200);
      assert.match(read.cacheControl, /private.*no-store/);
      assert.ok(Array.isArray(path.includes("feed") ? read.json?.feed : read.json?.tracks));
    }
  }
  const libraryPath = "/api/entities/library?providerId=" + trackId;
  const listenerLibrary = await request(a.page, libraryPath);
  const curatorLibrary = await request(b.page, libraryPath);
  assert.equal(listenerLibrary.status, 200);
  assert.equal(curatorLibrary.status, 200);
  assert.equal(listenerLibrary.json.saved, false);
  assert.equal(curatorLibrary.json.saved, true);
  for (const read of [listenerLibrary, curatorLibrary]) assert.match(read.cacheControl, /private.*no-store/);
  console.log("PASS legacy tag RPCs fail closed with real OTP; For You, Starter and Library reads remain private and isolated");
  // Seed only the disposable owner database to make the existing 8-item
  // cursor cross a page boundary. No fake activity reaches a hosted project.
  assert.match(curator.id, /^[0-9a-f-]{36}$/i);
  execFileSync("docker", ["exec", "-i", "supabase_db_kocteau", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], {
    input: `
      WITH inserted AS (
        INSERT INTO public.entities(provider,provider_id,type,title,artist_name)
        SELECT 'deezer', (992001000+i)::text, 'track', 'Cursor fixture '||i, 'Cursor fixture artist'
        FROM generate_series(1,10) i RETURNING id
      )
      INSERT INTO public.reviews(author_id,entity_id,rating,title)
      SELECT '${curator.id}',id,4,'Pagination fixture' FROM inserted;
    `, stdio: ["pipe", "pipe", "pipe"],
  });
  const firstFeed = await request(a.page, "/api/feed?view=for-you");
  assert.equal(firstFeed.status, 200);
  assert.equal(firstFeed.json.feed.length, 8);
  assert.ok(firstFeed.json.nextCursor, "expected a second page of synthetic reviews");
  const secondFeed = await request(a.page, "/api/feed?view=for-you&cursor=" + encodeURIComponent(firstFeed.json.nextCursor));
  assert.equal(secondFeed.status, 200);
  assert.ok(secondFeed.json.feed.length > 0);
  const paged = [...firstFeed.json.feed, ...secondFeed.json.feed].map(row => row.id);
  assert.equal(new Set(paged).size, paged.length, "For You pages repeated a review");
  assert.match(secondFeed.cacheControl, /private.*no-store/);
  const repeatedFeed = await request(a.page, "/api/feed?view=for-you");
  assert.deepEqual(repeatedFeed.json.feed.map(row => row.id), firstFeed.json.feed.map(row => row.id));
  console.log("PASS real For You pagination and warm private read after signal read quarantine");



  assert.equal((await a.page.goto(appUrl + "/studio/starter")).status(), 404);
  assert.equal((await request(a.page, "/api/starter/research", { provider_id: researchId })).status, 403);
  const studioPage = await b.page.goto(appUrl + "/studio/starter");
  assert.equal(studioPage.status(), 200);
  assert.match(await b.page.locator('meta[name="robots"]').getAttribute("content"), /noindex/);
  const recordingReadsBefore = providerReads.filter(path => path === "/ws/2/recording").length;
  const research = await request(b.page, "/api/starter/research", { provider_id: researchId });
  assert.ok([200, 202].includes(research.status), "curator materialization failed: " + research.status);
  const studioEntity = await admin.from("entities").select("id,title")
    .eq("provider", "deezer").eq("type", "track").eq("provider_id", researchId).single();
  assert.ifError(studioEntity.error);
  assert.equal(studioEntity.data.title, fixtureTitle(researchId));
  console.log("PASS real Studio role separation and catalog materialization");
  let exactJob;
  for (let attempt = 0; attempt < 80; attempt++) {
    const { data, error } = await admin.from("catalog_enrichment_jobs").select("id,status")
      .eq("target_type", "entity").eq("target_id", studioEntity.data.id).single();
    assert.ifError(error);
    if (["complete", "failed"].includes(data.status)) { exactJob = data; break; }
    await delay(250);
  }
  assert.equal(exactJob?.status, "complete", "exact recording fixture must complete background enrichment");
  const exactEvidence = await admin.from("catalog_source_observations").select("status,source_entity_id,lookup,facts")
    .eq("job_id", exactJob.id).eq("source", "musicbrainz").eq("source_entity_type", "recording").single();
  assert.ifError(exactEvidence.error);
  assert.equal(exactEvidence.data.status, "resolved");
  assert.equal(exactEvidence.data.source_entity_id, exactRecordingId);
  assert.deepEqual(exactEvidence.data.lookup.recordingIdentity, { isrc: exactIsrc, durationSeconds: 180, creditNames: ["K1 synthetic artist", "K1 synthetic collaborator"] });
  assert.equal(exactEvidence.data.facts.matched_isrc, exactIsrc);
  assert.deepEqual(exactEvidence.data.facts.matched_credit_names, ["K1 synthetic artist", "K1 synthetic collaborator"]);
  const providerCredit = await admin.from("catalog_source_observations").select("facts")
    .eq("job_id", exactJob.id).eq("source", "deezer").eq("source_entity_type", "track").single();
  assert.ifError(providerCredit.error);
  assert.deepEqual(providerCredit.data.facts.contributor_ids, [artistId, "991000009"]);
  assert.deepEqual(providerCredit.data.facts.contributor_roles, ["Main", "Main"]);
  assert.deepEqual(providerCredit.data.facts.contributor_names, ["K1 synthetic artist", "K1 synthetic collaborator"]);
  assert.equal(exactEvidence.data.facts.matched_duration_seconds, 181.2);
  const exactProjection = await admin.from("entities").select("musicbrainz_recording_id").eq("id", studioEntity.data.id).single();
  assert.ifError(exactProjection.error);
  assert.equal(exactProjection.data.musicbrainz_recording_id, exactRecordingId);
  assert.equal(providerReads.filter(path => path === "/ws/2/recording").length - recordingReadsBefore, 1);
  console.log("PASS exact recording evidence and projection via one isolated MusicBrainz request");
  const beforeTruncation = providerReads.filter(path => path === "/ws/2/recording").length;
  const truncatedResearch = await request(b.page, "/api/starter/research", { provider_id: truncatedTrackId });
  assert.ok([200, 202].includes(truncatedResearch.status));
  const truncatedEntity = await admin.from("entities").select("id")
    .eq("provider", "deezer").eq("type", "track").eq("provider_id", truncatedTrackId).single();
  assert.ifError(truncatedEntity.error);
  let truncatedJob;
  for (let attempt = 0; attempt < 80; attempt++) {
    const { data, error } = await admin.from("catalog_enrichment_jobs").select("id,status")
      .eq("target_type", "entity").eq("target_id", truncatedEntity.data.id).single();
    assert.ifError(error);
    if (["complete", "failed"].includes(data.status)) { truncatedJob = data; break; }
    await delay(250);
  }
  assert.equal(truncatedJob?.status, "complete", "truncated search must finish without another lookup");
  const truncatedEvidence = await admin.from("catalog_source_observations").select("status,source_entity_id,facts")
    .eq("job_id", truncatedJob.id).eq("source", "musicbrainz").eq("source_entity_type", "recording").single();
  assert.ifError(truncatedEvidence.error);
  assert.equal(truncatedEvidence.data.status, "no_match");
  assert.equal(truncatedEvidence.data.source_entity_id, null);
  assert.deepEqual(truncatedEvidence.data.facts, {});
  const truncatedProjection = await admin.from("entities").select("musicbrainz_recording_id")
    .eq("id", truncatedEntity.data.id).single();
  assert.ifError(truncatedProjection.error);
  assert.equal(truncatedProjection.data.musicbrainz_recording_id, null);
  assert.equal(providerReads.filter(path => path === "/ws/2/recording").length - beforeTruncation, 1);
  console.log("PASS truncated search abstains without projection or extra upstream request");


  // Test retirement with stored, current deterministic evidence. Seed a
  // separate disposable row so the actual background research job above
  // cannot race fixture preparation. No live catalog, model or user data.
  const retirementTrackId = "991000007";
  const retirementEntity = randomUUID(), retirementJob = randomUUID(), observationId = randomUUID(), historyId = randomUUID();
  const lookup = JSON.stringify({ provider: "deezer", providerId: retirementTrackId, type: "track",
    title: fixtureTitle(retirementTrackId), artistName: "K1 synthetic artist", researchVersion: 2 });
  execFileSync("docker", ["exec", "-i", "supabase_db_kocteau", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], {
    input: `
      begin;
      insert into public.entities(id,provider,provider_id,type,title,artist_name)
        values ('${retirementEntity}','deezer','${retirementTrackId}','track','${fixtureTitle(retirementTrackId)}','K1 synthetic artist');
      -- The entity trigger enqueues a job. Reconcile that disposable row
      -- before other sessions can see it, rather than creating a duplicate.
      insert into public.catalog_enrichment_jobs(id,target_type,target_id,status)
        values ('${retirementJob}','entity','${retirementEntity}','complete')
        on conflict(target_type,target_id) do update set id=excluded.id,status=excluded.status;
      insert into public.catalog_source_observations(id,job_id,source,source_entity_type,source_entity_id,status,lookup,facts)
        values ('${observationId}','${retirementJob}','deezer','track','${retirementTrackId}','resolved','${lookup}','{"release_date":"2019-01-01"}'),
        (gen_random_uuid(),'${retirementJob}','musicbrainz','recording',null,'no_match','${lookup}','{}');
      insert into public.editorial_proposals(id,entity_id,created_by,input_hash,model,input_snapshot,status,result,finished_at,estimated_max_cost_usd)
        values ('${historyId}','${retirementEntity}','${curator.id}','${historyId.replaceAll("-", "").repeat(2)}','fixture','{}','complete','{}',now(),0);
      insert into public.editorial_proposal_sources values ('${historyId}','${observationId}');
      commit;
    `, stdio: ["pipe", "pipe", "pipe"],
  });
  const historical = fixtureRows("select * from public.editorial_proposals where id=$1", historyId);
  const historicalSources = fixtureRows("select * from public.editorial_proposal_sources where proposal_id=$1", historyId);
  const retirementGuest = await context();
  const retirementGuestPage = await retirementGuest.newPage();
  await retirementGuestPage.goto(appUrl + "/login");
  try {
    for (const page of [retirementGuestPage, a.page, b.page]) {
      const legacy = await page.evaluate(async ({ id, historyId }) => {
        const responses = await Promise.all([
          fetch("/api/starter/proposals?provider_id=" + id),
          fetch("/api/starter/proposals", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ provider_id: id }) }),
          fetch("/api/starter/proposals/" + historyId),
        ]);
        return Promise.all(responses.map(async (response) => ({
          status: response.status, cache: response.headers.get("cache-control"), body: await response.json(),
        })));
      }, { id: retirementTrackId, historyId });
      assert.deepEqual(legacy.map(({ status }) => status), [200, 410, 410]);
      assert.ok(legacy.every(({ cache }) => cache === "private, no-store"));
      assert.deepEqual(legacy[0].body, { proposal: null, available: false, stale: false, needsResearch: false });
      assert.ok(legacy.slice(1).every(({ body }) => Object.keys(body).join() === "error"));
    }
  } finally { await retirementGuest.close(); }
  const curatorPick = {
    provider: "deezer", provider_id: retirementTrackId, type: "track", title: fixtureTitle(retirementTrackId),
    artist_name: "K1 synthetic artist", is_featured: true, is_active: true, tag_ids: [],
    collection_slug: "starter-picks",
  };
  assert.equal((await request(a.page, "/api/starter/tracks", curatorPick)).status, 403);
  assert.equal((await request(b.page, "/api/starter/tracks", curatorPick)).status, 200);
  const researchReady = await request(b.page, "/api/starter/research?provider_id=" + retirementTrackId);
  assert.equal(researchReady.status, 200);
  assert.equal(researchReady.json.job.status, "complete");
  assert.ok(researchReady.json.proposal.signals.length > 0);
  const proposalRequests = [], researchRequests = [];
  const countStudioRequests = (req) => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith("/api/starter/proposals")) proposalRequests.push(path);
    if (path === "/api/starter/research") researchRequests.push(req.method());
  };
  b.page.on("request", countStudioRequests);
  try {
    await b.page.goto(appUrl + "/studio/starter");
    const curate = b.page.getByRole("button", { name: "Curate " + fixtureTitle(retirementTrackId), exact: true });
    await curate.click();
    const sourcePanel = b.page.getByRole("region", { name: "Catalog research" });
    await sourcePanel.getByText("Signals filled from sources. Adjust anything before saving.", { exact: true }).waitFor();
    await sourcePanel.getByText("Deezer · track", { exact: true }).click();
    await sourcePanel.getByText("2019-01-01", { exact: true }).waitFor();
    assert.equal(await b.page.getByRole("button", { name: "Prepare context", exact: true }).count(), 0);
    await b.page.locator("#starter-editorial-note").fill("Manual curator note, retained without generated context.");
    await uiMutation(b.page, "/api/starter/tracks", "POST", () =>
      b.page.getByRole("button", { name: "Update pick", exact: true }).click());
    const [pick] = fixtureRows("select id,editorial_note from public.starter_tracks where provider_id='991000007' and provider='deezer' and type='track'");
    assert.equal(pick.editorial_note, "Manual curator note, retained without generated context.");
    const storedTags = fixtureRows("select tag_id from public.starter_track_tags where starter_track_id=$1", pick.id);
    assert.deepEqual(storedTags.map(({ tag_id }) => tag_id).sort(), researchReady.json.proposal.signals.map(({ tagId }) => tagId).sort());
    await b.page.goto(appUrl + "/studio/starter");
    await curate.click();
    await sourcePanel.getByText("Saved signals kept. You can edit them below.", { exact: true }).waitFor();
    assert.equal(await b.page.locator("#starter-editorial-note").inputValue(), "Manual curator note, retained without generated context.");
    // The mobile editor uses a drawer (the labelled Esc button is desktop only).
    // Leaving the edit flow by navigation works in both actual browser engines.
    await b.page.goto(appUrl + "/studio/starter");
    assert.ok(researchRequests.includes("GET"), "the editor still inspects stored source evidence");
    assert.equal(proposalRequests.length, 0, "the current editor must not poll or request context");
    assert.deepEqual(fixtureRows("select * from public.editorial_proposals where id=$1", historyId), historical);
    assert.deepEqual(fixtureRows("select * from public.editorial_proposal_sources where proposal_id=$1", historyId), historicalSources);
    assert.equal(fixtureRows("select id from public.editorial_proposals where entity_id=$1", retirementEntity).length, 1);
  } finally {
    b.page.off("request", countStudioRequests);
  }
  console.log("PASS context retirement: legacy unavailable/410, real curator evidence and manual save/reopen, zero context calls, history preserved");

  // Legacy incomplete catalog row is a synthetic DB-owner fixture, not a
  // product bypass. Warm write must preserve it; only explicit Studio research
  // is allowed to invoke the existing enrichment path to repair relations.
  const incompleteUuid = randomUUID();
  const priorRecordingId = randomUUID();
  const priorTitle = "Legacy title " + incompleteId;
  execFileSync("docker", ["exec", "-i", "supabase_db_kocteau", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], {
    input: `insert into public.entities(id,provider,provider_id,type,title,artist_name,
      musicbrainz_recording_id,musicbrainz_match_score,disambiguation,first_release_date,record_type,genres,musicbrainz_synced_at)
      values ('${incompleteUuid}','deezer','${incompleteId}','track','${priorTitle}','K1 synthetic artist',
      '${priorRecordingId}',100,'live','1998','recording',ARRAY['historical'],now());`,
    stdio: ["pipe", "pipe", "pipe"],
  });
  const warmIncomplete = providerCount(incompleteId);
  const incompleteSave = await request(a.page, "/api/entities/library", {
    entity: { provider: "deezer", provider_id: incompleteId, type: "track", title: "Untrusted browser name" },
    active: true, itemType: "library",
  });
  assert.equal(incompleteSave.status, 200);
  assert.equal(incompleteSave.json.entityId, incompleteUuid);
  assert.equal(providerCount(incompleteId), warmIncomplete, "incomplete warm write must not fetch provider");
  const beforeAbstention = providerReads.filter(path => path === "/ws/2/recording").length;
  const repair = await request(b.page, "/api/starter/research", { provider_id: incompleteId });
  assert.ok([200, 202].includes(repair.status));
  let repaired = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const result = await admin.from("entities").select("id,artist_id,parent_album_id,title").eq("id", incompleteUuid).single();
    assert.ifError(result.error);
    if (result.data.artist_id && result.data.parent_album_id) { repaired = result.data; break; }
    await delay(250);
  }
  assert.ok(repaired, "Studio research did not repair legacy relation through existing enrichment path");
  assert.equal(repaired.id, incompleteUuid);
  assert.equal(repaired.title, fixtureTitle(incompleteId));
  let history;
  for (let attempt = 0; attempt < 60; attempt++) {
    history = await admin.from("catalog_enrichment_jobs").select("id,status")
      .eq("target_type", "entity").eq("target_id", incompleteUuid).single();
    assert.ifError(history.error);
    if (["complete", "failed"].includes(history.data.status)) break;
    await delay(250);
  }
  assert.equal(history?.data.status, "complete");
  const abstention = await admin.from("catalog_source_observations").select("status,lookup,facts")
    .eq("job_id", history.data.id).eq("source", "musicbrainz").eq("source_entity_type", "recording").single();
  assert.ifError(abstention.error);
  assert.equal(abstention.data.status, "no_match");
  assert.deepEqual(abstention.data.lookup.recordingIdentity, { isrc: null, durationSeconds: 180 });
  assert.deepEqual(abstention.data.facts, {});
  assert.equal(providerReads.filter(path => path === "/ws/2/recording").length, beforeAbstention);
  console.log("PASS insufficient recording identity abstains without a MusicBrainz request");
  const evidence = await admin.from("catalog_source_observations")
    .select("lookup,facts,status").eq("job_id", history.data.id)
    .eq("source", "deezer").eq("source_entity_type", "track");
  assert.ifError(evidence.error);
  const snapshot = evidence.data.find((row) => row.lookup.priorProjection?.recordingId === priorRecordingId);
  assert.ok(snapshot, "legacy projection must be preserved before hydration resets metadata");
  assert.equal(snapshot.lookup.title, priorTitle);
  assert.equal(snapshot.lookup.priorProjection.authority, "unverified-previous-projection");
  assert.equal(snapshot.lookup.priorProjection.disambiguation, "live");
  assert.deepEqual(snapshot.lookup.priorProjection.genres, ["historical"]);
  assert.equal("priorProjection" in snapshot.facts, false);
  const newProjection = await admin.from("entities")
    .select("musicbrainz_recording_id,genres,updated_at").eq("id", incompleteUuid).single();
  assert.ifError(newProjection.error);
  assert.equal(newProjection.data.musicbrainz_recording_id, null);
  assert.deepEqual(newProjection.data.genres, []);
  console.log("PASS pre-hydration snapshot retains prior unverified recording without promoting it");
  const retained = await admin.from("entity_library_items").select("entity_id").eq("entity_id", incompleteUuid).eq("user_id", ordinary.id);
  assert.ifError(retained.error); assert.deepEqual(retained.data, [{ entity_id: incompleteUuid }]);
  console.log("PASS incomplete legacy row: warm save preserves UUID without provider; existing explicit Studio research repairs relations and preserves association");

  // An identity update from a different actor after the worker reads its row
  // must win over the stale external response. Gate uses real PostgREST and
  // leaves the claimed job retryable rather than acknowledging a stale write.
  const raceUuid = randomUUID(), raceRecording = randomUUID();
  const raceInitialTitle = "Race legacy title", raceNewTitle = "Race corrected title";
  execFileSync("docker", ["exec", "-i", "supabase_db_kocteau", "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], {
    input: `insert into public.entities(id,provider,provider_id,type,title,artist_name,
      musicbrainz_recording_id,musicbrainz_match_score,genres)
      values ('${raceUuid}','deezer','${raceTrackId}','track','${raceInitialTitle}','K1 synthetic artist',
      '${raceRecording}',100,ARRAY['historical']);`,
    stdio: ["pipe", "pipe", "pipe"],
  });
  beforeRaceResponse = async () => {
    const change = await admin.from("entities").update({ title: raceNewTitle }).eq("id", raceUuid).select("id").single();
    assert.ifError(change.error);
  };
  const raceResearch = await request(b.page, "/api/starter/research", { provider_id: raceTrackId });
  assert.ok([200, 202].includes(raceResearch.status));
  let raceJob;
  for (let attempt = 0; attempt < 60; attempt++) {
    const result = await admin.from("catalog_enrichment_jobs").select("id,status,attempts")
      .eq("target_type", "entity").eq("target_id", raceUuid).single();
    assert.ifError(result.error);
    if (["failed", "complete"].includes(result.data.status)) { raceJob = result.data; break; }
    await delay(250);
  }
  assert.equal(raceJob?.status, "failed", "stale hydration must retry, not commit");
  assert.equal(beforeRaceResponse, undefined);
  const raceCurrent = await admin.from("entities").select("title,musicbrainz_recording_id").eq("id", raceUuid).single();
  assert.ifError(raceCurrent.error);
  assert.equal(raceCurrent.data.title, raceNewTitle);
  assert.equal(raceCurrent.data.musicbrainz_recording_id, null);
  const raceEvidence = await admin.from("catalog_source_observations").select("lookup,facts")
    .eq("job_id", raceJob.id).eq("source", "deezer").eq("source_entity_type", "track");
  assert.ifError(raceEvidence.error);
  assert.ok(raceEvidence.data.some((row) => row.lookup.priorProjection?.recordingId === raceRecording),
    "original local evidence survives the concurrent correction");
  console.log("PASS concurrent identity correction wins over stale provider response, prior evidence preserved and job retryable");

  const originalReviewId = first.json.reviewId;
  const reviewApi = "/api/reviews/" + originalReviewId;
  const edited = { review_title: "K1 revised review", review_body: "Original identity, new text", rating: 3.5 };
  await showReview(b.page, originalReviewId); // prime the canonical public review in a different session
  await b.page.getByText(review.review_title, { exact: true }).first().waitFor();
  assert.equal((await request(b.page, reviewApi, edited, "PATCH")).status, 403);
  assert.equal((await request(b.page, reviewApi, undefined, "DELETE")).status, 403);

  await a.page.goto(appUrl + "/track/" + entityId);
  await a.page.getByRole("button", { name: "Edit review", exact: true }).click();
  assert.equal(await a.page.locator("#review-title").inputValue(), review.review_title);
  await a.page.locator("#review-title").fill(edited.review_title);
  await a.page.locator("#review-body").fill(edited.review_body);
  await a.page.getByRole("radio", { name: "4 stars", exact: true }).press("Space");
  await a.page.getByRole("radio", { name: "4 stars", exact: true }).press("ArrowLeft");
  await uiMutation(a.page, reviewApi, "PATCH", () => a.page.getByRole("button", { name: "Save", exact: true }).click());
  await assertReviewRow(originalReviewId, { id: originalReviewId, entity_id: entityId, author_id: ordinary.id,
    title: edited.review_title, body: edited.review_body, rating: edited.rating });
  await b.page.reload();
  await b.page.getByText(edited.review_title, { exact: true }).first().waitFor();
  console.log("PASS cross-session canonical invalidation after UI edit; identity preserved; non-owner edit/delete denied");

  const likeButton = b.page.getByRole("button", { name: "Like this review", exact: true }).first();
  const liked = await uiMutation(b.page, reviewApi + "/like", "POST", () => likeButton.click());
  assert.equal(liked.liked, true);
  await b.page.getByRole("button", { name: "Unlike this review", exact: true }).first().waitFor();
  const likes = fixtureRows("select user_id from public.review_likes where review_id=$1", originalReviewId);
  assert.deepEqual(likes, [{ user_id: curator.id }]);
  await showReview(a.page, originalReviewId);
  await a.page.getByRole("button", { name: "Like this review", exact: true }).first().waitFor();

  // Mobile details use the real comment dock; the desktop inline composer is hidden.
  const commentDock = b.page.getByRole("navigation", { name: "Comment controls", exact: true });
  const commentInput = commentDock.getByLabel("Add a comment to this review", { exact: true });
  try {
    await commentInput.waitFor({ state: "visible", timeout: 10000 });
  } catch (error) {
    console.log("CATALOG_COMMENT_DOM", await b.page.evaluate(() => ({
      pathname: location.pathname,
      viewport: innerWidth,
      mobile: matchMedia("(max-width: 767px)").matches,
      dock: document.querySelectorAll('nav[aria-label="Comment controls"]').length,
      input: document.querySelectorAll('input[placeholder="Add a comment…"]').length,
      desktopComposer: Boolean(document.querySelector("#review-reply-composer")),
      contextualActions: document.querySelectorAll('button[aria-label="Review actions"]').length,
    })));
    throw error;
  }
  await commentInput.fill("K1 curator comment");
  const comment = await uiMutation(b.page, reviewApi + "/comments", "POST", () =>
    commentDock.getByRole("button", { name: "Post comment", exact: true }).click());
  assert.equal(comment.comment.author_id, curator.id);
  assert.equal(comment.commentsCount, 1);
  await a.page.reload();
  await a.page.getByText("K1 curator comment", { exact: true }).first().waitFor();
  const others = await request(a.page, reviewApi + "/comments");
  assert.equal(others.json.comments.find((item) => item.id === comment.comment.id).is_owner, false);
  const own = await request(b.page, reviewApi + "/comments");
  assert.equal(own.json.comments.find((item) => item.id === comment.comment.id).is_owner, true);
  console.log("PASS real mobile comment and like, cross-session reads and ownership");

  const profileResponse = await b.page.goto(appUrl + "/u/" + ordinary.username);
  assert.equal(profileResponse?.status(), 200, "valid fixture profile route must render");
  const followButton = b.page.getByRole("button", { name: "Follow profile", exact: true });
  await followButton.waitFor({ state: "visible", timeout: 10000 });
  const follow = await uiMutation(b.page, "/api/profiles/" + ordinary.id + "/follow", "POST", () => followButton.click());
  assert.equal(follow.following, true);
  assert.equal(follow.followerId, curator.id);
  assert.equal(follow.followingId, ordinary.id);
  const follows = fixtureRows("select follower_id,following_id from public.profile_follows where follower_id=$1 and following_id=$2", curator.id, ordinary.id);
  assert.deepEqual(follows, [{ follower_id: curator.id, following_id: ordinary.id }]);
  await b.page.getByRole("button", { name: "Unfollow profile", exact: true }).waitFor();
  console.log("PASS real browser like/comment/follow, persisted actor isolation and cross-session reads");

  await showReview(a.page, originalReviewId);
  await a.page.getByRole("button", { name: "Review actions", exact: true }).first().click();
  await a.page.getByRole("button", { name: "Delete review", exact: true }).click();
  await uiMutation(a.page, reviewApi, "DELETE", () =>
    a.page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click());
  const deleted = await admin.from("reviews").select("id").eq("id", originalReviewId);
  assert.ifError(deleted.error); assert.equal(deleted.data.length, 0);
  const legacy = await b.page.goto(appUrl + "/review/" + originalReviewId);
  assert.equal(legacy.status(), 404, "deleted canonical review must disappear across sessions");
  assert.deepEqual(await entityById(entityId), { id: entityId, title: fixtureTitle(trackId) });
  const survivors = await admin.from("reviews").select("author_id").eq("entity_id", entityId);
  assert.ifError(survivors.error); assert.deepEqual(survivors.data, [{ author_id: curator.id }]);
  console.log("PASS UI delete invalidates public review; unrelated review and catalog UUID remain");

  // Log out using the actual UI. The second session was independently issued
  // through OTP and remains active. Transfer only its app-origin session cookie
  // to this context to exercise account switch without issuing a third email.
  await a.page.setViewportSize({ width: 1280, height: 900 });
  await a.page.goto(appUrl + "/track/" + draftEntityId);
  // Scope to the desktop profile trigger; a collapsed sidebar may hide text.
  const profileMenu = a.page.locator('[data-sidebar="footer"] button[data-sidebar="menu-button"][aria-haspopup="menu"]');
  await profileMenu.click();
  await a.page.getByRole("menuitem", { name: "Log out" }).click();
  await Promise.all([
    a.page.waitForURL((url) => url.pathname === "/login"),
    a.page.getByRole("alertdialog").getByRole("button", { name: "Log out", exact: true }).click(),
  ]);
  assert.ok(!(await a.ctx.cookies()).some((cookie) => /-auth-token(?:\.\d+)?$/.test(cookie.name)));
  assert.equal((await request(a.page, "/api/reviews", review)).status, 401);
  await a.page.goto(appUrl + "/track/" + draftEntityId);
  await a.page.getByRole("button", { name: "Review track", exact: true }).waitFor();
  assert.equal(await a.page.getByRole("button", { name: "Edit review", exact: true }).count(), 0);
  const issuedCookies = (await b.ctx.cookies()).filter((cookie) => /-auth-token(?:\.\d+)?$/.test(cookie.name));
  await a.ctx.addCookies(issuedCookies);
  await a.page.reload();
  await a.page.getByRole("button", { name: "Edit review", exact: true }).waitFor();
  await a.page.getByRole("button", { name: "Edit review", exact: true }).click();
  assert.equal(await a.page.locator("#review-title").inputValue(), draftTitle);
  assert.equal(await a.page.locator("#review-body").inputValue(), draftBody);
  console.log("PASS actual logout; controlled switch to the independently OTP-issued session; no stale prior-account editor state");

  console.log("CATALOG_INTEGRATION_PASS: local Supabase Auth/PostgREST/PostgreSQL, real " + browserName + ", runtime " + runtime + ", synthetic provider; no hosted credentials or commercial traffic");
} catch (error) {
  for (const ctx of browser?.contexts() ?? []) {
    for (const page of ctx.pages()) {
      try {
        console.log("CATALOG_FAILURE_DOM", await page.evaluate(() => ({
          pathname: location.pathname,
          width: innerWidth,
          mobile: matchMedia("(max-width: 767px)").matches,
          commentDock: Boolean(document.querySelector('nav[aria-label="Comment controls"]')),
          commentInput: Boolean(document.querySelector('input[placeholder="Add a comment…"]')),
          reviewActions: [...document.querySelectorAll('button[aria-label="Review actions"]')].filter((node) => node.getClientRects().length).length,
          profileTrigger: document.querySelectorAll('[data-sidebar="footer"] button[data-sidebar="menu-button"][aria-haspopup="menu"]').length,
          editor: Boolean(document.querySelector("#review-title")),
          onboardingHeading: location.pathname === "/onboarding" ? document.querySelector("h1")?.textContent ?? null : null,
          onboardingInvalid: location.pathname === "/onboarding" ? document.querySelectorAll('[aria-invalid="true"]').length : 0,
        })));
      } catch { /* closed or navigating fixture page */ }
    }
  }
  throw error;
} finally {
  await browser?.close();
  if (app) {
    try { process.kill(-app.pid, "SIGTERM"); } catch { /* already exited */ }
    if (app.exitCode === null) await Promise.race([new Promise((done) => app.once("exit", done)), delay(5000)]);
    if (app.exitCode === null) try { process.kill(-app.pid, "SIGKILL"); } catch { /* already exited */ }
  }
  provider.closeAllConnections();
  await new Promise((done) => provider.close(done));
}
