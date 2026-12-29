import "server-only";
import type { SearchScope } from "../search-types";
import type { CatalogSearchProvider } from "./provider";
import { isStrongArtistSearchMatch, type KocteauTrackSearchCandidate } from "./kocteau-first";
import {
  getDeezerArtistTopTracks,
  getDeezerErrorDetails,
  searchDeezerAlbums,
  searchDeezerArtists,
  searchDeezerTracks,
  type DeezerTrackResult,
} from "@/lib/deezer";

const deezerSearchLimit = 18;
const artistMatchLimit = 12;

function mapDeezerTrackCandidate({
  track,
  source,
  sourceIndex,
}: {
  track: DeezerTrackResult;
  source: "artist-match" | "deezer";
  sourceIndex: number;
}): KocteauTrackSearchCandidate {
  return {
    provider: "deezer",
    provider_id: track.provider_id,
    type: "track",
    title: track.title,
    artist_name: track.artist_name,
    artist_provider_id: track.artist_id,
    artist_picture_url: track.artist_picture_url,
    album_provider_id: track.album_id,
    album_title: track.album_title,
    album_deezer_url: track.album_deezer_url,
    album_record_type: track.album_record_type,
    release_date: track.release_date ?? null,
    cover_url: track.cover_url,
    deezer_url: track.deezer_url,
    source,
    source_index: sourceIndex,
    rank: track.rank ?? null,
  };
}

function mapDeezerAlbumCandidate(
  album: Awaited<ReturnType<typeof searchDeezerAlbums>>[number],
  sourceIndex: number,
): KocteauTrackSearchCandidate {
  return {
    provider: "deezer",
    provider_id: album.id,
    type: "album",
    title: album.title,
    artist_name: album.artist_name,
    artist_provider_id: album.artist_id,
    cover_url: album.cover_url,
    deezer_url: album.deezer_url,
    release_date: album.release_date,
    album_record_type: album.record_type,
    source: "deezer",
    source_index: sourceIndex,
  };
}

function mapDeezerArtistCandidate(
  artist: Awaited<ReturnType<typeof searchDeezerArtists>>[number],
  sourceIndex: number,
): KocteauTrackSearchCandidate {
  return {
    provider: "deezer",
    provider_id: artist.id,
    type: "artist",
    title: artist.name.trim(),
    artist_name: null,
    cover_url: artist.picture_url,
    deezer_url: artist.deezer_url,
    source: "deezer",
    source_index: sourceIndex,
    rank: artist.fan_count,
  };
}

async function getDeezerCandidates(query: string, signal: AbortSignal) {
  const candidates: KocteauTrackSearchCandidate[] = [];
  const errors: unknown[] = [];
  const [tracksResult, artistsResult] = await Promise.allSettled([
    searchDeezerTracks(query, deezerSearchLimit, { signal }),
    searchDeezerArtists(query, 3, { signal }),
  ]);

  if (tracksResult.status === "fulfilled") {
    candidates.push(
      ...tracksResult.value.map((track, index) =>
        mapDeezerTrackCandidate({
          track,
          source: "deezer",
          sourceIndex: index,
        }),
      ),
    );
  } else {
    errors.push(tracksResult.reason);
  }

  if (artistsResult.status === "fulfilled") {
    const artist = artistsResult.value.find((result) =>
      isStrongArtistSearchMatch(query, result.name),
    );

    if (artist && !signal.aborted) {
      try {
        const tracks = await getDeezerArtistTopTracks(
          {
            id: artist.id,
            fan_count: artist.fan_count,
          },
          artistMatchLimit,
          { signal, throwOnError: true },
        );

        candidates.push(
          ...tracks.map((track, index) =>
            mapDeezerTrackCandidate({
              track,
              source: "artist-match",
              sourceIndex: index,
            }),
          ),
        );
      } catch (error) {
        errors.push(error);
      }
    }
  } else {
    errors.push(artistsResult.reason);
  }

  return {
    candidates,
    errors,
  };
}


async function getRemoteCandidates(query: string, type: SearchScope, signal: AbortSignal) {
  if (type === "track") return getDeezerCandidates(query, signal);

  const results = await Promise.allSettled([
    type === "all"
      ? searchDeezerTracks(query, deezerSearchLimit, { signal }).then((tracks) =>
          tracks.map((track, index) =>
            mapDeezerTrackCandidate({ track, source: "deezer", sourceIndex: index }),
          ),
        )
      : Promise.resolve([]),
    type === "all" || type === "album"
      ? searchDeezerAlbums(query, deezerSearchLimit, { signal }).then((albums) =>
          albums.map(mapDeezerAlbumCandidate),
        )
      : Promise.resolve([]),
    type === "all" || type === "artist"
      ? searchDeezerArtists(query, deezerSearchLimit, { signal }).then((artists) =>
          artists.map(mapDeezerArtistCandidate),
        )
      : Promise.resolve([]),
  ]);

  return {
    candidates: results.flatMap((result) =>
      result.status === "fulfilled" ? result.value : [],
    ),
    errors: results.flatMap((result) =>
      result.status === "rejected" ? [result.reason] : [],
    ),
  };
}


export const deezerSearchProvider: CatalogSearchProvider = {
  id: "deezer",
  search: getRemoteCandidates,
  describeError: getDeezerErrorDetails,
};
