import "server-only";

import {
  type DeezerAlbumResult,
  type DeezerArtistResult,
  getDeezerAlbum,
  getDeezerAlbumTracks,
  getDeezerArtist,
  getDeezerArtistAlbums,
  getDeezerArtistTopTracks,
} from "@/lib/deezer";
import type { ArtistPage } from "@/lib/queries/artists";
import type { EntityPage } from "@/lib/queries/entities";

function albumTracks(album: DeezerAlbumResult | null, artistName: string | null) {
  if (!album?.artist_id || !artistName) return [];
  return getDeezerAlbumTracks(album, { id: album.artist_id, name: artistName, fan_count: null }, 18);
}

export async function getAlbumPageData(entity: EntityPage) {
  const album = entity.provider === "deezer" ? await getDeezerAlbum(entity.provider_id) : null;
  const artistName = album?.artist_name ?? entity.artist_name;
  const tracks = await albumTracks(album, artistName);

  return {
    title: album?.title ?? entity.title,
    artistName,
    coverUrl: album?.cover_url ?? entity.cover_url,
    releaseDate: album?.release_date ?? entity.release_date,
    recordType: album?.record_type ?? entity.record_type,
    genres: entity.genres,
    tracks,
  };
}

export async function getDeezerAlbumPageData(providerId: string) {
  const album = await getDeezerAlbum(providerId);

  return album ? { album, tracks: await albumTracks(album, album.artist_name) } : null;
}

async function artistShelves(artist: DeezerArtistResult) {
  const [albums, tracks] = await Promise.all([
    getDeezerArtistAlbums(artist.id, 12),
    getDeezerArtistTopTracks(artist, 12),
  ]);
  return { artist, albums, tracks };
}

export async function getArtistPageData(artist: ArtistPage) {
  if (artist.provider !== "deezer") {
    return { artist: { name: artist.name, picture_url: artist.image_url }, albums: [], tracks: [] };
  }
  const identity: DeezerArtistResult = {
    provider: "deezer",
    id: artist.provider_id,
    name: artist.name,
    fan_count: null,
    picture_url: artist.image_url,
    deezer_url: artist.deezer_url,
  };
  if (artist.name && artist.image_url) return artistShelves(identity);
  return artistShelves((await getDeezerArtist(artist.provider_id)) ?? identity);
}

export async function getDeezerArtistPageData(providerId: string) {
  const artist = await getDeezerArtist(providerId);
  return artist ? artistShelves(artist) : null;
}
