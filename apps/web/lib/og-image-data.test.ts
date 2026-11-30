import assert from "node:assert/strict";
import { test } from "node:test";
import { readOgImageDataUrl } from "./og-image-data";

const url = "https://example.test/image.png";

function imageFetch(response: Response): typeof fetch {
  return async (_input, init) => {
    assert.ok(init?.signal);
    return response;
  };
}

test("OG artwork preserves valid image bytes and MIME type", async () => {
  const response = new Response(new Uint8Array([1, 2, 3]), {
    headers: { "content-type": "image/png; charset=binary" },
  });
  assert.equal(await readOgImageDataUrl(url, imageFetch(response)), "data:image/png;base64,AQID");
});

test("OG artwork rejects non-image, HTTP error and empty responses", async () => {
  for (const response of [
    new Response("not an image", { headers: { "content-type": "text/html" } }),
    new Response("unavailable", { status: 503 }),
    new Response(null, { headers: { "content-type": "image/png" } }),
  ]) {
    assert.equal(await readOgImageDataUrl(url, imageFetch(response)), null);
  }
});

test("OG artwork rejects oversized declared and streamed bodies", async () => {
  const oversized = 4 * 1024 * 1024 + 1;
  const headers = { "content-type": "image/png" };
  assert.equal(await readOgImageDataUrl(url, imageFetch(new Response("x", {
    headers: { ...headers, "content-length": String(oversized) },
  }))), null);
  assert.equal(await readOgImageDataUrl(url, imageFetch(new Response(new Uint8Array(oversized), {
    headers,
  }))), null);
});

test("OG artwork falls back for rejected fetches and invalid URLs", async () => {
  assert.equal(await readOgImageDataUrl(url, async () => { throw new Error("network"); }), null);
  assert.equal(await readOgImageDataUrl("file:///tmp/image.png", async () => { assert.fail("unexpected fetch"); }), null);
  assert.equal(await readOgImageDataUrl("data:text/html;base64,AQID"), null);
  assert.equal(await readOgImageDataUrl("data:image/png;base64,AQID"), "data:image/png;base64,AQID");
});
