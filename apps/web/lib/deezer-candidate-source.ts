import {
  getDeezerAlbumTracks,
  getDeezerArtistAlbums,
  getDeezerArtistTopTracks,
  getDeezerRelatedArtists,
  searchDeezerArtists,
  searchDeezerTracks,
  type DeezerArtistResult,
  type DeezerTrackResult,
} from "@/lib/deezer";

export type DeezerCandidateContextArtist = Pick<
  DeezerArtistResult,
  "id" | "name" | "fan_count"
>;
export type DeezerCandidateSourceMode = "related" | "related-seed" | "deep-cut";

type DeezerCandidateSeedArtist = DeezerCandidateContextArtist;
type SourceOptions = { signal?: AbortSignal; onError?: () => void };

function keepSuccessfulRead<T>(read: Promise<T[]>, options?: SourceOptions) {
  if (!options?.onError) return read;
  return read.catch(() => {
    options.onError?.();
    return [];
  });
}

function dedupeArtists(artists: DeezerArtistResult[]) {
  const seenArtistIds = new Set<string>();

  return artists.filter((artist) => {
    if (seenArtistIds.has(artist.id)) {
      return false;
    }

    seenArtistIds.add(artist.id);
    return true;
  });
}

function dedupeTracks(tracks: DeezerTrackResult[]) {
  const seenProviderIds = new Set<string>();

  return tracks.filter((track) => {
    if (seenProviderIds.has(track.provider_id)) {
      return false;
    }

    seenProviderIds.add(track.provider_id);
    return true;
  });
}

async function getSeedArtists({
  query,
  limit,
  seedArtist,
  options,
}: {
  query: string;
  limit: number;
  seedArtist?: DeezerCandidateSeedArtist | null;
  options?: SourceOptions;
}) {
  if (seedArtist) {
    return [
      {
        provider: "deezer" as const,
        id: seedArtist.id,
        name: seedArtist.name,
        fan_count: seedArtist.fan_count,
        picture_url: null,
        deezer_url: null,
      },
    ];
  }

  return searchDeezerArtists(query, limit, options);
}

export async function getRelatedSeedTracks({
  query,
  limit,
  seedArtist,
  options,
}: {
  query: string;
  limit: number;
  seedArtist?: DeezerCandidateSeedArtist | null;
  options?: SourceOptions;
}) {
  const seedArtists = await getSeedArtists({ query, limit: 2, seedArtist, options });
  const seedArtistIds = new Set(seedArtists.map((artist) => artist.id));
  const requestOptions = { signal: options?.signal, throwOnError: Boolean(options?.onError) };
  const relatedArtistGroups = await Promise.all(
    seedArtists.map((artist) => keepSuccessfulRead(getDeezerRelatedArtists(artist.id, 8, requestOptions), options)),
  );
  const relatedArtists = dedupeArtists(relatedArtistGroups.flat())
    .filter((artist) => !seedArtistIds.has(artist.id))
    .slice(0, Math.max(limit, 6));
  const trackGroups = await Promise.all(
    relatedArtists.map((artist) => keepSuccessfulRead(getDeezerArtistTopTracks(artist, 2, requestOptions), options)),
  );

  return {
    seedLabel: seedArtists[0]?.name ?? query,
    tracks: dedupeTracks(trackGroups.flat()),
  };
}

export async function getDeepCutTracks({
  query,
  limit,
  seedArtist,
  options,
}: {
  query: string;
  limit: number;
  seedArtist?: DeezerCandidateSeedArtist | null;
  options?: SourceOptions;
}) {
  const [resolvedSeedArtist] = await getSeedArtists({ query, limit: 1, seedArtist, options });

  if (!resolvedSeedArtist) {
    return {
      seedLabel: query,
      tracks: await searchDeezerTracks(query, limit, options),
    };
  }

  const requestOptions = { signal: options?.signal, throwOnError: Boolean(options?.onError) };
  const [topTracks, albums] = await Promise.all([
    keepSuccessfulRead(getDeezerArtistTopTracks(resolvedSeedArtist, 12, requestOptions), options),
    keepSuccessfulRead(getDeezerArtistAlbums(resolvedSeedArtist.id, 10, requestOptions), options),
  ]);
  const topHitIds = new Set(topTracks.slice(0, 5).map((track) => track.provider_id));
  const albumTracks = await Promise.all(
    albums
      .filter((album) => album.record_type === null || album.record_type === "album")
      .slice(0, 5)
      .map((album) => keepSuccessfulRead(getDeezerAlbumTracks(album, resolvedSeedArtist, 12, requestOptions), options)),
  );

  return {
    seedLabel: resolvedSeedArtist.name,
    tracks: dedupeTracks(albumTracks.flat()).filter(
      (track) => !topHitIds.has(track.provider_id),
    ),
  };
}

export async function getCandidateSourceTracks({
  mode,
  query,
  limit,
  seedArtist,
  contextArtist,
  options,
}: {
  mode: DeezerCandidateSourceMode;
  query: string;
  limit: number;
  seedArtist?: DeezerCandidateSeedArtist | null;
  contextArtist?: DeezerCandidateContextArtist | null;
  options?: SourceOptions;
}) {
  const candidateArtist = contextArtist ?? seedArtist;

  if (mode === "deep-cut") {
    return getDeepCutTracks({ query, limit, seedArtist: candidateArtist, options });
  }

  return getRelatedSeedTracks({ query, limit, seedArtist: candidateArtist, options });
}
