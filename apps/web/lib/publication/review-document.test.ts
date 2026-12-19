import assert from "node:assert/strict";
import { test } from "node:test";
import { exampleReview as row, reviewDemoAssets } from "../../scripts/review-demo.ts";
import { projectPublicReview, renderReviewMarkdown, serveReviewDocument as serveDocument, type PublicReviewRow } from "./review-document.ts";
const serveReviewDocument = (request: Request, read: Parameters<typeof serveDocument>[1]) => serveDocument(request, read, () => "known");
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
test("one synthetic projection emits both formats only for the core preview", () => {
  const site = new URL(base).origin;
  for (const host of [undefined, "https://kocteau.com", site + ".example.org"]) {
    assert.deepEqual(reviewDemoAssets(host), []);
  }
  const assets = reviewDemoAssets(site);
  assert.deepEqual(assets.map(asset => asset.fileName), ["publication-demo/review.html", "publication-demo/review.md"]);
  const doc = projectPublicReview(row)!;
  assert.equal(assets[1]!.source, renderReviewMarkdown(doc));
  assert.ok(assets[0]!.source.includes(doc.canonical_url));
  assert.match(assets[0]!.source, /&lt;b&gt;Literal&lt;\/b&gt;/);
  assert.doesNotMatch(assets[0]!.source, /<script|<img|<iframe/i);
});

test("a fresh snapshot replaces both outputs and omits withdrawn or invalid rows", () => {
  const site = new URL(base).origin;
  const edited = { ...row, title: 'Changed <em>title</em>', viewer_id: "private-value" };
  const revised = reviewDemoAssets(site, edited);
  assert.equal(revised.length, 2);
  for (const asset of revised) {
    assert.match(asset.source, /Changed &lt;em&gt;title/);
    assert.doesNotMatch(asset.source, /private-value|An example listening note/);
  }
  for (const withdrawn of [null, { ...row, author: null }, { ...row, entities: null },
    { ...row, id: row.entities!.id }, { ...row, body: "<script>bad</script>" }]) {
    assert.deepEqual(reviewDemoAssets(site, withdrawn), []);
  }
});
