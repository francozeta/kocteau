import assert from "node:assert/strict";
import { test } from "node:test";
import { getCandidateSourceTracks } from "../deezer-candidate-source.ts";
import { getDeezerTrack } from "../deezer.ts";
import { runWithWorkerRequest } from "../runtime/request-scope.ts";

test("cold and repeated recommendation lanes count actual mocked transport calls", async (t) => {
  const counts: string[] = [];
  let partial = false;
  const track = (id: number, artist = 10) => ({
    id, title: `Track ${id}`, artist: { id: artist, name: "Artist", nb_fan: 1000 },
  });
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const url = new URL(String(input));
    counts.push(url.pathname);
    const path = url.pathname;
    if (partial && ["/artist/20/top", "/album/100/tracks"].includes(path)) return new Response(null, { status: 403 });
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
  // The rejected split performed a context read per action when both missed cache.
  for (const mode of ["related", "deep-cut"] as const) {
    await runWithWorkerRequest(async () => {
      await getDeezerTrack("1", { signal: AbortSignal.timeout(1_000) });
      await lane(mode);
    });
  }
  assert.equal(counts.length, 18);

  counts.length = 0;
  // The explicit expansion runs one joint batch with the known artist.
  await runWithWorkerRequest(async () => {
    await Promise.all([lane("related"), lane("deep-cut")]);
    assert.equal(counts.length, 16);
  });

  counts.length = 0;
  partial = true;
  let failures = 0;
  const [related, deep] = await Promise.all((["related", "deep-cut"] as const).map(mode =>
    getCandidateSourceTracks({
      mode, query: "Artist", limit: 54, contextArtist: known,
      options: { signal: AbortSignal.timeout(1_000), onError: () => failures++ },
    }),
  ));
  assert.equal(failures, 2);
  assert.ok(related.tracks.length > 0 && deep.tracks.length > 0);
  assert.ok(!related.tracks.some(candidate => candidate.provider_id === "220"));
  assert.ok(!deep.tracks.some(candidate => candidate.provider_id === "300"));
});
