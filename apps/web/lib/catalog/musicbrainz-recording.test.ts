import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { before, test } from "node:test";
import { normalizeMusicBrainzEntity } from "./source-normalization";

let musicbrainz: typeof import("./musicbrainz");
before(async () => {
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      return specifier === "server-only"
        ? { url: "recording-test:empty", shortCircuit: true }
        : nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      return url === "recording-test:empty"
        ? { format: "module", source: "export {};", shortCircuit: true }
        : nextLoad(url, context);
    },
  });
  try { musicbrainz = await import("./musicbrainz"); }
  finally { hooks.deregister(); }
});

const candidate = {
  id: "00000000-0000-4000-8000-000000000001", title: "Fixture track", score: 100,
  length: 181_200, isrcs: ["US-ABC-26-00001"],
  "artist-credit": [{ name: "Fixture Artist" }],
};
const identifiers = { isrc: "USABC2600001", durationSeconds: 180 };

test("no usable identity means no upstream recording request", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => { throw new Error("unexpected upstream call"); });
  for (const input of [{}, { ...identifiers, isrc: "unknown" }, { ...identifiers, durationSeconds: null }]) {
    assert.equal(await musicbrainz.findMusicBrainzRecording(candidate.title, "Fixture Artist", input), null);
  }
  assert.equal(await musicbrainz.findMusicBrainzRecording(candidate.title, null, identifiers), null);
  assert.equal(fetch.mock.callCount(), 0);
});

test("one exact search retains returned identifiers and credit, not copied lookup values", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(String(input));
    assert.equal(url.hostname, "musicbrainz.org");
    assert.equal(url.searchParams.get("query"), "isrc:USABC2600001");
    return Response.json({ count: 1, offset: 0, recordings: [candidate] });
  });
  const match = await musicbrainz.findMusicBrainzRecording(candidate.title, "fixture artist", identifiers);
  assert.ok(match);
  const { facts } = normalizeMusicBrainzEntity(match);
  assert.equal(facts.matched_isrc, identifiers.isrc);
  assert.equal(facts.matched_duration_seconds, 181.2);
  assert.equal(facts.matched_artist, "Fixture Artist");
  assert.equal(facts.match_method, "isrc");
  assert.equal(fetch.mock.callCount(), 1);
});

test("multiple eligible recordings and mismatched identifier responses abstain", async (t) => {
  let recordings = [candidate, { ...candidate, id: "00000000-0000-4000-8000-000000000002" }];
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ count: recordings.length, offset: 0, recordings }));
  assert.equal(await musicbrainz.findMusicBrainzRecording(candidate.title, "Fixture Artist", identifiers), null);
  recordings = [{ ...candidate, isrcs: ["USABC2600002"] }];
  assert.equal(await musicbrainz.findMusicBrainzRecording(candidate.title, "Fixture Artist", identifiers), null);
  assert.equal(fetch.mock.callCount(), 2);
});

test("full corroborated credits are searched once while ambiguous supplied credits never request upstream", async (t) => {
  const names = ["Fixture Artist", "Fixture Collaborator"];
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ count: 1, offset: 0, recordings: [{
    ...candidate, "artist-credit": [{ name: names[0], joinphrase: " & " }, { name: names[1] }],
  }] }));
  assert.equal(await musicbrainz.findMusicBrainzRecording(candidate.title, names[0], { ...identifiers, creditNames: null }), null);
  assert.equal(fetch.mock.callCount(), 0);
  const match = await musicbrainz.findMusicBrainzRecording(candidate.title, names[0], { ...identifiers, creditNames: names });
  assert.ok(match);
  assert.deepEqual(normalizeMusicBrainzEntity(match).facts.matched_credit_names, names);
  assert.equal(fetch.mock.callCount(), 1);
});

test("a truncated exact-ISRC search abstains without a second request", async (t) => {
  const mismatches = Array.from({ length: 9 }, (_, i) => ({
    ...candidate, id: `unrelated-${i}`, title: "Another recording",
  }));
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ count: 11, offset: 0, recordings: [candidate, ...mismatches] }));
  assert.equal(await musicbrainz.findMusicBrainzRecording(candidate.title, "Fixture Artist", identifiers), null);
  assert.equal(fetch.mock.callCount(), 1);
});

test("only complete, first-page responses can establish recording uniqueness", async (t) => {
  let page: unknown = { count: 0, offset: 0, recordings: [] };
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(page));
  assert.equal(await musicbrainz.findMusicBrainzRecording(candidate.title, "Fixture Artist", identifiers), null);
  page = { count: 10, offset: 0, recordings: [candidate, ...Array.from({ length: 9 }, (_, i) => ({
    ...candidate, id: `unrelated-${i}`, title: "Another recording",
  }))] };
  assert.equal((await musicbrainz.findMusicBrainzRecording(candidate.title, "Fixture Artist", identifiers))?.id, candidate.id);
  for (const invalid of [
    { recordings: [candidate] },
    { count: 1, offset: 1, recordings: [candidate] },
    { count: 0, offset: 0, recordings: [candidate] },
    { count: -1, offset: 0, recordings: [] },
    { count: 1.5, offset: 0, recordings: [candidate] },
    { count: "1", offset: 0, recordings: [candidate] },
    { count: 1, offset: 0 },
  ]) {
    page = invalid;
    await assert.rejects(
      musicbrainz.findMusicBrainzRecording(candidate.title, "Fixture Artist", identifiers),
      musicbrainz.MusicBrainzRequestError,
    );
  }
  assert.equal(fetch.mock.callCount(), 9);
});
