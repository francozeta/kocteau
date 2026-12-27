import type { DeezerAlbumResult, DeezerTrackResult } from "../deezer";
import { isDeezerProviderId } from "../deezer";

export type CatalogIdentity = { provider: "deezer"; provider_id: string; type: "track" | "album" };
export type VerifiedCatalogMetadata = CatalogIdentity & {
  title: string;
  artist_name: string | null;
  artist_provider_id: string | null;
  artist_image_url: string | null;
  cover_url: string | null;
  album_provider_id: string | null;
  album_title: string | null;
  album_cover_url: string | null;
  album_record_type: string | null;
  album_release_date: string | null;
};

function text(value: unknown, maxLength: number) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= maxLength ? trimmed : null;
}

function providerId(value: unknown) {
  return typeof value === "string" && isDeezerProviderId(value) ? value : null;
}

// Use the existing image origins, not client-supplied or arbitrary URLs.
function artwork(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (url.hostname === "cdn-images.dzcdn.net" && url.pathname.startsWith("/images/")) return url.href;
  } catch { /* Optional artwork is not identity. */ }
  return null;
}

function date(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value && !value.startsWith("0000") ? value : null;
}

export function verifiedTrack(identity: CatalogIdentity, track: DeezerTrackResult | null): VerifiedCatalogMetadata | null {
  if (!track || identity.type !== "track" || track.provider !== identity.provider ||
    track.type !== identity.type || track.provider_id !== identity.provider_id || !isDeezerProviderId(identity.provider_id)) return null;
  const title = text(track.title, 160);
  if (!title) return null;
  const artistName = text(track.artist_name, 160);
  const albumTitle = text(track.album_title, 160);
  return {
    ...identity, title,
    artist_name: artistName,
    artist_provider_id: artistName ? providerId(track.artist_id) : null,
    artist_image_url: artwork(track.artist_picture_url),
    cover_url: artwork(track.cover_url),
    album_provider_id: albumTitle ? providerId(track.album_id) : null,
    album_title: albumTitle,
    album_cover_url: artwork(track.cover_url),
    album_record_type: text(track.album_record_type, 40),
    // A track release date is not necessarily the release date of its album.
    album_release_date: date(track.album_release_date),
  };
}

export function verifiedAlbum(identity: CatalogIdentity, album: DeezerAlbumResult | null): VerifiedCatalogMetadata | null {
  if (!album || identity.type !== "album" || album.provider !== identity.provider ||
    album.id !== identity.provider_id || !isDeezerProviderId(identity.provider_id)) return null;
  const title = text(album.title, 160);
  if (!title) return null;
  const artistName = text(album.artist_name, 160);
  return {
    ...identity, title,
    artist_name: artistName,
    artist_provider_id: artistName ? providerId(album.artist_id) : null,
    artist_image_url: null,
    cover_url: artwork(album.cover_url),
    album_provider_id: null, album_title: null, album_cover_url: null,
    album_record_type: text(album.record_type, 40),
    album_release_date: date(album.release_date),
  };
}

type WriteResult<T> = { data: T | null; error: { code: string; message: string; details?: string; hint?: string } | null };

// The first RPC performs both resolution and mutation for known entities.
// Retry ONLY the explicit transactional metadata-missing result. An unknown
// outcome or transient error must never trigger another write automatically.
export async function withVerifiedCatalog<T>(
  write: (metadata?: VerifiedCatalogMetadata) => PromiseLike<WriteResult<T>>,
  resolve: () => Promise<VerifiedCatalogMetadata | null>,
): Promise<WriteResult<T>> {
  const attempt = async (metadata?: VerifiedCatalogMetadata): Promise<WriteResult<T>> => {
    try {
      return await write(metadata);
    } catch {
      // An interrupted response might have committed. Never turn it into a
      // provider miss or automatically issue the same mutation again.
      return { data: null, error: { code: "WRITE_UNAVAILABLE", message: "Could not confirm the write. Try again." } };
    }
  };
  const result = await attempt();
  if (result.error?.code !== "P0404") return result;
  let verified: VerifiedCatalogMetadata | null;
  try {
    verified = await resolve();
  } catch {
    verified = null;
  }
  if (!verified) {
    return { data: null, error: { code: "CATALOG_UNAVAILABLE", message: "Music information is temporarily unavailable. Try again." } };
  }
  return await attempt(verified);
}
