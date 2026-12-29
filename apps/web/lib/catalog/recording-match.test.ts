import assert from "node:assert/strict";
import test from "node:test";
import { normalizeCatalogText, normalizeIsrc, providerMainCreditNames, selectRecordingMatch, type RecordingCandidate } from "./recording-match";

const identity = { title: "Teardrop", artistName: "Massive Attack", isrc: "GBAAA9800322", durationSeconds: 327 };
const studio: RecordingCandidate = {
  id: "studio", title: "Teardrop", score: 100, length: 330026, isrcs: [identity.isrc],
  "artist-credit": [{ name: "Massive Attack" }],
};

test("ISRC and artist distinguish the studio recording from a score-100 live result", () => {
  const live = { ...studio, id: "live", disambiguation: "live, 1998, Royal Albert Hall", isrcs: [] };
  assert.equal(selectRecordingMatch([live, studio], identity)?.id, "studio");
  assert.equal(selectRecordingMatch([live], { ...identity, isrc: null }), null);
});
test("wrong artists, duration mismatches and missing ISRC evidence are rejected", () => {
  assert.equal(selectRecordingMatch([{ ...studio, "artist-credit": [{ name: "Fax" }] }], identity), null);
  assert.equal(selectRecordingMatch([{ ...studio, length: 400_000 }], identity), null);
  assert.equal(selectRecordingMatch([{ ...studio, isrcs: undefined }], identity), null);
  assert.equal(selectRecordingMatch([studio], { ...identity, artistName: null }), null);
});
test("ambiguous recordings are not resolved by array order or tag count", () => {
  assert.equal(selectRecordingMatch([studio, { ...studio, id: "duplicate" }], identity), null);
});
test("a differing combined artist credit is not treated as an exact match", () => {
  const duet = { ...studio, id: "duet", "artist-credit": [{ name: "Massive Attack", joinphrase: " & " }, { name: "Elizabeth Fraser" }] };
  assert.equal(selectRecordingMatch([duet, studio], identity), studio);
});
test("name matching preserves non-Latin names and normalizes ISRC punctuation", () => {
  assert.equal(normalizeCatalogText("愛のうた"), "愛のうた");
  assert.notEqual(normalizeCatalogText("愛のうた"), normalizeCatalogText("別の歌"));
  assert.equal(normalizeIsrc("gb-aaa-98-00322"), identity.isrc);
  assert.equal(normalizeIsrc("unknown"), null);
});


test("recording identity abstains on missing, invalid or incomplete evidence", () => {
  for (const isrc of [null, undefined, "invalid"]) {
    assert.equal(selectRecordingMatch([studio], { ...identity, isrc }), null);
  }
  for (const durationSeconds of [null, undefined, 0, -1, Number.NaN, Infinity]) {
    assert.equal(selectRecordingMatch([studio], { ...identity, durationSeconds }), null);
  }
  for (const length of [undefined, 0, -1, Number.NaN, Infinity]) {
    assert.equal(selectRecordingMatch([{ ...studio, length }], identity), null);
  }
  assert.equal(selectRecordingMatch([{ ...studio, score: Number.NaN }], identity), null);
});

test("same ISRC is not enough when version or duration conflicts", () => {
  for (const disambiguation of ["live", "remix", "demo", "edit", "karaoke", "instrumental", "acoustic"]) {
    assert.equal(selectRecordingMatch([{ ...studio, disambiguation }], identity), null);
  }
  assert.equal(selectRecordingMatch([{ ...studio, length: 332001 }], identity), null);
  assert.equal(selectRecordingMatch([{ ...studio, length: 332000 }], identity)?.id, studio.id);
});

test("corroborated full Main credit accepts only the ordered complete match", () => {
  const names = ["Massive Attack", "Fixture Collaborator"];
  const creditNames = providerMainCreditNames(identity.artistName, "1", "provided", ["1", "2"], names, ["Main", "Main"]);
  assert.deepEqual(creditNames, names);
  const collaboration = { ...studio, id: "collaboration", "artist-credit": [
    { name: names[0], joinphrase: " & " }, { name: names[1] },
  ] };
  assert.equal(selectRecordingMatch([studio, collaboration], { ...identity, creditNames })?.id, collaboration.id);
  for (const altered of [
    studio,
    { ...collaboration, "artist-credit": [{ name: names[1], joinphrase: " & " }, { name: names[0] }] },
    { ...collaboration, "artist-credit": [{ name: names[0], joinphrase: " feat. " }, { name: names[1] }] },
    { ...collaboration, "artist-credit": [{ name: names.join(" & ") }] },
    { ...collaboration, isrcs: ["USABC2600002"] },
    { ...collaboration, length: 350000 },
    { ...collaboration, disambiguation: "live" },
  ]) assert.equal(selectRecordingMatch([altered], { ...identity, creditNames }), null);
  assert.equal(selectRecordingMatch([collaboration, { ...collaboration, id: "ambiguous" }], { ...identity, creditNames }), null);
  assert.equal(selectRecordingMatch([collaboration], identity), null);
});

test("missing contributors preserve exact legacy matching; ambiguous supplied lists abstain", () => {
  assert.equal(providerMainCreditNames(identity.artistName, "1", undefined, undefined, undefined, undefined), undefined);
  const invalid: [unknown, unknown, unknown, unknown][] = [
    ["invalid", undefined, undefined, undefined],
    ["provided", ["1", "2"], [identity.artistName, "Guest"], ["Main", "Featured"]],
    ["provided", ["1", "2"], [identity.artistName, "Guest"], ["Main", "Producer"]],
    ["provided", ["1", "1"], [identity.artistName, "Guest"], ["Main", "Main"]],
    ["provided", ["1", "2"], [identity.artistName, identity.artistName], ["Main", "Main"]],
    ["provided", ["2", "1"], [identity.artistName, "Guest"], ["Main", "Main"]],
    ["provided", ["1", "2"], ["Guest", identity.artistName], ["Main", "Main"]],
    ["provided", ["1", "2"], [identity.artistName], ["Main", "Main"]],
  ];
  for (const args of invalid) {
    const creditNames = providerMainCreditNames(identity.artistName, "1", ...args);
    assert.equal(creditNames, null);
    assert.equal(selectRecordingMatch([studio], { ...identity, creditNames }), null);
  }
});
