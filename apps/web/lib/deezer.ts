import {
  DeezerRequestError,
  fetchDeezerJson,
  getDeezerErrorDetails,
  type DeezerFetchOptions,
} from "./deezer/request";

export { DeezerRequestError, getDeezerErrorDetails } from "./deezer/request";

export type DeezerTrackResult = {
  provider: "deezer";
  provider_id: string;
  type: "track";
  title: string;
  artist_name: string | null;
  artist_id: string | null;
  artist_picture_url?: string | null;
  artist_fan_count: number | null;
  album_id?: string | null;
  album_title?: string | null;
  album_deezer_url?: string | null;
  album_record_type?: string | null;
  album_release_date?: string | null;
  cover_url: string | null;
  deezer_url: string | null;
  release_date?: string | null;
  isrc?: string | null;
  duration_seconds?: number | null;
  rank: number | null;
  // Only populated for private source research, not public catalog responses.
  contributors?: { id: string; name: string; role: string }[] | null;
};

export type DeezerArtistResult = {
  provider: "deezer";
  id: string;
  name: string;
  fan_count: number | null;
  picture_url: string | null;
  deezer_url: string | null;
};

export type DeezerAlbumResult = {
  provider: "deezer";
  id: string;
  title: string;
  artist_id: string | null;
  artist_name: string | null;
  cover_url: string | null;
  deezer_url: string | null;
  record_type: string | null;
  release_date: string | null;
  genres?: string[];
};

type DeezerTrackApiItem = {
  id: number | string;
  title: string;
  link?: string | null;
  rank?: number | null;
  isrc?: string | null;
  duration?: number | null;
  contributors?: unknown;
  artist?: {
    id?: number | string | null;
    name?: string | null;
    nb_fan?: number | null;
    picture_medium?: string | null;
    picture?: string | null;
  } | null;
  album?: {
    id?: number | string | null;
    title?: string | null;
    link?: string | null;
    cover_medium?: string | null;
    cover?: string | null;
    release_date?: string | null;
    record_type?: string | null;
  } | null;
  release_date?: string | null;
};

type DeezerSearchResponse = {
  data?: DeezerTrackApiItem[];
  error?: unknown;
};

type DeezerArtistApiItem = {
  id: number | string;
  name?: string | null;
  nb_fan?: number | null;
  picture_medium?: string | null;
  picture?: string | null;
  link?: string | null;
};

type DeezerArtistSearchResponse = {
  data?: DeezerArtistApiItem[];
  error?: unknown;
};

type DeezerRelatedArtistsResponse = {
  data?: DeezerArtistApiItem[];
};

type DeezerArtistTopTracksResponse = {
  data?: DeezerTrackApiItem[];
};

type DeezerAlbumApiItem = {
  id: number | string;
  title?: string | null;
  link?: string | null;
  cover_medium?: string | null;
  cover?: string | null;
  record_type?: string | null;
  release_date?: string | null;
  genres?: { data?: Array<{ name?: string }> };
  artist?: {
    id?: number | string | null;
    name?: string | null;
  } | null;
};

type DeezerAlbumSearchResponse = {
  data?: DeezerAlbumApiItem[];
  error?: unknown;
};

type DeezerArtistAlbumsResponse = {
  data?: DeezerAlbumApiItem[];
};

type DeezerAlbumTracksResponse = {
  data?: DeezerTrackApiItem[];
};

type DeezerTrackMapOptions = {
  artist_id?: string | null;
  artist_name?: string | null;
  artist_fan_count?: number | null;
  artist_picture_url?: string | null;
  album_id?: string | null;
  album_title?: string | null;
  album_deezer_url?: string | null;
  album_record_type?: string | null;
  cover_url?: string | null;
};

const deezerSearchRetryDelaysMs = [250, 700] as const;
const deezerResourceRetryDelaysMs = [300] as const;
const deezerResourceRevalidateSeconds = 24 * 60 * 60;

type DeezerSearchOptions = { signal?: AbortSignal };
// Strict lookups surface failures without the optional-resource retry, except
// artist top tracks, which explicitly retain their enrichment retry policy.
type DeezerResourceOptions = DeezerSearchOptions & { throwOnError?: boolean };

export function isDeezerProviderId(value: string) {
  return /^[1-9]\d{0,19}$/.test(value);
}

function hasDeezerApiError(payload: { error?: unknown }) {
  return Object.prototype.hasOwnProperty.call(payload, "error");
}

async function fetchOptionalDeezerJson<T extends { error?: unknown }>(
  url: string,
  {
    errorMessage,
    revalidate,
    scope,
    throwOnError = false,
    retryDelays = throwOnError ? [] : deezerResourceRetryDelaysMs,
    signal,
  }: DeezerFetchOptions & { scope: string; throwOnError?: boolean },
): Promise<T | null> {
  try {
    const json = await fetchDeezerJson<T>(url, {
      errorMessage,
      revalidate,
      retryDelays,
      signal,
    });

    if (hasDeezerApiError(json)) {
      if (throwOnError) {
        throw new DeezerRequestError(errorMessage);
      }
      return null;
    }

    return json;
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof DeezerRequestError && error.status === 404) {
      return null;
    }
    if (throwOnError) {
      throw error;
    }
    console.warn(`[deezer.${scope}] unavailable`, getDeezerErrorDetails(error));
    return null;
  }
}

function getOptionalNumber(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function mapDeezerContributors(value: unknown): DeezerTrackResult["contributors"] {
  if (value === undefined) return undefined;
  // Never truncate the credit and accidentally treat it as complete.
  if (!Array.isArray(value) || !value.length || value.length > 16) return null;
  const credits: NonNullable<DeezerTrackResult["contributors"]> = [];
  for (const item of value) {
    if (!item || typeof item !== "object" ||
        !["number", "string"].includes(typeof item.id) ||
        (typeof item.id === "number" && !Number.isSafeInteger(item.id)) ||
        !isDeezerProviderId(String(item.id)) ||
        typeof item.name !== "string" || !item.name.trim() || item.name.length > 200 ||
        typeof item.role !== "string" || !item.role.trim() || item.role.length > 64) return null;
    credits.push({ id: String(item.id), name: item.name.trim(), role: item.role.trim() });
  }
  return credits;
}

function mapDeezerTrack(
  item: DeezerTrackApiItem,
  options: DeezerTrackMapOptions = {},
): DeezerTrackResult {
  return {
    provider: "deezer",
    provider_id: String(item.id),
    type: "track",
    title: item.title,
    artist_name: item.artist?.name ?? options.artist_name ?? null,
    artist_id: options.artist_id ?? (item.artist?.id ? String(item.artist.id) : null),
    artist_picture_url:
      options.artist_picture_url ?? item.artist?.picture_medium ?? item.artist?.picture ?? null,
    artist_fan_count:
      options.artist_fan_count ?? getOptionalNumber(item.artist?.nb_fan),
    album_id: options.album_id ?? (item.album?.id ? String(item.album.id) : null),
    album_title: options.album_title ?? item.album?.title ?? null,
    album_deezer_url: options.album_deezer_url ?? item.album?.link ?? null,
    album_record_type: options.album_record_type ?? item.album?.record_type ?? null,
    album_release_date: item.album?.release_date ?? null,
    cover_url: item.album?.cover_medium ?? item.album?.cover ?? options.cover_url ?? null,
    deezer_url: item.link ?? null,
    release_date: item.release_date ?? item.album?.release_date ?? null,
    isrc: item.isrc ?? null,
    duration_seconds: getOptionalNumber(item.duration),
    rank: getOptionalNumber(item.rank),
  };
}

export async function searchDeezerTracks(
  query: string,
  limit = 12,
  { signal }: DeezerSearchOptions = {},
): Promise<DeezerTrackResult[]> {
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=${limit}`;
  const json = await fetchDeezerJson<DeezerSearchResponse>(url, {
    errorMessage: "Deezer search request failed",
    revalidate: 60,
    retryDelays: deezerSearchRetryDelaysMs,
    signal,
  });

  if (hasDeezerApiError(json)) {
    throw new DeezerRequestError("Deezer search request failed");
  }

  return (json.data ?? []).map((item) => mapDeezerTrack(item));
}

function mapDeezerArtist(item: DeezerArtistApiItem): DeezerArtistResult | null {
  if (!item.id || !item.name) {
    return null;
  }

  return {
    provider: "deezer",
    id: String(item.id),
    name: item.name,
    fan_count: getOptionalNumber(item.nb_fan),
    picture_url: item.picture_medium ?? item.picture ?? null,
    deezer_url: item.link ?? null,
  };
}

export async function searchDeezerArtists(
  query: string,
  limit = 3,
  { signal }: DeezerSearchOptions = {},
): Promise<DeezerArtistResult[]> {
  const url = `https://api.deezer.com/search/artist?q=${encodeURIComponent(query)}&limit=${limit}`;
  const json = await fetchDeezerJson<DeezerArtistSearchResponse>(url, {
    errorMessage: "Deezer artist request failed",
    revalidate: 300,
    retryDelays: deezerSearchRetryDelaysMs,
    signal,
  });

  if (hasDeezerApiError(json)) {
    throw new DeezerRequestError("Deezer artist request failed");
  }

  return (json.data ?? []).flatMap((item) => {
    const artist = mapDeezerArtist(item);
    return artist ? [artist] : [];
  });
}

function mapDeezerAlbum(item: DeezerAlbumApiItem): DeezerAlbumResult | null {
  if (!item.id || !item.title) {
    return null;
  }

  return {
    provider: "deezer",
    id: String(item.id),
    title: item.title,
    artist_id: item.artist?.id ? String(item.artist.id) : null,
    artist_name: item.artist?.name ?? null,
    cover_url: item.cover_medium ?? item.cover ?? null,
    deezer_url: item.link ?? null,
    record_type: item.record_type ?? null,
    release_date: item.release_date ?? null,
    genres: (item.genres?.data ?? []).flatMap((genre) => genre.name?.trim() ? [genre.name.trim()] : []),
  };
}

export async function searchDeezerAlbums(
  query: string,
  limit = 12,
  { signal }: DeezerSearchOptions = {},
): Promise<DeezerAlbumResult[]> {
  const url = `https://api.deezer.com/search/album?q=${encodeURIComponent(query)}&limit=${limit}`;
  const json = await fetchDeezerJson<DeezerAlbumSearchResponse>(url, {
    errorMessage: "Deezer album search request failed",
    revalidate: 300,
    retryDelays: deezerSearchRetryDelaysMs,
    signal,
  });

  if (hasDeezerApiError(json)) {
    throw new DeezerRequestError("Deezer album search request failed");
  }

  return (json.data ?? []).flatMap((item) => {
    const album = mapDeezerAlbum(item);
    return album ? [album] : [];
  });
}

export async function getDeezerArtist(
  artistId: string,
  { signal, throwOnError = false }: DeezerResourceOptions = {},
): Promise<DeezerArtistResult | null> {
  if (!isDeezerProviderId(artistId)) {
    return null;
  }

  const url = `https://api.deezer.com/artist/${encodeURIComponent(artistId)}`;
  const json = await fetchOptionalDeezerJson<DeezerArtistApiItem & { error?: unknown }>(
    url,
    {
      errorMessage: "Deezer artist request failed",
      revalidate: deezerResourceRevalidateSeconds,
      scope: "artist",
      signal,
      throwOnError,
    },
  );

  if (json && throwOnError && (String(json.id) !== artistId || !json.name)) {
    throw new DeezerRequestError("Invalid Deezer artist response");
  }
  return json ? mapDeezerArtist(json) : null;
}

export async function getDeezerAlbum(
  albumId: string,
  { signal, throwOnError = false }: DeezerResourceOptions = {},
): Promise<DeezerAlbumResult | null> {
  if (!isDeezerProviderId(albumId)) {
    if (throwOnError) {
      throw new DeezerRequestError("Invalid Deezer album identity");
    }
    return null;
  }

  const url = `https://api.deezer.com/album/${encodeURIComponent(albumId)}`;
  const json = await fetchOptionalDeezerJson<DeezerAlbumApiItem & { error?: unknown }>(
    url,
    {
      errorMessage: "Deezer album request failed",
      revalidate: deezerResourceRevalidateSeconds,
      scope: "album",
      signal,
      throwOnError,
    },
  );

  if (json && throwOnError && (String(json.id) !== albumId || !json.title)) {
    throw new DeezerRequestError("Invalid Deezer album response");
  }

  return json ? mapDeezerAlbum(json) : null;
}

export async function getDeezerRelatedArtists(
  artistId: string,
  limit = 8,
  { signal, throwOnError = false }: DeezerResourceOptions = {},
): Promise<DeezerArtistResult[]> {
  const url = `https://api.deezer.com/artist/${encodeURIComponent(artistId)}/related?limit=${limit}`;
  const json = await fetchOptionalDeezerJson<DeezerRelatedArtistsResponse & { error?: unknown }>(
    url,
    {
      errorMessage: "Deezer related artists request failed",
      revalidate: 300,
      scope: "related_artists",
      signal,
      throwOnError,
    },
  );

  if (!json) {
    return [];
  }

  return (json.data ?? []).flatMap((item) => {
    const artist = mapDeezerArtist(item);
    return artist ? [artist] : [];
  });
}

export async function getDeezerArtistAlbums(
  artistId: string,
  limit = 8,
  { signal, throwOnError = false }: DeezerResourceOptions = {},
): Promise<DeezerAlbumResult[]> {
  const url = `https://api.deezer.com/artist/${encodeURIComponent(artistId)}/albums?limit=${limit}`;
  const json = await fetchOptionalDeezerJson<DeezerArtistAlbumsResponse & { error?: unknown }>(
    url,
    {
      errorMessage: "Deezer artist albums request failed",
      revalidate: 300,
      scope: "artist_albums",
      signal,
      throwOnError,
    },
  );

  if (!json) {
    return [];
  }

  return (json.data ?? []).flatMap((item) => {
    const album = mapDeezerAlbum(item);
    return album ? [album] : [];
  });
}

export async function getDeezerArtistTopTracks(
  artist: Pick<DeezerArtistResult, "id" | "fan_count">,
  limit = 6,
  { signal, throwOnError = false }: DeezerSearchOptions & { throwOnError?: boolean } = {},
): Promise<DeezerTrackResult[]> {
  const url = `https://api.deezer.com/artist/${encodeURIComponent(artist.id)}/top?limit=${limit}`;
  const json = await fetchOptionalDeezerJson<DeezerArtistTopTracksResponse & { error?: unknown }>(
    url,
    {
      errorMessage: "Deezer artist top tracks request failed",
      revalidate: 300,
      scope: "artist_top_tracks",
      signal,
      throwOnError,
      retryDelays: deezerResourceRetryDelaysMs,
    },
  );

  if (!json) {
    return [];
  }

  return (json.data ?? []).map((item) =>
    mapDeezerTrack(item, {
      artist_id: artist.id,
      artist_fan_count: artist.fan_count,
    }),
  );
}

export async function getDeezerAlbumTracks(
  album: Pick<
    DeezerAlbumResult,
    "id" | "title" | "cover_url" | "deezer_url" | "record_type"
  >,
  artist: Pick<DeezerArtistResult, "id" | "name" | "fan_count">,
  limit = 12,
  { signal, throwOnError = false }: DeezerResourceOptions = {},
): Promise<DeezerTrackResult[]> {
  const url = `https://api.deezer.com/album/${encodeURIComponent(album.id)}/tracks?limit=${limit}`;
  const json = await fetchOptionalDeezerJson<DeezerAlbumTracksResponse & { error?: unknown }>(
    url,
    {
      errorMessage: "Deezer album tracks request failed",
      revalidate: 300,
      scope: "album_tracks",
      signal,
      throwOnError,
    },
  );

  if (!json) {
    return [];
  }

  return (json.data ?? []).map((item) =>
    mapDeezerTrack(item, {
      artist_id: artist.id,
      artist_name: artist.name,
      artist_fan_count: artist.fan_count,
      album_id: album.id,
      album_title: album.title,
      album_deezer_url: album.deezer_url,
      album_record_type: album.record_type,
      cover_url: album.cover_url,
    }),
  );
}

export async function getDeezerTrack(
  providerId: string,
  { signal, throwOnError = false, includeContributors = false }: DeezerResourceOptions & { includeContributors?: boolean } = {},
): Promise<DeezerTrackResult | null> {
  if (!isDeezerProviderId(providerId)) {
    if (throwOnError) {
      throw new DeezerRequestError("Invalid Deezer track identity");
    }
    return null;
  }

  const url = `https://api.deezer.com/track/${encodeURIComponent(providerId)}`;
  const json = await fetchOptionalDeezerJson<DeezerTrackApiItem & { error?: unknown }>(
    url,
    {
      errorMessage: "Deezer track request failed",
      revalidate: deezerResourceRevalidateSeconds,
      scope: "track",
      signal,
      throwOnError,
    },
  );

  if (!json || String(json.id) !== providerId || !json.title) {
    if (json && throwOnError) {
      throw new DeezerRequestError("Invalid Deezer track response");
    }
    return null;
  }

  const track = mapDeezerTrack(json);
  return includeContributors ? { ...track, contributors: mapDeezerContributors(json.contributors) } : track;
}
