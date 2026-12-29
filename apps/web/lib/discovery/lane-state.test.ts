import assert from "node:assert/strict";
import test from "node:test";
import {
  createDiscoveryLanes,
  discoveryLaneStatus,
  pendingDiscoveryLanes,
  retryDiscoveryLanes,
  settleDiscoveryLane,
  type LaneResult,
} from "./lane-state";

function result(partial: boolean, ...ids: string[]): LaneResult {
  return {
    partial,
    groups: [{
      id: "nearby",
      label: "Nearby",
      shortLabel: "Nearby",
      description: "",
      recommendations: ids.map((id) => ({
        id, provider: "deezer", provider_id: id, type: "track",
        title: id, artist_name: null, cover_url: null, deezer_url: null,
        href: "", reason: "", source: "deezer-related", sourceLabel: "", score: 1,
      })),
    }],
  };
}

test("partial HTTP success keeps usable candidates but cannot resolve the frame", () => {
  const fast = settleDiscoveryLane(createDiscoveryLanes(), "fast", result(true, "1"));
  assert.deepEqual(discoveryLaneStatus(fast), { pending: true, incomplete: true, resolved: false });
  const settled = settleDiscoveryLane(fast, "deep", result(false, "2"));
  assert.deepEqual(discoveryLaneStatus(settled), { pending: false, incomplete: true, resolved: false });
  const retry = retryDiscoveryLanes(settled);
  assert.deepEqual(pendingDiscoveryLanes(retry), ["fast"]);
  assert.equal(retry.deep, settled.deep);
  assert.deepEqual(retry.fast.groups, settled.fast.groups);
  const recovered = settleDiscoveryLane(retry, "fast", result(false, "3"));
  assert.deepEqual(discoveryLaneStatus(recovered), { pending: false, incomplete: false, resolved: true });
  assert.equal(recovered.deep, settled.deep);
  assert.deepEqual(pendingDiscoveryLanes(retryDiscoveryLanes(recovered)), []);
});

test("failed retry retains partial candidates; repeated partial merges without duplication", () => {
  const state = settleDiscoveryLane(createDiscoveryLanes(), "fast", result(true, "1"));
  const failed = settleDiscoveryLane(retryDiscoveryLanes(state), "fast", null);
  assert.deepEqual(failed.fast.groups, state.fast.groups);
  const partial = settleDiscoveryLane(retryDiscoveryLanes(failed), "fast", result(true, "1", "2"));
  assert.deepEqual(partial.fast.groups[0].recommendations.map((item) => item.id), ["1", "2"]);
  const bounded = settleDiscoveryLane(retryDiscoveryLanes(partial), "fast", result(true, "3", "4", "5", "6", "7", "8", "9", "10"));
  assert.equal(bounded.fast.groups[0].recommendations.length, 8);
});

test("503 plus complete HTTP 200 retries only the failed lane", () => {
  const good = settleDiscoveryLane(createDiscoveryLanes(), "fast", result(false, "1"));
  const failed = settleDiscoveryLane(good, "deep", null);
  assert.deepEqual(discoveryLaneStatus(failed), { pending: false, incomplete: true, resolved: false });
  const retry = retryDiscoveryLanes(failed);
  assert.deepEqual(pendingDiscoveryLanes(retry), ["deep"]);
  assert.equal(retry.fast, good.fast);
});

test("partial empty never resolves; empty complete responses do", () => {
  const fast = settleDiscoveryLane(createDiscoveryLanes(), "fast", { partial: true, groups: [] });
  const deep = settleDiscoveryLane(fast, "deep", { partial: false, groups: [] });
  assert.equal(discoveryLaneStatus(deep).resolved, false);
  const recovered = settleDiscoveryLane(retryDiscoveryLanes(deep), "fast", { partial: false, groups: [] });
  assert.deepEqual(discoveryLaneStatus(recovered), { pending: false, incomplete: false, resolved: true });
});
