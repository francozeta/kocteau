import assert from "node:assert/strict";
import test from "node:test";
import { verifiedTrack, verifiedAlbum, withVerifiedCatalog, type CatalogIdentity } from "./verified-metadata";
import type { DeezerTrackResult, DeezerAlbumResult } from "../deezer";

const identity: CatalogIdentity = { provider: "deezer", provider_id: "1001", type: "track" };
const track: DeezerTrackResult = {
  ...identity, type: "track", title: "Original", artist_name: "Artist", artist_id: "123",
  artist_fan_count: null, artist_picture_url: "https://cdn-images.dzcdn.net/images/artist/a/100x100.jpg",
  album_id: "234", album_title: "Album", album_record_type: "album",
  album_release_date: "2018-01-02", release_date: "2020-01-02",
  cover_url: "https://cdn-images.dzcdn.net/images/cover/b/100x100.jpg",
  deezer_url: "https://www.deezer.com/track/1001", rank: null,
};
const album: DeezerAlbumResult = {
  provider: "deezer", id: "234", title: "Album", artist_id: "123",
  artist_name: "Artist", cover_url: track.cover_url, deezer_url: null,
  record_type: "album", release_date: "2018-01-02",
};

test("verifies exact provider identity and preserves real album release date", () => {
  assert.equal(verifiedTrack(identity, track)?.album_release_date, "2018-01-02");
  assert.equal(verifiedTrack(identity, { ...track, provider_id: "1002" }), null);
  assert.equal(verifiedTrack(identity, { ...track, title: " " }), null);
  assert.equal(verifiedTrack({ ...identity, type: "album" }, track), null);
  assert.equal(verifiedAlbum({ ...identity, type: "album", provider_id: "234" }, album)?.title, "Album");
  assert.equal(verifiedAlbum({ ...identity, type: "album" }, album), null);
});

test("ignores arbitrary artwork and invalid optional dates or relationship IDs", () => {
  const value = verifiedTrack(identity, {
    ...track, artist_picture_url: "https://other.invalid/artwork.png",
    cover_url: "https://cdn-images.dzcdn.net.evil.invalid/images/cover/a.jpg",
    album_release_date: "2026-02-30", artist_id: "bad",
  });
  assert.equal(value?.artist_image_url, null);
  assert.equal(value?.cover_url, null);
  assert.equal(value?.album_release_date, null);
  assert.equal(value?.artist_provider_id, null);
});

test("a known entity writes once without consulting the provider", async () => {
  let fetched = 0, writes = 0;
  const result = await withVerifiedCatalog(async (metadata) => {
    writes++;
    assert.equal(metadata, undefined);
    return { data: { entity_id: "stable" }, error: null };
  }, async () => { fetched++; return verifiedTrack(identity, track); });
  assert.equal(result.data?.entity_id, "stable");
  assert.equal(writes, 1);
  assert.equal(fetched, 0);
});

test("only an explicit rolled-back catalog miss resolves provider metadata", async () => {
  let fetched = 0, writes = 0;
  const result = await withVerifiedCatalog(async (metadata) => {
    writes++;
    if (!metadata) return { data: null, error: { code: "P0404", message: "missing" } };
    assert.equal(metadata.title, "Original");
    assert.equal(metadata.provider_id, "1001");
    return { data: { entity_id: "created" }, error: null };
  }, async () => { fetched++; return verifiedTrack(identity, track); });
  assert.equal(result.data?.entity_id, "created");
  assert.equal(writes, 2);
  assert.equal(fetched, 1);
});

test("provider failure yields a retryable error without a second write", async () => {
  let writes = 0;
  const result = await withVerifiedCatalog(async () => {
    writes++;
    return { data: null, error: { code: "P0404", message: "missing" } };
  }, async () => { throw new Error("provider unavailable"); });
  assert.equal(result.error?.code, "CATALOG_UNAVAILABLE");
  assert.equal(writes, 1);
});

test("conflict, rate-limit and uncertain transport never trigger an automatic write retry", async () => {
  for (const code of ["23505", "P0409", "P0429", "503", ""]) {
    let writes = 0, fetches = 0;
    const result = await withVerifiedCatalog(async () => {
      writes++;
      return { data: null, error: { code, message: "failure" } };
    }, async () => { fetches++; return verifiedTrack(identity, track); });
    assert.equal(result.error?.code, code);
    assert.equal(writes, 1);
    assert.equal(fetches, 0);
  }
});

test("a thrown transport failure is uncertain, not a catalog miss", async () => {
  let writes = 0, fetches = 0;
  const result = await withVerifiedCatalog(async () => {
    writes++;
    throw new Error("connection interrupted");
  }, async () => { fetches++; return verifiedTrack(identity, track); });
  assert.equal(result.error?.code, "WRITE_UNAVAILABLE");
  assert.equal(writes, 1);
  assert.equal(fetches, 0);
});
