import "server-only";

import {
  getCandidateSourceTracks,
  type DeezerCandidateContextArtist,
} from "@/lib/deezer-candidate-source";
import {
  getDeezerErrorDetails,
  getDeezerTrack,
  isDeezerProviderId,
  type DeezerTrackResult,
} from "@/lib/deezer";
import { measureServerTask } from "@/lib/perf";
import {
  getEntityTasteTags,
  type EntityPage,
  type EntityTasteTag,
} from "@/lib/queries/entities";
import {
  getTrackRecommendationQueryLabel,
  selectTrackRecommendationGroups,
  type TrackRecommendationCandidate,
  type TrackRecommendationGroup,
} from "@/lib/recommendations/track-recommendation-ranking";
import { getArtistPageById } from "@/lib/queries/artists";
import { markTrackRecommendations } from "@/lib/runtime/catalog-measurement";
import { supabasePublic } from "@/lib/supabase/public";
import { buildEntityCanonicalPath } from "@/lib/seo-routes";

export type TrackRecommendation = TrackRecommendationCandidate;
export type { TrackRecommendationGroup };

type EntityLinkRow = {
  id: string;
  provider: string;
  provider_id: string;
  type: "track" | "album";
  title: string;
  artist_name: string | null;
};

type LocalSignalRow = {
  weight: number;
  preference_tags: {
    id: string;
    kind: EntityTasteTag["kind"];
    label: string;
  } | null;
  entities: {
    id: string;
    provider: string;
    provider_id: string;
    type: "track" | "album";
    title: string;
    artist_name: string | null;
    cover_url: string | null;
    deezer_url: string | null;
  } | null;
};

type TrackRecommendationOptions = {
  currentEntityId?: string | null;
  currentProviderId: string;
  title: string;
  artistName?: string | null;
  tags?: EntityTasteTag[];
  limit?: number;
  includeLocalSignals?: boolean;
  includeRelatedCandidates?: boolean;
  resolveLocalLinks?: boolean;
  includeDeepCuts?: boolean;
  resolveCatalogContext?: boolean;
  contextArtist?: DeezerCandidateContextArtist | null;
  signal?: AbortSignal;
  onProviderError?: () => void;
  visiblePerGroup?: number;
};

const defaultRecommendationLimit = 18;

async function resolveSignalContext({
  currentEntityId,
  currentProviderId,
  tags,
}: {
  currentEntityId?: string | null;
  currentProviderId: string;
  tags: EntityTasteTag[] | undefined;
}) {
  if (currentEntityId && tags !== undefined) {
    return { entityId: currentEntityId, tags };
  }

  let entityId = currentEntityId ?? null;

  if (!entityId) {
    const supabase = supabasePublic();
    const { data, error } = await supabase
      .from("entities")
      .select("id")
      .eq("provider", "deezer")
      .eq("type", "track")
      .eq("provider_id", currentProviderId)
      .maybeSingle<{ id: string }>();

    if (error) {
      console.warn("[track-recommendations.resolveSignalContext] lookup failed", {
        code: error.code ?? null,
        message: error.message ?? null,
        currentProviderId,
      });
    }

    entityId = data?.id ?? null;
  }

  if (!entityId || tags !== undefined) {
    return { entityId, tags: tags ?? [] };
  }

  return {
    entityId,
    tags: await getEntityTasteTags(entityId),
  };
}

function getContextArtistFromTrack(
  track: DeezerTrackResult | null,
): DeezerCandidateContextArtist | null {
  if (!track?.artist_id || !track.artist_name) {
    return null;
  }

  return {
    id: track.artist_id,
    name: track.artist_name,
    fan_count: track.artist_fan_count,
  };
}

function getSignalMatchReason(labels: string[]) {
  const [primaryLabel] = labels;

  if (!primaryLabel) {
    return "Shared Kocteau taste signal.";
  }

  return `Also tagged ${primaryLabel.toLowerCase()}.`;
}

function getNumber(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isObviousCatalogCandidate(track: DeezerTrackResult) {
  const rank = getNumber(track.rank);
  const fanCount = getNumber(track.artist_fan_count);

  return rank !== null && fanCount !== null && rank >= 900_000 && fanCount >= 750_000;
}

function getDeezerCandidateScore(track: DeezerTrackResult) {
  const rank = getNumber(track.rank);
  const fanCount = getNumber(track.artist_fan_count);
  let score = 50;

  if (fanCount !== null) {
    if (fanCount <= 25_000) {
      score += 18;
    } else if (fanCount <= 250_000) {
      score += 10;
    } else if (fanCount >= 1_000_000) {
      score -= 18;
    }
  }

  if (rank !== null) {
    if (rank <= 150_000) {
      score += 8;
    } else if (rank >= 750_000) {
      score -= 14;
    }
  }

  return score;
}

function getDeezerCandidateReason(track: DeezerTrackResult) {
  const fanCount = getNumber(track.artist_fan_count);

  if (fanCount !== null && fanCount <= 250_000) {
    return "A smaller artist in the same catalog neighborhood.";
  }

  return "Connected through the same artist orbit.";
}

function mapDeezerRelatedCandidate(track: DeezerTrackResult): TrackRecommendationCandidate {
  return {
    id: `deezer-related:${track.provider_id}`,
    provider: "deezer",
    provider_id: track.provider_id,
    type: "track",
    title: track.title,
    artist_name: track.artist_name,
    artist_provider_id: track.artist_id,
    cover_url: track.cover_url,
    deezer_url: track.deezer_url,
    href: `/track/deezer/${track.provider_id}`,
    reason: getDeezerCandidateReason(track),
    source: "deezer-related",
    sourceLabel: "Nearby",
    score: getDeezerCandidateScore(track),
    catalogRank: track.rank,
    artistFanCount: track.artist_fan_count,
  };
}

function mapDeezerDeepCutCandidate(
  track: DeezerTrackResult,
  seedLabel: string,
  position: number,
): TrackRecommendationCandidate {
  return {
    id: `deezer-deep-cut:${track.provider_id}`,
    provider: "deezer",
    provider_id: track.provider_id,
    type: "track",
    title: track.title,
    artist_name: track.artist_name,
    artist_provider_id: track.artist_id,
    cover_url: track.cover_url,
    deezer_url: track.deezer_url,
    href: `/track/deezer/${track.provider_id}`,
    reason: `Past the usual entry points in ${seedLabel}'s catalog.`,
    source: "deezer-deep-cut",
    sourceLabel: "Deep cut",
    score: 72 - Math.min(position, 24),
    catalogRank: track.rank,
    artistFanCount: track.artist_fan_count,
  };
}

async function getLocalSignalCandidates({
  currentEntityId,
  currentProviderId,
  tags,
  limit,
}: {
  currentEntityId?: string | null;
  currentProviderId: string;
  tags: EntityTasteTag[];
  limit: number;
}): Promise<TrackRecommendationCandidate[]> {
  if (!currentEntityId || tags.length === 0) {
    return [];
  }

  const currentTags = new Map(tags.map((tag) => [tag.id, tag]));
  const tagIds = Array.from(currentTags.keys());
  const supabase = supabasePublic();
  const { data, error } = await supabase
    .from("entity_preference_tags")
    .select(
      `
        weight,
        preference_tags (
          id,
          kind,
          label
        ),
        entities!inner (
          id,
          provider,
          provider_id,
          type,
          title,
          artist_name,
          cover_url,
          deezer_url
        )
      `,
    )
    .in("tag_id", tagIds)
    .neq("entity_id", currentEntityId)
    .eq("entities.provider", "deezer")
    .eq("entities.type", "track")
    .returns<LocalSignalRow[]>();

  if (error) {
    console.error("[track-recommendations.getLocalSignalCandidates] failed", {
      code: error.code ?? null,
      message: error.message ?? null,
      currentEntityId,
    });

    return [];
  }

  const scoredByEntityId = new Map<
    string,
    {
      entity: NonNullable<LocalSignalRow["entities"]>;
      labels: string[];
      score: number;
    }
  >();

  (data ?? []).forEach((row) => {
    if (!row.entities || !row.preference_tags) {
      return;
    }

    if (row.entities.provider_id === currentProviderId) {
      return;
    }

    const currentTag = currentTags.get(row.preference_tags.id);
    const score = Math.max(0.1, row.weight) * Math.max(0.1, currentTag?.weight ?? 1);
    const existing = scoredByEntityId.get(row.entities.id);

    if (!existing) {
      scoredByEntityId.set(row.entities.id, {
        entity: row.entities,
        labels: [row.preference_tags.label],
        score,
      });
      return;
    }

    existing.score += score;

    if (!existing.labels.includes(row.preference_tags.label)) {
      existing.labels.push(row.preference_tags.label);
    }
  });

  return Array.from(scoredByEntityId.values())
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(({ entity, labels, score }) => ({
      id: entity.id,
      provider: "deezer",
      provider_id: entity.provider_id,
      type: "track",
      title: entity.title,
      artist_name: entity.artist_name,
      cover_url: entity.cover_url,
      deezer_url: entity.deezer_url,
      href: buildEntityCanonicalPath(entity),
      reason: getSignalMatchReason(labels),
      source: "local-signal",
      sourceLabel: "Kocteau signal",
      score,
      catalogRank: null,
      artistFanCount: null,
    }));
}

async function getDeezerCandidateRecommendations({
  currentProviderId,
  query,
  limit,
  contextArtist,
  signal,
  onProviderError,
}: {
  currentProviderId: string;
  query: string;
  limit: number;
  contextArtist: DeezerCandidateContextArtist | null;
  signal?: AbortSignal;
  onProviderError?: () => void;
}) {
  const sourceTracks = await getCandidateSourceTracks({
    mode: "related",
    query,
    limit: Math.max(limit * 3, 12),
    contextArtist,
    options: { signal, onError: onProviderError },
  });
  const seenProviderIds = new Set([currentProviderId]);

  return sourceTracks.tracks
    .filter((track) => {
      if (seenProviderIds.has(track.provider_id)) {
        return false;
      }

      seenProviderIds.add(track.provider_id);
      return !isObviousCatalogCandidate(track);
    })
    .map(mapDeezerRelatedCandidate)
    .sort((left, right) => right.score - left.score)
    .slice(0, Math.max(limit * 2, 12));
}

async function getDeezerDeepCutRecommendations({
  currentProviderId,
  query,
  limit,
  contextArtist,
  signal,
  onProviderError,
}: {
  currentProviderId: string;
  query: string;
  limit: number;
  contextArtist: DeezerCandidateContextArtist | null;
  signal?: AbortSignal;
  onProviderError?: () => void;
}) {
  const sourceTracks = await getCandidateSourceTracks({
    mode: "deep-cut",
    query,
    limit: Math.max(limit * 3, 18),
    contextArtist,
    options: { signal, onError: onProviderError },
  });
  const seenProviderIds = new Set([currentProviderId]);

  return sourceTracks.tracks
    .filter((track) => {
      if (seenProviderIds.has(track.provider_id)) {
        return false;
      }

      seenProviderIds.add(track.provider_id);
      return true;
    })
    .map((track, position) =>
      mapDeezerDeepCutCandidate(track, sourceTracks.seedLabel, position),
    )
    .slice(0, Math.max(limit * 2, 12));
}

async function resolveRecommendationLinks(groups: TrackRecommendationGroup[]) {
  const providerIds = Array.from(
    new Set(
      groups.flatMap((group) =>
        group.recommendations.filter((track) => track.source !== "local-signal").map((track) => track.provider_id),
      ),
    ),
  );

  if (providerIds.length === 0) {
    return groups;
  }

  const supabase = supabasePublic();
  const { data, error } = await supabase
    .from("entities")
    .select("id, provider, provider_id, type, title, artist_name")
    .eq("provider", "deezer")
    .eq("type", "track")
    .in("provider_id", providerIds)
    .returns<EntityLinkRow[]>();

  if (error) {
    console.error("[track-recommendations.resolveRecommendationLinks] failed", {
      code: error.code ?? null,
      message: error.message ?? null,
      providerCount: providerIds.length,
    });

    return groups;
  }

  const localEntityByProviderId = new Map((data ?? []).map((entity) => [entity.provider_id, entity]));

  return groups.map((group) => ({
    ...group,
    recommendations: group.recommendations.map((track) => {
      if (track.source === "local-signal") return track;
      const entity = localEntityByProviderId.get(track.provider_id);

      if (!entity) {
        return track;
      }

      return {
        ...track,
        href: buildEntityCanonicalPath(entity),
      };
    }),
  }));
}

export async function getTrackRecommendations({
  currentEntityId,
  currentProviderId,
  title,
  artistName,
  tags,
  limit = defaultRecommendationLimit,
  includeLocalSignals = true,
  includeRelatedCandidates = true,
  resolveLocalLinks = true,
  includeDeepCuts = true,
  resolveCatalogContext = true,
  contextArtist: knownArtist,
  signal,
  onProviderError,
  visiblePerGroup,
}: TrackRecommendationOptions) {
  return measureServerTask(
    "getTrackRecommendations",
    async () => {
      const requestedLimit = Math.max(1, Math.min(limit, 24));
      const localSignalCandidatesPromise = includeLocalSignals
        ? resolveSignalContext({
            currentEntityId,
            currentProviderId,
            tags,
          }).then((signalContext) =>
            getLocalSignalCandidates({
              currentEntityId: signalContext.entityId,
              currentProviderId,
              tags: signalContext.tags,
              limit: requestedLimit,
            }),
          )
        : Promise.resolve([]);
      const catalogCandidatesPromise = (async (): Promise<readonly [TrackRecommendationCandidate[], TrackRecommendationCandidate[]]> => {
        if (!includeRelatedCandidates && !includeDeepCuts) return [[], []] as const;
        const catalogTrack = !knownArtist && resolveCatalogContext
          ? await getDeezerTrack(currentProviderId, { signal, throwOnError: Boolean(onProviderError) }).catch(() => {
              onProviderError?.();
              return null;
            })
          : null;
        const contextArtist = knownArtist ?? getContextArtistFromTrack(catalogTrack);
        const queryLabel = getTrackRecommendationQueryLabel({
          title,
          artistName: contextArtist?.name ?? artistName,
        });
        const [relatedCandidates, deepCutCandidates] = await Promise.all([
          includeRelatedCandidates
            ? getDeezerCandidateRecommendations({
                currentProviderId,
                query: queryLabel,
                limit: requestedLimit,
                contextArtist,
                signal,
                onProviderError,
              }).catch((error) => {
                onProviderError?.();
                console.warn(
                  "[track-recommendations.deezer] skipped related candidates",
                  {
                    currentProviderId,
                    ...getDeezerErrorDetails(error),
                  },
                );

                return [];
              })
            : Promise.resolve([]),
          includeDeepCuts
            ? getDeezerDeepCutRecommendations({
                currentProviderId,
                query: queryLabel,
                limit: requestedLimit,
                contextArtist,
                signal,
                onProviderError,
              }).catch((error) => {
                onProviderError?.();
                console.warn("[track-recommendations.deezer] skipped deep-cut candidates", {
                  currentProviderId,
                  ...getDeezerErrorDetails(error),
                });

                return [];
              })
            : Promise.resolve([]),
        ]);

        return [relatedCandidates, deepCutCandidates] as const;
      })();
      const [localSignalCandidates, [relatedCandidates, deepCutCandidates]] =
        await Promise.all([localSignalCandidatesPromise, catalogCandidatesPromise]);

      const groups = selectTrackRecommendationGroups({
        currentProviderId,
        relatedCandidates,
        localSignalCandidates,
        deepCutCandidates,
        perGroupLimit: Math.max(2, Math.min(4, Math.ceil(requestedLimit / 4))),
      });

      // Keep the production selection order, including its cross-group diversity budget.
      const visibleGroups = visiblePerGroup === undefined ? groups : groups.map((group) => ({
        ...group, recommendations: group.recommendations.slice(0, visiblePerGroup),
      }));
      return resolveLocalLinks ? resolveRecommendationLinks(visibleGroups) : visibleGroups;
    },
    {
      currentEntityId,
      currentProviderId,
      tagCount: tags?.length ?? 0,
      limit,
      includeLocalSignals,
      includeRelatedCandidates,
      resolveLocalLinks,
      includeDeepCuts,
      resolveCatalogContext,
    },
  );
}

export function canExpandTrackMusicMap(entity: EntityPage) {
  return entity.type === "track" && entity.provider === "deezer" && isDeezerProviderId(entity.provider_id);
}

export async function getTrackMusicMap(entity: EntityPage, expanded = false) {
  const artist = expanded && entity.artist_id ? await getArtistPageById(entity.artist_id) : null;
  const contextArtist = artist?.provider === "deezer" && isDeezerProviderId(artist.provider_id)
    ? { id: artist.provider_id, name: artist.name, fan_count: null }
    : null;
  let providerFailed = false;
  const groups = await getTrackRecommendations({
    currentEntityId: entity.id,
    currentProviderId: entity.provider_id,
    title: entity.title,
    artistName: entity.artist_name,
    contextArtist,
    includeRelatedCandidates: expanded,
    includeDeepCuts: expanded,
    resolveLocalLinks: expanded,
    signal: expanded ? AbortSignal.timeout(4_500) : undefined,
    onProviderError: expanded ? () => { providerFailed = true; } : undefined,
    visiblePerGroup: 3,
  });
  markTrackRecommendations(groups.reduce((count, group) => count + group.recommendations.length, 0), providerFailed);
  return { groups, providerFailed };
}
