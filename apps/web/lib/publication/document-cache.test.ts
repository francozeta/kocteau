import assert from "node:assert/strict";
import test from "node:test";
import { documentTypes, serveDocument } from "./document-cache";

const types = documentTypes([{ href: "/docs/setup" }], [{ href: "/help/terms" }]);
const request = (path = "/docs", init?: RequestInit) => new Request("https://kocteau.com" + path, init);

test("anonymous documents reuse only the current build and preserve Markdown noindex", async () => {
  const entries = new Map<string, Response>();
  const cache = {
    async match(key: Request) { return entries.get(key.url)?.clone(); },
    async put(key: Request, response: Response) { entries.set(key.url, response); },
  };
  let renders = 0;
  const fetch = (version: string) => serveDocument(
    request("/docs/setup/raw", { headers: { "x-forwarded-proto": "https", "accept-language": "es" } }),
    async input => {
      assert.equal(input.headers.has("accept-language"), false);
      return new Response(String(++renders), { headers: { "content-type": "text/markdown; charset=utf-8", "x-robots-tag": "noindex" } });
    }, types, version, cache, { waitUntil() {} });
  assert.equal(await (await fetch("v1")).text(), "1");
  const hit = await fetch("v1");
  assert.equal(hit.headers.get("x-robots-tag"), "noindex");
  assert.equal(await hit.text(), "1");
  assert.equal(await (await fetch("v2")).text(), "2");
  assert.equal(entries.size, 2);
  for (const entry of entries.values()) assert.equal(entry.headers.get("cache-control"), "public, max-age=300");
});

test("private, variant, unknown and revocable requests never touch cache", async () => {
  let reads = 0;
  for (const input of [
    new Request("https://preview.example/docs"), request("/docs?code=abc"),
    request("/docs", { method: "POST" }), request("/docs", { method: "HEAD" }),
    ...["/docs/unknown", "/reviews/a", "/u/a", "/sitemap.xml", "/"].map(path => request(path)),
    ...["cookie", "authorization", "range", "if-none-match", "rsc", "next-router-prefetch", "x-middleware-prefetch"]
      .map(key => request("/help/terms", { headers: { [key]: "1" } })),
  ]) {
    await serveDocument(input, async req => {
      assert.equal(req, input);
      return new Response();
    }, types, "v", { async match() { reads++; return undefined; }, async put() {} }, { waitUntil() {} });
  }
  assert.equal(reads, 0);
});

test("unsafe responses never persist and cache failures still serve the page", async () => {
  let writes = 0;
  const pending: Promise<unknown>[] = [];
  const run = (headers: Record<string, string>, status = 200) =>
    serveDocument(request(), async () => new Response("body", {
      headers: { "content-type": "text/html", ...headers }, status,
    }), types, "v", {
      async match() { throw Error("offline"); },
      async put() { writes++; throw Error("full"); },
    }, { waitUntil(promise) { pending.push(promise); } });
  await run({}, 404);
  await run({}, 503);
  await run({ "set-cookie": "session=1" });
  await run({ "cache-control": "private, no-store" });
  await run({ "content-type": "text/x-component" });
  await run({ vary: "Cookie" });
  assert.equal(writes, 0);
  assert.equal(await (await run({ vary: "RSC, Accept-Encoding" })).text(), "body");
  await Promise.all(pending);
  assert.equal(writes, 1);
});
