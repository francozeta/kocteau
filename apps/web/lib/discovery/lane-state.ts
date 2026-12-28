import {
  mergeTrackRecommendationGroups,
  type TrackRecommendationGroup,
} from "../recommendations/track-recommendation-ranking";

export const discoveryLanes = ["fast", "deep"] as const;
type Lane = (typeof discoveryLanes)[number];
export type LaneResult = { groups: TrackRecommendationGroup[]; partial: boolean };
type LaneState = {
  status: "pending" | "complete" | "incomplete";
  groups: TrackRecommendationGroup[];
};
export type DiscoveryLanes = Record<Lane, LaneState>;

export function createDiscoveryLanes(): DiscoveryLanes {
  return {
    fast: { status: "pending", groups: [] },
    deep: { status: "pending", groups: [] },
  };
}

export function settleDiscoveryLane(
  lanes: DiscoveryLanes,
  lane: Lane,
  result: LaneResult | null,
): DiscoveryLanes {
  return {
    ...lanes,
    [lane]: {
      status: result && !result.partial ? "complete" : "incomplete",
      groups: result
        ? result.partial
          ? mergeTrackRecommendationGroups(lanes[lane].groups, result.groups).map(
              (group) => ({ ...group, recommendations: group.recommendations.slice(0, 8) }),
            )
          : result.groups
        : lanes[lane].groups,
    },
  };
}

export function pendingDiscoveryLanes(lanes: DiscoveryLanes) {
  return discoveryLanes.filter((lane) => lanes[lane].status === "pending");
}

export function retryDiscoveryLanes(lanes: DiscoveryLanes): DiscoveryLanes {
  return {
    fast: lanes.fast.status === "incomplete"
      ? { ...lanes.fast, status: "pending" } : lanes.fast,
    deep: lanes.deep.status === "incomplete"
      ? { ...lanes.deep, status: "pending" } : lanes.deep,
  };
}

export function discoveryLaneStatus(lanes: DiscoveryLanes) {
  return {
    pending: pendingDiscoveryLanes(lanes).length > 0,
    incomplete: discoveryLanes.some((lane) => lanes[lane].status === "incomplete"),
    resolved: discoveryLanes.every((lane) => lanes[lane].status === "complete"),
  };
}
