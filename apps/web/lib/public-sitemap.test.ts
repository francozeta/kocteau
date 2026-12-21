import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPublicSitemap } from "./public-sitemap.ts";

const base = new URL("https://kocteau.com");
const row = { created_at: "2026-11-01", updated_at: null };
const entity = {
  ...row, id: "806fa97d-b9d4-4000-8000-000000000000", type: "track",
  title: "Sea, Swallow Me", artist_name: "Cocteau Twins",
};
const review = {
  ...row, id: "f81673e3-557c-4000-8000-000000000000", author_id: "author",
  title: null, body: "An original listening note. ".repeat(4), entities: entity,
};
const input = {
  base, help: ["/help"], helpUpdated: new Date(row.created_at),
  docs: ["/docs", "/docs?draft=1", "//external.example/"],
  profiles: [{ ...row, id: "author", username: "listener" }],
  albums: [], artists: [], reviews: [review],
};

test("emit unique, clean local canonicals with separate track and review IDs", () => {
  const urls = buildPublicSitemap(input).map(({ url }) => url);
  assert.deepEqual(urls, ["/", "/reviews", "/curators", "/docs", "/help",
    "/reviews/sea-swallow-me-cocteau-twins-f81673e3557c",
    "/tracks/sea-swallow-me-cocteau-twins-806fa97db9d4",
    "/u/listener",
  ].map((path) => new URL(path, base).href));
});

test("the newest eligible review or track edit wins regardless of join shape or order", () => {
  const newer = { ...review, id: "11111111-1111-4000-8000-000000000000",
    updated_at: "2026-12-12", entities: [entity] };
  for (const reviews of [[newer, review], [review, newer]]) {
    const tracks = buildPublicSitemap({ ...input, reviews }).filter(({ url }) => url.includes("/tracks/"));
    assert.equal(tracks.length, 1);
    assert.deepEqual(tracks[0].lastModified, new Date("2026-12-12"));
  }
  const edited = { ...review, entities: { ...entity, updated_at: "2026-12-20" } };
  const track = buildPublicSitemap({ ...input, reviews: [edited] }).find(({ url }) => url.includes("/tracks/"));
  assert.deepEqual(track?.lastModified, new Date("2026-12-20"));
});

test("missing music or a rating alone does not publish a review, track or profile", () => {
  const pages = buildPublicSitemap({ ...input, reviews: [
    { ...review, body: null }, { ...review, entities: null }, { ...review, entities: [] },
  ] });
  assert.equal(pages.length, 5);
});

test("artist and album IDs are independent of their provider", () => {
  const provider = { provider: "deezer", provider_id: "42" };
  const pages = buildPublicSitemap({ ...input,
    artists: [{ ...row, ...provider, id: entity.id, name: "Cocteau Twins" }],
    albums: [{ ...entity, ...provider, type: "album", title: "Treasure" }],
  });
  const paths = pages.map(({ url }) => new URL(url).pathname);
  assert.ok(paths.includes("/artists/cocteau-twins-806fa97db9d4"));
  assert.ok(paths.includes("/albums/treasure-cocteau-twins-806fa97db9d4"));
});
