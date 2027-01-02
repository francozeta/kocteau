import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url));

test("the landing spotlight uses the four canonical master logo paths", () => {
  const svg = read("../public/logo.svg").toString("utf8");
  const spotlight = read("../components/landing/spotlight-logo.tsx").toString("utf8");
  const masterPaths = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map((match) => match[1]);
  const spotlightBlock = spotlight.match(/const logoPaths = \[([\s\S]*?)\] as const/);
  assert.ok(spotlightBlock);
  const spotlightPaths = [...spotlightBlock[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);

  assert.equal(masterPaths.length, 4);
  assert.deepEqual(spotlightPaths, masterPaths);
  assert.match(svg, /viewBox="0 0 936\.28 953\.67"/);
  assert.match(spotlight, /translate\(0 953\.67\)/);
});

test("the raster identity retains the existing app and email dimensions", () => {
  for (const [path, width, height] of [
    ["../app/icon.png", 512, 512],
    ["../app/apple-icon.png", 180, 180],
    ["../public/logo-k.png", 1873, 1907],
  ] as const) {
    const bytes = read(path);
    assert.equal(bytes.subarray(1, 4).toString(), "PNG");
    assert.equal(bytes.readUInt32BE(16), width);
    assert.equal(bytes.readUInt32BE(20), height);
  }

  const ico = read("../app/favicon.ico");
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, index) => {
    const offset = 6 + 16 * index;
    return [ico[offset] || 256, ico[offset + 1] || 256];
  });
  assert.deepEqual(sizes, [16, 32, 48, 64, 128, 256].map((size) => [size, size]));
});
