import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { projectPublicReview, renderReviewMarkdown, serveReviewDocument as serveDocument, type PublicReviewRow } from "./review-document.ts";
const serveReviewDocument = (request: Request, read: Parameters<typeof serveDocument>[1]) => serveDocument(request, read, () => "known");
const row: PublicReviewRow = {
  "id": "abcdef12-3456-4000-8000-000000000001",
  "title": "An example listening note",
  "body": "This synthetic review contains enough words for the public editorial policy. It is not a real listener opinion. <b>Literal</b>.",
  "rating": 4,
  "created_at": "2026-12-17T00:00:00Z",
  "updated_at": "2026-12-17T00:00:00Z",
  "author": {
    "username": "example",
    "display_name": "Example",
    "onboarded": true
  },
  "entities": {
    "id": "12345678-1234-4000-8000-000000000001",
    "type": "track",
    "title": "Example track",
    "artist_name": "Example artist"
  }
};
const base = "https://core-integrity-kocteau.francozeta.workers.dev/publication/reviews/";
const req = (suffix = "abcdef123456.md", options?: RequestInit) => new Request(base + suffix, options);
test("public projection excludes private fields and quotes literal markup", () => {
  const dirty = { ...row, author_id: "private", viewer_has_liked: true, author: { ...row.author!, email: "private@example.test" } };
  const doc = projectPublicReview(dirty)!;
  assert.equal(doc.canonical_url, "https://kocteau.com/reviews/example-track-example-artist-abcdef123456");
  assert.doesNotMatch(JSON.stringify(doc), /private|viewer_has_liked|author_id|onboarded/);
  assert.ok(renderReviewMarkdown(doc).includes("&lt;b&gt;Literal&lt;/b&gt;"));
});
test("nonindexable and incomplete records fail closed", () => {
  assert.equal(projectPublicReview({ ...row, title: null, body: "test" }), null);
  assert.equal(projectPublicReview({ ...row, author: { ...row.author!, onboarded: false } }), null);
  assert.equal(projectPublicReview({ ...row, body: "<script>bad</script>" }), null);
  assert.equal(projectPublicReview({ ...row, entities: null }), null);
});
test("invalid formats, hosts and query variants make zero origin calls", async () => {
  let reads = 0;
  const read = async () => { reads++; return [row]; };
  for (const request of [req("bad.md"), req("abcdef123456.html"), req("abcdef123456.json"), req("abcdef123456.md?q=1"), new Request("https://kocteau.com/publication/reviews/abcdef123456.md"), req(undefined, { method: "POST" })]) {
    assert.equal((await serveReviewDocument(request, read)).status, 404);
  }
  assert.equal(reads, 0);
});
test("fresh documents preserve canonical content and do not retain removed content", async () => {
  let rows = [row];
  const read = async () => rows;
  const md = await serveReviewDocument(req(), read);
  assert.equal(md.status, 200);
  assert.equal(md.headers.get("Cache-Control"), "private, no-store");
  assert.equal(md.headers.get("Link"), "<https://kocteau.com/reviews/example-track-example-artist-abcdef123456>; rel=\"canonical\"");
  assert.ok(md.headers.get("Content-Type")?.startsWith("text/markdown"));
  assert.ok((await md.text()).includes("Listener-written review"));
  assert.equal((await serveReviewDocument(req(undefined, { method: "HEAD" }), read)).body, null);
  rows = [];
  assert.equal((await serveReviewDocument(req(), read)).status, 404);
});
test("ambiguity and dependency errors are retryable failures rather than empty success", async () => {
  assert.equal((await serveReviewDocument(req(), async () => [row, row])).status, 503);
  const failed = await serveReviewDocument(req(), async () => { throw Error("database"); });
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get("Retry-After"), "10");
  assert.equal((await serveReviewDocument(req(), async () => [{...row, id: row.entities!.id}])).status, 404);
});
test("static synthetic files match the public projection", async () => {
  const root = new URL("../../public/publication-demo/", import.meta.url);
  const doc = projectPublicReview(row)!;
  await assert.rejects(readFile(new URL("review.json", root), "utf8"), { code: "ENOENT" });
  assert.equal(await readFile(new URL("review.md", root), "utf8"), renderReviewMarkdown(doc));
});
