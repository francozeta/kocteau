"use client";

import { useDeferredValue } from "react";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { SearchScope } from "@/lib/search-types";
import { kocteauTrackSearchQueryOptions, type KocteauSearchResult } from "@/queries/tracks";

export type { KocteauSearchResult } from "@/queries/tracks";

type UseKocteauSearchOptions = {
  query: string;
  type?: SearchScope;
  enabled?: boolean;
  debounceMs?: number;
};

const emptyResults: KocteauSearchResult[] = [];

export function useKocteauSearch({
  query,
  type = "track",
  enabled = true,
  debounceMs = 300,
}: UseKocteauSearchOptions) {
  const trimmedQuery = query.trim();
  const deferredQuery = useDeferredValue(trimmedQuery);
  const debouncedQuery = useDebouncedValue(deferredQuery, debounceMs);
  const isCurrentQuery = trimmedQuery === debouncedQuery;
  const searchEnabled = enabled && debouncedQuery.length >= 2 && isCurrentQuery;
  const search = useQuery({
    ...kocteauTrackSearchQueryOptions(debouncedQuery, type),
    enabled: searchEnabled,
  });

  const data = searchEnabled ? search.data?.results ?? emptyResults : emptyResults;
  const error = searchEnabled && !search.isFetching && data.length === 0 ? search.error : null;

  return {
    data,
    isFetching: enabled && trimmedQuery.length >= 2 && (!isCurrentQuery || search.isFetching),
    isPlaceholderData: false,
    error,
    isError: Boolean(error),
    readiness: search.data?.readiness,
    isDegraded: searchEnabled && (search.isError || search.data?.readiness.status === "degraded"),
    refetch: () => search.refetch(),
  };
}
