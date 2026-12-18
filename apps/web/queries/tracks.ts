import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { DiscoveryTrack } from "@/lib/types/discovery";
import type { SearchEntityType, SearchScope, SearchSource } from "@/lib/search-types";
import { fetchJson, fetchJsonResponse } from "@/queries/http";
import { readSearchReadiness } from "@/lib/search/client-readiness";

export type DeezerSearchResult = {
  provider: "deezer";
  provider_id: string;
  type: "track";
  title: string;
  artist_name: string | null;
  artist_provider_id?: string | null;
  artist_picture_url?: string | null;
  album_provider_id?: string | null;
  album_title?: string | null;
  album_deezer_url?: string | null;
  album_record_type?: string | null;
  release_date?: string | null;
  cover_url: string | null;
  deezer_url: string | null;
  entity_id?: string | null;
};

export type KocteauSearchResult = Omit<DeezerSearchResult, "type"> & {
  type: "track" | "album" | "artist";
  artist_type?: string | null;
  country_code?: string | null;
  disambiguation?: string | null;
  first_release_date?: string | null;
  genres?: string[];
  source?: "local" | "starter" | "artist-match" | "deezer";
  source_label?: string;
  score?: number;
  rank?: number | null;
  source_index?: number;
};

export const trackKeys = {
  all: ["tracks"] as const,
  recent: (limit: number) => ["tracks", "recent", limit] as const,
  search: (type: SearchEntityType, query: string) =>
    ["tracks", "search", type, query] as const,
  kocteauSearch: (type: SearchScope, query: string, source: SearchSource = "all") =>
    ["tracks", "kocteau-search", type, query, source] as const,
};

export function recentTracksQueryOptions(limit = 12) {
  return queryOptions({
    queryKey: trackKeys.recent(limit),
    queryFn: () =>
      fetchJson<DiscoveryTrack[]>(`/api/tracks/recent?limit=${limit}`),
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });
}

export function deezerTrackSearchQueryOptions(
  query: string,
  type: SearchEntityType = "track",
) {
  const params = new URLSearchParams({
    q: query,
    type,
  });

  return queryOptions({
    queryKey: trackKeys.search(type, query),
    queryFn: async ({ signal }) => {
      const payload = await fetchJson<DeezerSearchResult[]>(
        `/api/deezer/search?${params.toString()}`,
        { signal },
      );

      return Array.isArray(payload) ? payload : [];
    },
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    placeholderData: keepPreviousData,
    // The provider already owns retries; recover failed searches explicitly.
    retry: false,
    retryOnMount: false,
    refetchOnMount: (query) => query.state.status === "success",
    refetchOnWindowFocus: (query) => query.state.status === "success",
    refetchOnReconnect: (query) => query.state.status === "success",
  });
}

export function kocteauTrackSearchQueryOptions(
  query: string,
  type: SearchScope = "track",
  source: SearchSource = "all",
) {
  const params = new URLSearchParams({
    q: query,
    type,
    source,
  });

  return queryOptions({
    queryKey: trackKeys.kocteauSearch(type, query, source),
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const response = await fetchJsonResponse<KocteauSearchResult[]>(
        `/api/search?${params.toString()}`,
        { signal },
      );

      return {
        results: Array.isArray(response.data) ? response.data : [],
        readiness: readSearchReadiness(response.headers),
      };
    },
    staleTime: (query) => query.state.data?.readiness.status === "fresh" ? 60_000 : 0,
    // A degraded 200 retains usable results, but must not silently retry on remount/reconnect.
    refetchOnMount: (query) => query.state.data?.readiness.status === "fresh",
    refetchOnReconnect: (query) => query.state.data?.readiness.status === "fresh",
    gcTime: 10 * 60_000,
    retry: false,
    retryOnMount: false,
  });
}
