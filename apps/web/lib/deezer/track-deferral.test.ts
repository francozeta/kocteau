import assert from "node:assert/strict";
import { test } from "node:test";
import { getCandidateSourceTracks } from "../deezer-candidate-source.ts";
import { getDeezerTrack } from "../deezer.ts";
import { runWithWorkerRequest } from "../runtime/request-scope.ts";

test("cold and repeated recommendation lanes count actual mocked transport calls", async (t) => {
  const counts: string[] = [];
  const track = (id: number, artist = 10) => ({
    id, title: `Track ${id}`, artist: { id: artist, name: "Artist", nb_fan: 1000 },
  });
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(String(input));
    counts.push(url.pathname);
    const path = url.pathname;
    const body = path === "/track/1" ? track(1)
      : path.endsWith("/related") ? { data: Array.from({ length: 8 }, (_, i) => ({ id: 20 + i, name: "Neighbor", nb_fan: 1000 })) }
      : path.endsWith("/albums") ? { data: Array.from({ length: 5 }, (_, i) => ({ id: 100 + i, title: "Album", record_type: "album" })) }
      : { data: [track(Number(path.split("/")[2]) + 200)] };
    return Response.json(body);
  });
  const known = { id: "10", name: "Artist", fan_count: 1000 };
  const lane = (mode: "related" | "deep-cut") => getCandidateSourceTracks({
    mode, query: "Artist", limit: 54, contextArtist: known,
  });
  // Baseline: current track context plus both lanes on SSR.
  await runWithWorkerRequest(async () => {
    await getDeezerTrack("1");
    await Promise.all([lane("related"), lane("deep-cut")]);
    assert.equal(counts.length, 17);
    await Promise.all([lane("related"), lane("deep-cut")]);
    assert.equal(counts.length, 17, "request-local reuse, not a CDN hit");
  });
  counts.length = 0;
  // Candidate: SSR has no remote lane (covered by music-io.test.ts).
  await runWithWorkerRequest(async () => {
    await lane("related");
    assert.equal(counts.length, 9);
    assert.ok(!counts.some((path) => path.endsWith("/albums") || path.endsWith("/tracks")));
  });
  counts.length = 0;
  await runWithWorkerRequest(async () => {
    await lane("deep-cut");
    assert.equal(counts.length, 7);
  });
});
