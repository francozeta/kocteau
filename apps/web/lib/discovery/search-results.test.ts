import assert from "node:assert/strict";
import { test } from "node:test";
import type { KocteauSearchResult } from "../../queries/tracks";
import { getDiscoverySearchResultLabels, selectDiscoverySearchResults } from "./search-results.ts";

function item(type: KocteauSearchResult["type"], id: string, title: string, artist_name: string | null = null): KocteauSearchResult {
  return { provider: "deezer", provider_id: id, type, title, artist_name, cover_url: null, deezer_url: null };
}

const artist = item("artist", "artist", "Underworld");
const albums = [
  item("album", "album-a", "Dubnobasswithmyheadman", "Underworld"),
  item("album", "album-b", "Second Toughest in the Infants", "Underworld"),
  item("album", "album-c", "Beaucoup Fish", "Underworld"),
  item("album", "album-d", "Barking", "Underworld"),
];
const songs = [
  item("track", "song-a", "Born Slippy (Nuxx)", "Underworld"),
  item("track", "song-b", "Rez", "Underworld"),
  item("track", "song-c", "Cowgirl", "Underworld"),
  item("track", "song-d", "Two Months Off", "Underworld"),
  item("track", "song-e", "Dark & Long", "Underworld"),
  item("track", "song-f", "Jumbo", "Underworld"),
  item("track", "song-g", "Pearl's Girl", "Underworld"),
  item("track", "song-h", "King of Snake", "Underworld"),
];
const mixed = [
  item("artist", "other-a", "Underworld Orchestra"),
  artist,
  item("artist", "other-b", "Underworld Project"),
  ...albums,
  ...songs,
];

test("All leads with songs instead of hiding all eight behind artist and album quotas", () => {
  assert.deepEqual(mixed.slice(0, 7).filter((result) => result.type === "track"), []);
  const before = [...mixed];
  const visible = selectDiscoverySearchResults(mixed, "  UNDERWORLD  ", "all");
  assert.deepEqual(visible, [...songs.slice(0, 4), artist, ...songs.slice(4), albums[0], mixed[0], mixed[2]]);
  assert.equal(visible[0], songs[0], "Enter and first click share the returned order");
  assert.deepEqual(mixed, before, "does not mutate the response or canonical identities");
});

test("artist prefixes use matching credited songs without promoting unrelated tracks", () => {
  const incidental = item("track", "unrelated", "Underw", "Different Artist");
  const exactTitle = selectDiscoverySearchResults([...mixed, incidental], "Underw", "all");
  assert.equal(exactTitle[0], incidental, "exact song titles beat incidental artist prefixes");
  const partial = selectDiscoverySearchResults(mixed, "Underwor", "all");
  assert.equal(partial[0], songs[0]);
  assert.ok(partial.includes(artist));
});

test("exact artist name beats a separate same-name song when credited songs exist", () => {
  const incidental = item("track", "same-title", "Underworld", "Different Artist");
  const visible = selectDiscoverySearchResults([artist, incidental, songs[0]], "Underworld", "all");
  assert.equal(visible[0], songs[0]);
  assert.equal(visible[1], artist);
  assert.ok(visible.includes(incidental));
});

test("exact song titles take precedence over generic catalog rows", () => {
  const exact = item("track", "exact", "Rez", "Underworld");
  const visible = selectDiscoverySearchResults([artist, ...albums, songs[0], exact], "Rez", "all");
  assert.equal(visible[0], exact);
  assert.ok(visible.includes(artist));
  assert.ok(visible.includes(albums[0]));
});

test("when an artist or album has no matching songs, its existing row remains the first choice", () => {
  const unrelated = item("track", "unrelated", "Another recording", "Somebody Else");
  assert.deepEqual(selectDiscoverySearchResults([artist, unrelated], "Underworld", "all"), [artist, unrelated]);
  assert.equal(selectDiscoverySearchResults([artist, albums[1], unrelated], albums[1].title, "all")[0], albums[1]);
  assert.deepEqual(selectDiscoverySearchResults([artist], "Underworld", "all"), [artist]);
});

test("sparse or degraded results remain usable without inventing matches or duplicates", () => {
  assert.deepEqual(selectDiscoverySearchResults([], "Underworld", "all"), []);
  assert.deepEqual(selectDiscoverySearchResults([songs[0]], "Underworld", "all"), [songs[0]]);
  const sparse = selectDiscoverySearchResults([artist, ...albums, songs[0]], "Underworld", "all");
  assert.equal(sparse[0], songs[0]);
  assert.equal(sparse[1], artist);
  assert.equal(sparse.length, 6);
  assert.equal(new Set(sparse).size, sparse.length);
});

test("explicit song, artist and album scopes retain the backend order and twelve-result cap", () => {
  for (const scope of ["track", "artist", "album"] as const) {
    const scoped = mixed.filter((result) => result.type === scope);
    assert.deepEqual(selectDiscoverySearchResults(scoped, "Underworld", scope), scoped.slice(0, 12));
  }
});

test("Moaner exact song and distinct Dark & Long versions preserve canonical provider identity", () => {
  const artistPrefix = item("artist", "other", "Moaner Ensemble");
  const moaner = item("track", "moaner", "Moaner", "Underworld");
  const other = item("track", "other-song", "Another", "Moaner Ensemble");
  assert.equal(selectDiscoverySearchResults([artistPrefix, other, moaner], "Moaner", "all")[0], moaner);

  const original = item("track", "dark-original", "Dark & Long", "Underworld");
  const remix = item("track", "dark-remix", "Dark & Long (Dark Train)", "Underworld");
  const versions = selectDiscoverySearchResults([artist, original, remix], "Dark & Long", "all");
  assert.equal(versions[0], original);
  assert.ok(versions.includes(remix));
  assert.deepEqual(versions.filter((result) => result.type === "track").map((result) => result.provider_id), ["dark-original", "dark-remix"]);
});

test("subtitles lead with the type and preserve contextual metadata without duplicate accessible labels", () => {
  assert.deepEqual(getDiscoverySearchResultLabels(songs[0]), {
    subtitle: "Song · Underworld",
    accessibleName: "Born Slippy (Nuxx), Song, Underworld",
  });
  assert.deepEqual(getDiscoverySearchResultLabels(albums[0]), {
    subtitle: "Album · Underworld",
    accessibleName: "Dubnobasswithmyheadman, Album, Underworld",
  });
  assert.deepEqual(getDiscoverySearchResultLabels(artist), {
    subtitle: "Artist",
    accessibleName: "Underworld, Artist",
  });
  assert.equal(getDiscoverySearchResultLabels({ ...albums[0], album_record_type: "ep" }).subtitle, "EP · Underworld");
  assert.equal(getDiscoverySearchResultLabels({ ...albums[0], album_record_type: "single", artist_name: null }).subtitle, "Single");
  assert.equal(getDiscoverySearchResultLabels({ ...songs[0], artist_name: " " }).subtitle, "Song");
  assert.equal(getDiscoverySearchResultLabels({ ...artist, disambiguation: "UK", artist_type: "Group" }).accessibleName, "Underworld, Artist, UK, Group");
  assert.equal(getDiscoverySearchResultLabels({ ...artist, artist_type: "artist" }).accessibleName, "Underworld, Artist");
  const long = "An exceptionally long artist name that should be visually truncated without losing accessible metadata";
  assert.equal(getDiscoverySearchResultLabels({ ...songs[0], artist_name: long }).accessibleName, "Born Slippy (Nuxx), Song, " + long);
});
