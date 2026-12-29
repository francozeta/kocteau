import assert from "node:assert/strict";
import test from "node:test";
import { buildCatalogSignalProposal, type CatalogEvidence, type CatalogIdentity, type SignalVocabularyTag } from "./signal-proposals";

const identity: CatalogIdentity = { provider: "deezer", providerId: "3129748", type: "track", title: "Teardrop", artistName: "Massive Attack" };
const vocabulary: SignalVocabularyTag[] = [
  { id: "trip", kind: "genre", slug: "trip-hop", label: "Trip hop" },
  { id: "electronic", kind: "genre", slug: "electronic", label: "Electronic" },
  { id: "dreamy", kind: "mood", slug: "dreamy", label: "Dreamy" },
  { id: "90s", kind: "era", slug: "1990s", label: "1990s" },
  { id: "20s", kind: "era", slug: "2020s", label: "2020s" },
  { id: "album", kind: "format", slug: "album-focused", label: "Album-focused" },
];
const track: CatalogEvidence = {
  id: "deezer-observation", source: "deezer", source_entity_type: "track", source_entity_id: identity.providerId,
  lookup: { ...identity, researchVersion: 2 }, status: "resolved", match_score: null,
  facts: { title: "Teardrop", album_id: "301773", release_date: "1998-04-20", isrc: "GBAAA9800322", duration_seconds: 327 }, retrieved_at: "2026-09-29T10:00:00Z",
};
const recording: CatalogEvidence = {
  ...track, id: "mb-observation", source: "musicbrainz", source_entity_type: "recording", source_entity_id: "recording-id",
  lookup: { ...identity, researchVersion: 2, recordingIdentity: { isrc: "GBAAA9800322", durationSeconds: 327 } },
  match_score: 100, facts: { matched_title: "Teardrop", matched_artist: "Massive Attack", match_method: "isrc",
    matched_isrc: "GBAAA9800322", matched_duration_seconds: 330,
    first_release_date: "1998-04-17", tags: ["house", "dreamy"], prominent_tags: ["electronic", "trip-hop", "trip hop", "unknown tag"] },
};
const album: CatalogEvidence = {
  ...track, id: "album-observation", source_entity_type: "album", source_entity_id: "301773",
  facts: { album_id: "301773", record_type: "album", tags: ["Electronic"] },
};

test("Teardrop gets existing signal IDs with versioned, source-linked evidence", () => {
  const result = buildCatalogSignalProposal(identity, [track, recording, album], vocabulary)!;
  assert.equal(result.schemaVersion, 1);
  assert.equal(result.rulesVersion, "catalog-signals-v1");
  assert.deepEqual(result.signals.map((signal) => signal.tagId), ["electronic", "trip", "90s", "album"]);
  assert.ok(result.signals.every((signal) => signal.status === "suggested" && signal.evidence.length > 0));
  assert.equal(result.signals.find((signal) => signal.tagId === "trip")?.origin, "external");
  assert.equal(result.signals.find((signal) => signal.tagId === "90s")?.origin, "inferred");
  assert.equal(result.signals.find((signal) => signal.tagId === "90s")?.evidence[0].observationId, recording.id);
});
test("missing categories stay empty rather than deriving moods from genres", () => {
  const result = buildCatalogSignalProposal(identity, [track, recording], vocabulary)!;
  assert.equal(result.signals.some((signal) => ["mood", "scene", "style", "format"].includes(signal.kind)), false);
});
test("attributed mood tags keep their taxonomy kind", () => {
  const result = buildCatalogSignalProposal(identity, [track, { ...recording, facts: { ...recording.facts as object, prominent_tags: ["dreamy"] } }], vocabulary)!;
  assert.equal(result.signals[0].kind, "mood");
});
test("legacy, failed and mismatched identities cannot supply suggestions", () => {
  for (const invalid of [{ ...track, lookup: {} }, { ...track, status: "failed" }, { ...track, lookup: { ...identity, researchVersion: 2, providerId: "999" } }]) {
    assert.equal(buildCatalogSignalProposal(identity, [invalid, recording, album], vocabulary), null);
  }
  const result = buildCatalogSignalProposal(identity, [track, { ...recording, lookup: {} }], vocabulary)!;
  assert.deepEqual(result.signals.map((signal) => signal.tagId), ["90s"]);
});
test("another album cannot provide release format or genre", () => {
  const result = buildCatalogSignalProposal(identity, [track, { ...album, source_entity_id: "999" }], vocabulary)!;
  assert.deepEqual(result.signals.map((signal) => signal.tagId), ["90s"]);
});
test("original recording date takes precedence over a reissue date", () => {
  const reissue = { ...track, facts: { ...track.facts as object, release_date: "2024-01-01" } };
  const result = buildCatalogSignalProposal(identity, [reissue, recording], vocabulary)!;
  assert.equal(result.signals.some((signal) => signal.tagId === "20s"), false);
  assert.equal(result.signals.some((signal) => signal.tagId === "90s"), true);
});
test("malformed fields and future dates yield an honest empty proposal", () => {
  const result = buildCatalogSignalProposal(identity, [{ ...track, facts: { release_date: "2099", tags: { secret: "value" } } }], vocabulary, 2026)!;
  assert.deepEqual(result.signals, []);
});

test("prior projection history never becomes a suggested musical property", () => {
  const historicalTrack = {
    ...track,
    lookup: { ...identity, researchVersion: 2, priorProjection: {
      authority: "unverified-previous-projection", recordingId: "legacy",
      genres: ["dreamy", "electronic"], firstReleaseDate: "2024",
    } },
  };
  const result = buildCatalogSignalProposal(identity, [historicalTrack], vocabulary)!;
  assert.deepEqual(result.signals.map((signal) => signal.tagId), ["90s"]);
});


test("old name-only and uncorroborated ISRC matches cannot propose musical signals", () => {
  const legacy = { ...recording, lookup: track.lookup, facts: { matched_title: identity.title,
    matched_artist: identity.artistName, match_method: "isrc", prominent_tags: ["dreamy"], first_release_date: "2024" } };
  for (const candidate of [legacy, { ...legacy, facts: { ...legacy.facts, match_method: "title-artist" } },
    { ...recording, facts: { ...recording.facts as object, matched_isrc: "USAAA9800322" } },
    { ...recording, facts: { ...recording.facts as object, matched_duration_seconds: 400 } },
    { ...recording, lookup: { ...identity, researchVersion: 2, recordingIdentity: { isrc: "GBAAA9800322", durationSeconds: 300 } } }]) {
    const result = buildCatalogSignalProposal(identity, [track, candidate], vocabulary)!;
    assert.deepEqual(result.signals.map(signal => signal.tagId), ["90s"]);
    assert.ok(result.signals.every(signal => signal.evidence.every(evidence => evidence.observationId !== candidate.id)));
  }
});

test("a newer provider ISRC or missing duration invalidates prior recording evidence", () => {
  for (const facts of [{ ...track.facts as object, isrc: "USAAA9800322" },
    { ...track.facts as object, duration_seconds: null }]) {
    const result = buildCatalogSignalProposal(identity, [{ ...track, facts }, recording], vocabulary)!;
    assert.deepEqual(result.signals.map(signal => signal.tagId), ["90s"]);
  }
});

test("combined credit proposals require matching ordered provider, lookup and returned credit evidence", () => {
  const names = [identity.artistName!, "Fixture Collaborator"];
  const creditedTrack = { ...track, facts: { ...track.facts as object, artist_id: "1",
    contributor_status: "provided", contributor_ids: ["1", "2"], contributor_names: names,
    contributor_roles: ["Main", "Main"] } };
  const creditedRecording = { ...recording,
    lookup: { ...identity, researchVersion: 2, recordingIdentity: { isrc: "GBAAA9800322", durationSeconds: 327, creditNames: names } },
    facts: { ...recording.facts as object, matched_artist: names.join(" & "), matched_credit_names: names },
  };
  const proposal = buildCatalogSignalProposal(identity, [creditedTrack, creditedRecording], vocabulary)!;
  assert.ok(proposal.signals.some(signal => signal.tagId === "trip"));
  for (const [t, r] of [
    [creditedTrack, recording],
    [track, creditedRecording],
    [{ ...creditedTrack, facts: { ...creditedTrack.facts, contributor_roles: ["Main", "Featured"] } }, creditedRecording],
    [creditedTrack, { ...creditedRecording, facts: { ...creditedRecording.facts, matched_credit_names: names.slice().reverse() } }],
    [creditedTrack, { ...creditedRecording, lookup: { ...creditedRecording.lookup, recordingIdentity: { ...creditedRecording.lookup.recordingIdentity, creditNames: names.slice(0, 1) } } }],
  ]) {
    assert.equal(buildCatalogSignalProposal(identity, [t, r], vocabulary)!.signals.some(signal => signal.tagId === "trip"), false);
  }
});
