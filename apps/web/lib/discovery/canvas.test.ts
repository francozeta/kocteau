import assert from "node:assert/strict";
import test from "node:test";
import {
  createCanvasFrame,
  candidatesFromGroups,
  evaluateCandidate,
  expandCanvasFrame,
  fillEmptyStarterFrames,
  focusCanvasNode,
  rankDiscoveryCandidates,
  recordDiscoveryVisit,
  seedKey,
  PATH_LIMIT,
  type CanvasSession,
  type DiscoveryCandidate,
} from "./canvas.ts";
import {
  discoveryMemoryKey,
  parseCanvasSnapshot,
  readCanvasSession,
  readDiscoveryMemory,
} from "./memory.ts";
import type { DiscoverySeed } from "./seed.ts";

const now = 1_800_000_000_000;
function seed(id: number, artist = `Artist ${id}`): DiscoverySeed {
  return {
    id: String(id),
    entityId: null,
    provider_id: String(id),
    type: "track",
    title: `Track ${id}`,
    artist_name: artist,
    artist_provider_id: null,
    cover_url: `https://example.com/${id}.jpg`,
  };
}
function candidate(
  id: number,
  artist?: string,
  lane: DiscoveryCandidate["lane"] = "nearby",
): DiscoveryCandidate {
  return {
    seed: seed(id, artist),
    lane,
    reason: "Catalog connection",
    score: 5,
  };
}
function session(): CanvasSession {
  return {
    frames: [createCanvasFrame([seed(1), seed(2)], null, "origin")],
    cursor: 0,
  };
}

test("focusing a cover preserves the previous frame and opens a branch", () => {
  const original = session();
  const next = focusCanvasNode(original, seed(1), "a");
  assert.equal(next.frames[next.cursor].focus?.provider_id, "1");
  assert.equal(next.frames[next.cursor].depth, 0);
  assert.deepEqual(next.frames[0], original.frames[0]);
  assert.equal(focusCanvasNode(next, seed(1), "ignored"), next);
  assert.deepEqual(
    next.frames[next.cursor].nodes,
    [],
    "Starters belong only to the unseeded canvas",
  );
  assert.deepEqual(createCanvasFrame([seed(2)], seed(1), "direct").nodes, []);
});

test("candidate expansion displays the provider pool without inheriting starter nodes", () => {
  const initial = {
    frames: [
      createCanvasFrame(
        Array.from({ length: 30 }, (_, i) => seed(i + 1)),
        null,
        "root",
      ),
    ],
    cursor: 0,
  };
  const focused = focusCanvasNode(initial, seed(1), "new");
  const expanded = expandCanvasFrame(
    focused,
    "new",
    [candidate(80), candidate(81), candidate(82)],
    [],
    now,
  );
  assert.deepEqual(
    expanded.frames
      .at(-1)!
      .nodes.map((n) => n.seed.provider_id)
      .sort(),
    ["80", "81", "82"],
  );
  const failed = expandCanvasFrame(focused, "new", [], [], now);
  assert.deepEqual(failed.frames.at(-1)!.nodes, []);
  assert.equal(failed.frames[0], initial.frames[0]);
});

test("legacy seeded snapshots refresh their candidate pool while retaining history and taste scope", () => {
  const legacy = { ...focusCanvasNode(session(), seed(1), "old") };
  const frame = legacy.frames[1];
  delete frame.recommendationVersion;
  frame.nodes = [
    { seed: seed(2), from: null, reason: "Starting point", depth: 0 },
  ];
  frame.resolved = true;
  const restored = parseCanvasSnapshot(
    { scope: "account", savedAt: now, session: legacy },
    now,
    "account",
  )!;
  assert.equal(restored.frames.length, legacy.frames.length);
  assert.deepEqual(restored.frames[1].focus, seed(1));
  assert.deepEqual(restored.frames[1].nodes, []);
  assert.equal(restored.frames[1].resolved, false);
  assert.equal(restored.frames[1].recommendationVersion, 2);
});

test("late candidates cannot replace another branch; expansion is idempotent", () => {
  const current = focusCanvasNode(session(), seed(1), "a");
  assert.equal(
    expandCanvasFrame(current, "stale", [candidate(3)], [], now),
    current,
  );
  const expanded = expandCanvasFrame(current, "a", [candidate(3)], [], now);
  assert.deepEqual(
    expandCanvasFrame(expanded, "a", [candidate(3)], [], now),
    expanded,
  );
  assert.equal(
    expanded.frames[1].nodes.find((node) => node.seed.provider_id === "3")
      ?.from,
    seedKey(seed(1)),
  );
});

test("backtracking retains its snapshot and branching discards forward frames", () => {
  const a = focusCanvasNode(session(), seed(1), "a");
  const b = focusCanvasNode(a, seed(2), "b");
  const branched = focusCanvasNode({ ...b, cursor: 1 }, seed(3), "c");
  assert.deepEqual(
    branched.frames.map((frame) => frame.id),
    ["origin", "a", "c"],
  );
  assert.equal(branched.frames[1], a.frames[1]);
});

test("candidate ranking retains lateral lanes and limits repeated artists", () => {
  const candidates = [
    candidate(2, "Same"),
    candidate(3, "Same"),
    candidate(4, "Same"),
    candidate(5, "Unfamiliar", "left-field"),
    candidate(6, "Different", "deep-cut"),
    candidate(1),
  ];
  const ranked = rankDiscoveryCandidates(seed(1), candidates, [], now);
  assert.equal(
    ranked.filter((item) => item.seed.artist_name === "Same").length,
    2,
  );
  assert.equal(ranked[1].lane, "left-field");
  assert(!ranked.some((item) => item.seed.provider_id === "1"));
});

test("candidate ranking preserves distinct tracks with shared or missing artwork", () => {
  const focus = seed(1);
  const sameCover = candidate(2);
  sameCover.seed.cover_url = focus.cover_url;
  const anotherCover = candidate(3);
  anotherCover.seed.cover_url = focus.cover_url + "?size=small";
  const missing = candidate(4);
  missing.seed.cover_url = null;
  const upper = candidate(5);
  upper.seed.cover_url = "https://example.com/A.jpg";
  const lower = candidate(6);
  lower.seed.cover_url = "https://example.com/a.jpg";
  const ranked = rankDiscoveryCandidates(
    focus, [sameCover, anotherCover, missing, upper, lower, sameCover, candidate(1)], [], now,
  );
  assert.deepEqual(ranked.map(({ seed }) => seed.provider_id).sort(), ["2", "3", "4", "5", "6"]);
});

test("opening an unrelated track does not infer an artist preference", () => {
  const focus = seed(1);
  const stronger = { ...candidate(2, "Unfamiliar"), score: 81 };
  const weaker = { ...candidate(3, "Familiar"), score: 55 };
  const opened = seed(50, "Familiar");
  const memory = recordDiscoveryVisit([], opened, now);
  let repeated = memory;
  for (let index = 0; index < 3; index++) {
    repeated = recordDiscoveryVisit(repeated, opened, now);
  }
  const pool = [stronger, weaker];
  for (let index = 0; index < 256; index++) {
    const variation = String(index);
    const baseline = rankDiscoveryCandidates(focus, pool, [], now, variation);
    assert.deepEqual(rankDiscoveryCandidates(focus, pool, memory, now, variation), baseline);
    assert.deepEqual(rankDiscoveryCandidates(focus, pool, repeated, now, variation), baseline);
  }
  assert.equal(rankDiscoveryCandidates(focus, pool, memory, now)[0].seed.provider_id, "2");
  const visited = recordDiscoveryVisit(memory, weaker.seed, now);
  const score = (memory: typeof visited) => evaluateCandidate({
    seed: focus,
    candidate: weaker,
    context: { memory, now },
  });
  assert.equal(score(memory) - score(visited), 6, "Exact revisit retains its anti-repeat adjustment");
  assert.equal(score(memory), score([]), "An unrelated open is neither preference nor rejection");
});

test("artist IDs distinguish homonyms and preserve quotas through renamed labels", () => {
  const artist = { ...seed(45, "Shared label"), type: "artist" as const };
  const memory = recordDiscoveryVisit([], artist, now);
  assert.equal(memory[0].artist, "deezer:artist:45");
  const known = candidate(2, "Renamed artist");
  known.seed.artist_provider_id = "45";
  const homonym = candidate(3, "Shared label");
  homonym.seed.artist_provider_id = "99";
  const score = (item: DiscoveryCandidate, visits = memory) => evaluateCandidate({
    seed: seed(1),
    candidate: item,
    context: { memory: visits, now },
  });
  assert.equal(score(known), score(known, []));
  assert.equal(score(homonym), score(homonym, []));

  const sameArtist = [2, 3, 4].map((id) => {
    const item = candidate(id, `Artist alias ${id}`);
    item.seed.artist_provider_id = "45";
    return item;
  });
  const distinctHomonym = candidate(5, "Artist alias 2");
  distinctHomonym.seed.artist_provider_id = "99";
  const ranked = rankDiscoveryCandidates(seed(1), [...sameArtist, distinctHomonym], [], now);
  assert.equal(ranked.filter((item) => item.seed.artist_provider_id === "45").length, 2);
  assert(ranked.some((item) => item.seed.artist_provider_id === "99"));
});

test("group conversion preserves provider artist identity", () => {
  const candidates = candidatesFromGroups([{
    id: "nearby",
    label: "Nearby",
    shortLabel: "Nearby",
    description: "Fixture",
    recommendations: [{
      id: "track-2", provider: "deezer", provider_id: "2", type: "track",
      title: "Song", artist_name: "Artist", artist_provider_id: "45",
      cover_url: "https://example.com/2.jpg", deezer_url: null,
      href: "/track/deezer/2", source: "deezer-related", sourceLabel: "Nearby",
      reason: "Fixture", score: 50,
    }],
  }]);
  assert.equal(candidates[0].seed.artist_provider_id, "45");
});

test("legacy memory preserves visits with explicit name fallback while v2 retains IDs", () => {
  const legacy = [{ key: seedKey(seed(2)), artist: "  Familiar  ", count: 2, lastOpened: now }];
  const migrated = readDiscoveryMemory(JSON.stringify(legacy), now);
  assert.deepEqual(migrated, [{ ...legacy[0], artist: "name:familiar" }]);
  const known = candidate(3, "Familiar");
  known.seed.artist_provider_id = "45";
  assert.equal(
    evaluateCandidate({ seed: seed(1), candidate: known, context: { memory: migrated, now } }),
    evaluateCandidate({ seed: seed(1), candidate: known, context: { memory: [], now } }),
    "A legacy name must not be guessed to identify an artist with a known ID",
  );
  const persisted = recordDiscoveryVisit(migrated, known.seed, now);
  assert.deepEqual(readDiscoveryMemory(JSON.stringify({ version: 2, visits: persisted }), now), persisted);
  assert.deepEqual(readDiscoveryMemory(JSON.stringify({ version: 3, visits: persisted }), now), []);
});

test("session and taste memory stay bounded", () => {
  let current = session();
  let memory = recordDiscoveryVisit([], seed(1), now);
  for (let id = 2; id <= 100; id++) {
    current = focusCanvasNode(current, seed(id), String(id));
    memory = recordDiscoveryVisit(memory, seed(id), now);
  }
  assert.equal(current.frames.length, PATH_LIMIT);
  assert.equal(memory.length, 80);
});

test("storage rejects corruption and expired sessions and separates accounts", () => {
  const snapshot = { savedAt: now, scope: "account-a", session: session() };
  assert.deepEqual(parseCanvasSnapshot(snapshot, now, "account-a"), session());
  assert.equal(parseCanvasSnapshot(snapshot, now, "account-b"), null);
  assert.equal(
    parseCanvasSnapshot(snapshot, now + 9 * 3600_000, "account-a"),
    null,
  );
  assert.notEqual(discoveryMemoryKey("a"), discoveryMemoryKey("b"));
  assert.notEqual(discoveryMemoryKey(null), discoveryMemoryKey("a"));
  assert.equal(readCanvasSession("broken", now), null);
  assert.equal(
    readCanvasSession(
      JSON.stringify({ savedAt: now - 9 * 3600_000, session: session() }),
      now,
    ),
    null,
  );
  assert.equal(
    readCanvasSession(
      JSON.stringify({ savedAt: now, session: { ...session(), cursor: 500 } }),
      now,
    ),
    null,
  );
  assert.deepEqual(
    readCanvasSession(
      JSON.stringify({ savedAt: now, session: session() }),
      now,
    ),
    session(),
  );
  assert.deepEqual(
    readDiscoveryMemory(
      JSON.stringify([{ key: "x", artist: "x", count: 2, lastOpened: 0 }]),
      now,
    ),
    [],
  );
});


test("delayed selections fill only empty unseeded frames without replacing exploration", () => {
  const root: CanvasSession = { frames: [createCanvasFrame([], null, "origin")], cursor: 0 };
  const focused = focusCanvasNode(root, seed(5), "focus");
  const expanded = expandCanvasFrame(focused, "focus", [candidate(6)], [], now);
  const populated = fillEmptyStarterFrames(expanded, [seed(1), seed(2)]);
  assert.equal(populated.cursor, expanded.cursor);
  assert.equal(populated.frames[1], expanded.frames[1]);
  assert.equal(populated.frames[0].id, root.frames[0].id);
  assert.deepEqual(populated.frames[0].nodes.map(n => n.seed.provider_id), ["1", "2"]);
  assert.equal(fillEmptyStarterFrames(populated, [seed(3)]), populated);
  assert.equal(fillEmptyStarterFrames(expanded, []), expanded);
  const direct = { frames: [createCanvasFrame([], seed(5), "direct")], cursor: 0 };
  assert.equal(fillEmptyStarterFrames(direct, [seed(1)]), direct);
});
