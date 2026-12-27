import {
  DeezerRequestError,
  fetchDeezerJson,
  fetchValidatedDeezerJson,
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
type DeezerResourceOptions = DeezerSearchOptions & { throwOnError?: boolean; validatedCache?: boolean };

export function isDeezerProviderId(value: string) {
  return /^[1-9]\d{0,19}$/.test(value);
}

function hasDeezerApiError(payload: { error?: unknown }) {
  return Object.prototype.hasOwnProperty.call(payload, "error");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function validProviderIdentity(value: unknown): boolean {
  return (typeof value === "string" || typeof value === "number") &&
    isDeezerProviderId(String(value));
}

function optionalStrings(value: Record<string, unknown>, keys: string[]) {
  return keys.every((key) => value[key] == null || typeof value[key] === "string");
}

function optionalMetadata(value: unknown, keys: string[]) {
  return value == null || (isRecord(value) &&
    (value.id == null || validProviderIdentity(value.id)) &&
    optionalStrings(value, keys));
}

function validResource(
  value: unknown,
  kind: "track" | "album" | "artist",
  expectedId?: string,
) {
  if (!isRecord(value) || !validProviderIdentity(value.id) ||
      (expectedId !== undefined && String(value.id) !== expectedId)) return false;
  const label = value[kind === "artist" ? "name" : "title"];
  if (typeof label !== "string" || !label.trim()) return false;
  if (kind === "artist") return optionalStrings(value, ["link", "picture", "picture_medium"]);
  if (!optionalMetadata(value.artist, ["name", "picture", "picture_medium"])) return false;
  const albumFields = ["title", "link", "cover", "cover_medium", "release_date", "record_type"];
  if (kind === "track") {
    return optionalStrings(value, ["link", "release_date", "isrc"]) &&
      optionalMetadata(value.album, albumFields);
  }
  const genres = value.genres;
  return optionalStrings(value, albumFields) && (genres == null ||
    (isRecord(genres) && (genres.data == null || (Array.isArray(genres.data) &&
      genres.data.every((genre) => isRecord(genre) && optionalStrings(genre, ["name"]))))));
}

// Missing or malformed collection envelopes are not successful empty lists.
function validDiscoveryPayload(value: unknown, scope: string, url: string) {
  if (!isRecord(value) || Object.hasOwn(value, "error")) return false;
  const expectedId = new URL(url).pathname.split("/").at(-1);
  if (scope === "track" || scope === "album" || scope === "artist") {
    return validResource(value, scope, expectedId);
  }
  const kind = scope === "related_artists" ? "artist" : scope === "artist_albums" ? "album" : "track";
  return Array.isArray(value.data) && value.data.every((item) => validResource(item, kind));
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
    validatedCache = false,
  }: DeezerFetchOptions & { scope: string; throwOnError?: boolean; validatedCache?: boolean },
): Promise<T | null> {
  try {
    const options = { errorMessage, revalidate, retryDelays, signal };
    const json = validatedCache
      ? await fetchValidatedDeezerJson<T>(url, options, (value) => validDiscoveryPayload(value, scope, url))
      : await fetchDeezerJson<T>(url, options);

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
  { signal, throwOnError = false, validatedCache = false }: DeezerResourceOptions = {},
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
      validatedCache,
    },
  );

  if (json && throwOnError && (String(json.id) !== artistId || !json.name)) {
    throw new DeezerRequestError("Invalid Deezer artist response");
  }
  return json ? mapDeezerArtist(json) : null;
}

export async function getDeezerAlbum(
  albumId: string,
  { signal, throwOnError = false, validatedCache = false }: DeezerResourceOptions = {},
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
      validatedCache,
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
  { signal, throwOnError = false, validatedCache = false }: DeezerResourceOptions = {},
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
      validatedCache,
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
  { signal, throwOnError = false, validatedCache = false }: DeezerResourceOptions = {},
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
      validatedCache,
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
  { signal, throwOnError = false, validatedCache = false }: DeezerResourceOptions = {},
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
      validatedCache,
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
  { signal, throwOnError = false, validatedCache = false }: DeezerResourceOptions = {},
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
      validatedCache,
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
  { signal, throwOnError = false, validatedCache = false }: DeezerResourceOptions = {},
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
      validatedCache,
    },
  );

  if (!json || String(json.id) !== providerId || !json.title) {
    if (json && throwOnError) {
      throw new DeezerRequestError("Invalid Deezer track response");
    }
    return null;
  }

  return mapDeezerTrack(json);
}
