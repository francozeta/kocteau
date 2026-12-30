import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { startJourneyFixture } from "./fixtures/journey-tracing-upstreams.mjs";

// The existing isolated production Worker runner owns all outbound requests.
// No real account or catalog mutations; no external browser requests.
const web = resolve(import.meta.dirname, "../..");
const root = resolve(web, "../..");
const base = "http://localhost:3000";
const fixture = await startJourneyFixture({ starterDelayMs: 1000 });
fixture.state.starterTracks = Array.from({ length: 20 }, (_, index) => ({
  id: `${String(index + 1).padStart(8, "0")}-1234-4000-8000-000000000001`,
  provider: "deezer", provider_id: String(1000 + index), type: "track",
  title: `Fixture track ${index}`, artist_name: `Fixture artist ${index}`,
  cover_url: `https://cdn-images.dzcdn.net/__kocteau_fixture__/cover-${index}.png`, deezer_url: null,
  prompt: null, editorial_note: null, is_featured: false,
  sort_order: index, created_at: "2026-10-25T00:00:00Z",
}));
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(?:CI|PNPM_HOME|PATH|HOME|LD_LIBRARY_PATH|PLAYWRIGHT_BROWSERS_PATH|KOCTEAU_PLAYWRIGHT_MODULE|GALLERY_BROWSER|GALLERY_CHROMIUM_EXECUTABLE|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS|HTTP_PROXY|HTTPS_PROXY|ALL_PROXY|NO_PROXY|npm_config_store_dir)$/.test(key))),
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "isolated-fixture-key",
  SUPABASE_SECRET_KEY: "isolated-fixture-service-only",
  NEXT_PUBLIC_SITE_URL: base, NEXT_PUBLIC_SENTRY_DSN: "",
  NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: "0", NEXT_TELEMETRY_DISABLED: "1",
  GALLERY_URL: `${base}/search`,
  GALLERY_EXPECT_LAZY: "1",
  GALLERY_VERIFY_STATIC_OUTLET: "1",
};
let child;
let output = "";
try {
  child = spawn(process.execPath, [resolve(web, "tests/load/fixtures/catalog-integration-vinext.mjs")], {
    cwd: root, env, detached: true, stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => {
    output = (output + chunk).slice(-40_000);
  });
  const deadline = Date.now() + 300_000;
  while (!output.includes("PASS local Vinext production Worker bundle")) {
    if (child.exitCode !== null || Date.now() > deadline) throw new Error(output);
    await delay(200);
  }
  const browser = spawn(process.execPath, [resolve(web, "tests/discovery/verify-seeded-canvas.mjs")], {
    cwd: root, env, stdio: "inherit",
  });
  const code = await new Promise((done, reject) => {
    browser.once("error", reject);
    browser.once("exit", done);
  });
  assert.equal(code, 0, "isolated canvas recovery");
  assert.deepEqual(fixture.state.providerRequests, [], "canvas fixture never contacts Deezer");
  const starterReads = fixture.state.readQueries.filter(q => q.table === "starter_tracks");
  assert.equal(starterReads.filter(q => q.limit === "256").length, 1, "Both viewports reuse one real Search pool fill");
  // The mobile dock can intent-prefetch /home when its Search action changes
  // to Home. That surface owns a separate 72-candidate pool, not Search.
  assert.ok(starterReads.filter(q => q.limit === "72").length <= 1, "At most one Home intent-prefetch pool fill");
  assert.ok(starterReads.every(q => ["256", "72"].includes(q.limit)), "No unexpected starter pool reads");
  console.log(JSON.stringify({actualStarterReads:fixture.state.readQueries.filter(q=>q.table==="starter_tracks"),publicIdentityAuthViolations:fixture.state.publicIdentityAuthViolations,viewerReads:fixture.state.viewerReads,authReads:fixture.state.authReads}));
} finally {
  if (child) try { process.kill(-child.pid, "SIGTERM"); } catch { /* already exited */ }
  await fixture.close();
}
