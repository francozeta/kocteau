import { isPublicReviewIndexable } from "./reviews/public-content";
import {
  buildArtistCanonicalPath,
  buildEntityCanonicalPath,
  buildProfilePath,
  buildReviewCanonicalPath,
} from "./seo-routes";

type Row = { id: string; created_at: string; updated_at: string | null };
type Entity = Row & { type: string; title: string; artist_name: string | null };
type Provider = { provider: string | null; provider_id: string | null };
type Review = Row & {
  author_id: string;
  title: string | null;
  body: string | null;
  entities: Entity | Entity[] | null;
};

type SitemapInput = {
  base: URL;
  help: string[];
  helpUpdated: Date;
  docs: string[];
  profiles: (Row & { username: string | null })[];
  reviews: Review[];
  albums: (Entity & Provider)[];
  artists: (Row & Provider & { name: string })[];
};

function modified(row: Row) {
  return new Date(row.updated_at ?? row.created_at);
}

export function buildPublicSitemap(input: SitemapInput) {
  const urls = new Map<string, Date | undefined>();
  function add(path: string, date?: Date) {
    const url = new URL(path, input.base);
    if (url.origin !== input.base.origin || url.search || url.hash) return;
    const previous = urls.get(url.href);
    if (!previous || (date && date > previous)) urls.set(url.href, date);
  }

  for (const path of ["/", "/reviews", "/curators", "/docs", ...input.docs]) add(path);
  for (const path of input.help) add(path, input.helpUpdated);

  const authors = new Set<string>();
  for (const review of input.reviews) {
    const entity = Array.isArray(review.entities) ? review.entities[0] : review.entities;
    if (!entity?.id || !isPublicReviewIndexable(review)) continue;

    authors.add(review.author_id);
    const date = modified(review);
    add(buildReviewCanonicalPath({ id: review.id, entities: entity }), date);
    if (entity.type === "track") {
      const trackDate = modified(entity);
      add(buildEntityCanonicalPath(entity), trackDate > date ? trackDate : date);
    }
  }

  for (const album of input.albums) {
    if (album.id && album.provider && album.provider_id && album.title && album.type === "album") {
      add(buildEntityCanonicalPath(album), modified(album));
    }
  }
  for (const artist of input.artists) {
    if (artist.id && artist.provider && artist.provider_id && artist.name) {
      add(buildArtistCanonicalPath(artist), modified(artist));
    }
  }
  for (const profile of input.profiles) {
    if (profile.username && authors.has(profile.id)) {
      add(buildProfilePath(profile.username), modified(profile));
    }
  }

  return Array.from(urls, ([url, lastModified]) => ({ url, lastModified }));
}
