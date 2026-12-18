"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import TrackMoreToHear, { TrackMoreToHearSkeleton } from "./track-more-to-hear";
import { Button } from "@/components/ui/button";
import { mergeTrackRecommendationGroups, type TrackRecommendationGroup } from "@/lib/recommendations/track-recommendation-ranking";

function useRecommendationLane(entityId: string, lane: "related" | "deep", enabled: boolean) {
  return useQuery({
    queryKey: ["track-recommendations-v1", entityId, lane],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ entityId, lane });
      const response = await fetch(`/api/discovery/map/track-recommendations?${params}`, { signal });
      if (!response.ok) throw new Error("Recommendations unavailable");
      return (await response.json()) as { groups: TrackRecommendationGroup[] };
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export default function DeferredTrackRecommendations({ entityId, localGroups }: {
  entityId: string;
  localGroups: TrackRecommendationGroup[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [nearby, setNearby] = useState(false);
  const [deepRequested, setDeepRequested] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setNearby(true);
        observer.disconnect();
      }
    }, { rootMargin: "160px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const related = useRecommendationLane(entityId, "related", nearby);
  const deep = useRecommendationLane(entityId, "deep", deepRequested);
  const groups = mergeTrackRecommendationGroups(localGroups, related.data?.groups, deep.data?.groups);
  return (
    <div ref={ref} className="space-y-2">
      {groups.length ? <TrackMoreToHear groups={groups} /> : (!nearby || related.isFetching) ? <TrackMoreToHearSkeleton /> : null}
      {related.isError ? (
        <Button variant="ghost" onClick={() => void related.refetch()}>Retry recommendations</Button>
      ) : !nearby && !related.data ? (
        <Button variant="ghost" onClick={() => setNearby(true)}>Where to next</Button>
      ) : null}
      {(related.isSuccess || related.isError) && !deepRequested ? (
        <Button variant="ghost" onClick={() => setDeepRequested(true)}>Go deeper</Button>
      ) : deep.isError ? (
        <Button variant="ghost" onClick={() => void deep.refetch()}>Retry deeper tracks</Button>
      ) : deep.isFetching ? <span role="status" className="text-xs text-muted-foreground">Loading deeper tracks…</span> : null}
    </div>
  );
}
