import type { KocteauSearchResult } from "../../queries/tracks";
import type { SearchScope } from "../search-types";
import { isStrongArtistSearchMatch, normalizeSearchText } from "../search/kocteau-first.ts";

const resultLimit = 12;

/** Present the bounded catalog response without changing its ranking or fetching more data. */
export function selectDiscoverySearchResults(
  results: readonly KocteauSearchResult[],
  query: string,
  scope: SearchScope,
): KocteauSearchResult[] {
  if (scope !== "all") return results.slice(0, resultLimit);

  const songs = results.filter((result) => result.type === "track");
  if (!songs.length) return results.slice(0, resultLimit);

  const artists = results.filter((result) => result.type === "artist");
  const albums = results.filter((result) => result.type === "album");
  const name = normalizeSearchText(query);
  const exactArtist = artists.find((artist) => normalizeSearchText(artist.title) === name);
  const prefixArtists = artists.filter((artist) => isStrongArtistSearchMatch(query, artist.title));
  const credits = new Set(songs.map((song) => normalizeSearchText(song.artist_name)));
  const matchedArtist = exactArtist ?? prefixArtists.find((artist) => credits.has(normalizeSearchText(artist.title))) ?? prefixArtists[0];
  const exactAlbum = albums.find((album) => normalizeSearchText(album.title) === name);
  const exactSongs = songs.filter((song) => normalizeSearchText(song.title) === name);
  const artistName = normalizeSearchText(matchedArtist?.title ?? query);
  const artistSongs = songs.filter((song) => matchedArtist || credits.has(name)
    ? normalizeSearchText(song.artist_name) === artistName
    : isStrongArtistSearchMatch(query, song.artist_name));

  // If a song title is exact, prefer it over an incidental artist prefix.
  // An exact artist name with songs takes precedence over a same-name recording.
  const preferred = exactArtist && artistSongs.length
    ? artistSongs
    : exactSongs.length ? exactSongs : artistSongs;
  const artist = matchedArtist ?? artists[0];
  const album = exactAlbum ?? albums[0];
  const context = [artist, album].filter((result): result is KocteauSearchResult => Boolean(result));
  const selectedSongs = Array.from(new Set([...preferred, ...songs])).slice(0, resultLimit - context.length);

  // Never imply incidental song hits belong to an artist or an album when the
  // response contains no such songs. Keep that exact entity selectable first.
  const firstContext = !preferred.length
    ? matchedArtist ?? exactAlbum
    : undefined;
  if (firstContext) {
    return Array.from(new Set([firstContext, ...selectedSongs, ...context, ...results])).slice(0, resultLimit);
  }

  // Lead with up to four relevant songs, then artist context. Preserve the
  // existing combined catalog budget without requesting another result page.
  const leadCount = Math.min(4, preferred.length || selectedSongs.length);
  return Array.from(new Set([
    ...selectedSongs.slice(0, leadCount),
    ...(artist ? [artist] : []),
    ...selectedSongs.slice(leadCount),
    ...(album ? [album] : []),
    ...results,
  ])).slice(0, resultLimit);
}

/** Use the same metadata for the visual subtitle and the accessible result name. */
export function getDiscoverySearchResultLabels(result: KocteauSearchResult) {
  const releaseType = result.album_record_type?.trim();
  const albumType = releaseType
    ? releaseType.toLowerCase() === "ep"
      ? "EP"
      : releaseType.charAt(0).toUpperCase() + releaseType.slice(1)
    : "Album";
  const type = result.type === "artist" ? "Artist" : result.type === "album" ? albumType : "Song";
  const detail = (result.type === "artist" ? result.disambiguation : result.artist_name)?.trim();
  const parts = detail ? [type, detail] : [type];
  const subtype = result.type === "artist" ? result.artist_type?.trim() : undefined;

  return {
    subtitle: parts.join(" · "),
    accessibleName: [result.title, ...parts, ...(subtype && !parts.some((part) => part.toLowerCase() === subtype.toLowerCase()) ? [subtype] : [])].join(", "),
  };
}
