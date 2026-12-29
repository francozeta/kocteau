import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

// Exercise the committed production Vinext/Cloudflare bundle, not a substitute
// Node server. The local Vite plugin already locks Miniflare/workerd.
const webRoot = resolve(import.meta.dirname, "../../..");
const repositoryRoot = resolve(webRoot, "../..");
const localApi = "http://127.0.0.1:54321";
const localApp = "http://localhost:3000";
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, localApi);
assert.equal(process.env.NEXT_PUBLIC_SITE_URL, localApp);
assert.ok(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_SECRET_KEY);
const cfRequire = createRequire(realpathSync(resolve(webRoot, "node_modules/@cloudflare/vite-plugin/package.json")));
const { Miniflare, convertV4MiniflareOptions, Response: WorkerResponse } = cfRequire("miniflare");
execFileSync("pnpm", ["--filter", "web", "build:vinext"], {
  cwd: repositoryRoot,
  env: process.env,
  stdio: "inherit",
});
const output = resolve(webRoot, ".cloudflare/output/v1/workers/default");
const config = JSON.parse(readFileSync(resolve(output, "worker.config.json"), "utf8"));
assert.equal(config.name, "kocteau");
assert.equal(config.env.NEXT_PUBLIC_SUPABASE_URL.value, localApi);
assert.equal(config.env.NEXT_PUBLIC_SITE_URL.value, localApp);
assert.equal(config.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.value, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const env = Object.entries(config.env);
assert.ok(env.every(([, v]) => ["text", "assets", "kv", "rate-limit"].includes(v.type)), "unexpected binding in isolated build");
const bundle = resolve(output, "bundle");
const bindings = Object.fromEntries(env.filter(([, v]) => v.type === "text").map(([name, v]) => [name, v.value]));
const kvNamespaces = env.filter(([, v]) => v.type === "kv").map(([name]) => name);
const ratelimits = Object.fromEntries(env.filter(([, v]) => v.type === "rate-limit").map(([name, v]) => [name, {
  namespace_id: v.namespace, simple: v.simple,
}]));

// Workerd's own outbound socket is redirected by Miniflare to this allowlist.
// It is not affected by Node's preloader; do not allow fallback network.
async function outbound(request) {
  const url = new URL(request.url);
  let target;
  if (url.origin === localApi) target = url;
  else if (url.origin === "https://api.deezer.com" || url.origin === "https://musicbrainz.org") target = new URL(url.pathname + url.search, "http://127.0.0.1:54327");
  else return new WorkerResponse("Catalog QA blocked outbound service", { status: 503 });
  const headers = url.origin === localApi ? Object.fromEntries(request.headers) : {};
  delete headers.host;
  delete headers["content-length"];
  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
  const response = await fetch(target, { method: request.method, headers, body, redirect: "manual", signal: AbortSignal.timeout(15000) });
  const resultHeaders = Object.fromEntries(response.headers);
  delete resultHeaders["content-encoding"];
  delete resultHeaders["content-length"];
  const resultBody = request.method === "HEAD" || [204, 205, 304].includes(response.status) ? null : await response.arrayBuffer();
  return new WorkerResponse(resultBody, { status: response.status, headers: resultHeaders });
}

const options = convertV4MiniflareOptions({
  host: "127.0.0.1",
  port: 3000,
  compatibilityDate: config.compatibilityDate,
  compatibilityFlags: config.compatibilityFlags,
  name: config.name,
  modulesRoot: bundle,
  modules: [config.manifest.mainModule, ...readdirSync(bundle, { recursive: true }).filter((name) => /\.(?:js|mjs|wasm)$/.test(name) && name !== config.manifest.mainModule)].map((name) => ({
    path: resolve(bundle, name), type: name.endsWith(".wasm") ? "CompiledWasm" : "ESModule",
  })),
  bindings: { ...bindings, SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY },
  kvNamespaces,
  ratelimits,
  assets: {
    directory: resolve(output, "assets"),
    binding: "ASSETS",
    run_worker_first: config.assets.runWorkerFirst,
    assetConfig: { html_handling: "none", not_found_handling: "none" },
  },
  outboundService: outbound,
  telemetry: { enabled: false },
});
// Miniflare v5 needs the same explicit user-Worker flag Vite preview sets.
options.workers[0].config.assets.hasUserWorker = true;
const mf = new Miniflare(options);
try {
  await mf.ready;
  console.log("PASS local Vinext production Worker bundle (Miniflare/workerd, isolated bindings)");
  await new Promise((done) => {
    process.once("SIGINT", done);
    process.once("SIGTERM", done);
  });
} finally {
  await mf.dispose();
}
