import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { rankDiscoveryCandidates, seedKey } from "./canvas";
import { createDiscoveryLabSnapshot, type DiscoveryLabPool } from "./lab-snapshot";
import { rankMmr } from "./mmr";
import type { DiscoverySeed } from "./seed";

const seed: DiscoverySeed = {
  id: "deezer:track:123", entityId: null, provider_id: "123", type: "track",
  title: "Fixture seed", artist_name: "Fixture artist", artist_provider_id: "9",
  cover_url: "https://example.invalid/seed.jpg",
};
function pool(partial = false): DiscoveryLabPool {
  return {
    seedProviderId: "123", variation: 3, partial,
    groups: [{
      id: "nearby", label: "Nearby", shortLabel: "Nearby", description: "Fixture group",
      recommendations: Array.from({ length: 8 }, (_, index) => ({
        id: `deezer-discovery:${200 + index}`, provider: "deezer", provider_id: String(200 + index),
        type: "track", title: `Fixture ${index}`, artist_name: `Artist ${index}`,
        artist_provider_id: String(10 + index), cover_url: `https://example.invalid/${index}.jpg`,
        deezer_url: null, href: `/track/deezer/${200 + index}`, reason: "Fixture evidence",
        source: "deezer-related", sourceLabel: "Nearby", score: 60 + index,
      })),
    }],
  };
}

test("one frozen public snapshot provides replayable identical inputs to every method", () => {
  const source = pool(true);
  const snapshot = createDiscoveryLabSnapshot(seed, source, 1_700_000_000_000, 3);
  const encoded = JSON.stringify(snapshot);
  source.groups[0].recommendations[0].title = "Changed after capture";
  assert.equal(JSON.stringify(snapshot), encoded);
  assert.equal(snapshot.partial, true);
  assert.deepEqual(snapshot.input.memory, []);
  assert.deepEqual(snapshot.input.features, {});
  assert.equal(Object.isFrozen(snapshot.input.candidates[0].seed), true);
  const replay = JSON.parse(encoded).input;
  const keys = (items: ReturnType<typeof rankMmr>) => items.map((item) => seedKey(item.seed));
  for (const input of [snapshot.input, replay]) {
    assert.deepEqual(keys(rankMmr(input)), keys(rankMmr(snapshot.input)));
    assert.deepEqual(keys(rankMmr(input, { lambda: 1 })), keys(rankMmr(snapshot.input, { lambda: 1 })));
    assert.deepEqual(
      keys(rankDiscoveryCandidates(input.seed, [...input.candidates], [...input.memory], input.now, input.variation)),
      keys(rankDiscoveryCandidates(snapshot.input.seed, [...snapshot.input.candidates], [], snapshot.input.now, snapshot.input.variation)),
    );
  }
});

test("mismatched seed/variation cannot be labelled as a valid comparison", () => {
  assert.throws(() => createDiscoveryLabSnapshot(seed, { ...pool(), seedProviderId: "999" }, 1, 3), /did not match/);
  assert.throws(() => createDiscoveryLabSnapshot(seed, pool(), 1, 4), /did not match/);
  assert.throws(() => createDiscoveryLabSnapshot(seed, pool(), NaN, 3), /invalid/);
  assert.throws(() => createDiscoveryLabSnapshot(seed, { ...pool(), variation: 16 }, 1, 16), /invalid/);
});

test("an empty or partial pool remains honest rather than falling back to Starter", () => {
  const snapshot = createDiscoveryLabSnapshot(seed, { ...pool(true), groups: [] }, 1, 3);
  assert.equal(snapshot.partial, true);
  assert.deepEqual(snapshot.input.candidates, []);
  assert.deepEqual(rankMmr(snapshot.input), []);
  assert.deepEqual(rankDiscoveryCandidates(seed, [], [], snapshot.input.now, snapshot.input.variation), []);
});


test("the offline runner captures public pools and replays old Lab exports without Studio", () => {
  const directory = mkdtempSync(join(tmpdir(), "kocteau-ranking-"));
  try {
    const file = join(directory, "capture.json");
    const runner = fileURLToPath(new URL("../../tests/discovery/ranking-evaluation/run.ts", import.meta.url));
    const run = (mode: string) => spawnSync(process.execPath,
      ["--import", import.meta.resolve("tsx"), runner, mode, file, "--blind"],
      { encoding: "utf8" });
    const now = 1_700_000_000_000;
    const source = pool(true);
    const snapshot = createDiscoveryLabSnapshot(seed, source, now, 3);
    writeFileSync(file, JSON.stringify({ seed, pool: source, now, variation: 3 }));
    const captured = run("--pool");
    assert.equal(captured.status, 0, captured.stderr);
    const data = JSON.parse(captured.stdout);
    assert.equal(data.partial, true);
    assert.equal(data.sheets.length, 1);
    const input = snapshot.input;
    const keys = (items: ReturnType<typeof rankMmr>) => items.map(({ seed }) => seedKey(seed));
    const exported = { ...snapshot, lambda: 0.7, selected: {
      current: keys(rankDiscoveryCandidates(input.seed, [...input.candidates], [], input.now, input.variation).slice(0, 6)),
      control: keys(rankMmr(input, { lambda: 1 })),
      mmr: keys(rankMmr(input, { lambda: 0.7 })),
    } };
    writeFileSync(file, JSON.stringify(exported));
    const replayed = run("--snapshot");
    assert.equal(replayed.status, 0, replayed.stderr);
    assert.deepEqual(JSON.parse(replayed.stdout), data);
    writeFileSync(file, JSON.stringify({ ...exported, selected: { ...exported.selected, current: [] } }));
    assert.notEqual(run("--snapshot").status, 0);
    writeFileSync(file, JSON.stringify({ ...exported, input: { ...input, memory: [{ key: "private-fixture" }] } }));
    assert.notEqual(run("--snapshot").status, 0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
