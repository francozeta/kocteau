"use client";

import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import DiscoveryMap from "@/components/discovery/discovery-map";
import type { DiscoverySeed } from "@/lib/discovery/seed";
import type { StarterTrack } from "@/lib/starter";

type DiscoverEditorialEditionProps = {
  starterTracks?: StarterTrack[];
  initialQuery?: string;
  initialSeed?: DiscoverySeed | null;
  viewerId?: string | null;
};

const EMPTY_TRACKS: StarterTrack[] = [];

function DiscoveryEditionContent({
  starterTracks,
  initialQuery = "",
  initialSeed = null,
  viewerId = null,
}: DiscoverEditorialEditionProps) {
  const [needsTracks, setNeedsTracks] = useState(false);
  const requestTracks = useCallback(() => setNeedsTracks(true), []);
  const gallery = useQuery({
    queryKey: ["search-orbit"],
    enabled: needsTracks && starterTracks === undefined,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/starter/rail?surface=search&context=search-orbit&limit=32", { signal });
      if (!response.ok) throw new Error("Selections unavailable");
      return (await response.json() as { tracks: StarterTrack[] }).tracks;
    },
    // The public server cache owns freshness and mutation invalidation. Keep
    // this query only for the mounted canvas, not a second cross-route cache.
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
  return (
    <DiscoveryMap
      viewerId={viewerId}
      seeds={starterTracks ?? (gallery.isFetchedAfterMount && gallery.isSuccess ? gallery.data : EMPTY_TRACKS)}
      initialQuery={initialQuery}
      initialSeed={initialSeed}
      onNeedStarters={requestTracks}
    />
  );
}

export default function DiscoverEditorialEdition(props: DiscoverEditorialEditionProps) {
  const { viewerId, initialSeed } = props;
  return <DiscoveryEditionContent
    key={`${viewerId ?? "guest"}:${initialSeed?.type ?? "home"}:${initialSeed?.provider_id ?? ""}`}
    {...props}
  />;
}
