import type { FeedReview } from "@/lib/queries/feed";
import type { ArtistPage } from "@/lib/queries/artists";
import type { EntityPage } from "@/lib/queries/entities";
import type { PublicProfile } from "@/lib/queries/profiles";
import type { ReviewPageReview } from "@/lib/queries/reviews";
import { getMetadataBase, HOME_PAGE_DESCRIPTION, HOME_PAGE_TITLE, SITE_DESCRIPTION } from "@/lib/metadata";
import { isPublicReviewIndexable } from "@/lib/reviews/public-content";
import { buildArtistCanonicalPath, buildEntityCanonicalPath, buildProfilePath, buildReviewCanonicalPath } from "@/lib/seo-routes";

type FeedStructuredDataEntry = {
  reviewId: FeedReview["id"];
  reviewTitle: FeedReview["title"];
  reviewBody: FeedReview["body"];
  rating: FeedReview["rating"];
  entity: {
    id: string;
    provider?: string | null;
    providerId?: string | null;
    type?: string | null;
    title: string;
    artistName?: string | null;
    coverUrl?: string | null;
  };
  author: {
    username: string;
    displayName?: string | null;
  };
};

type StructuredReviewEntry = {
  id: string;
  title?: string | null;
  body?: string | null;
  rating: number;
  created_at?: string | null;
  entity: {
    id: string;
    provider?: string | null;
    providerId?: string | null;
    type?: string | null;
    title: string;
    artistName?: string | null;
    coverUrl?: string | null;
    deezerUrl?: string | null;
  };
  author: {
    username: string;
    displayName?: string | null;
  };
};

function absoluteUrl(path: string) {
  return new URL(path, getMetadataBase()).toString();
}

function authorName(author: StructuredReviewEntry["author"]) {
  return author.displayName?.trim() || `@${author.username}`;
}

function buildReviewNode(entry: StructuredReviewEntry) {
  const itemReviewedType = entry.entity.type === "album" ? "MusicAlbum" : "MusicRecording";
  const itemReviewedFragment = itemReviewedType === "MusicAlbum" ? "album" : "recording";
  const entityPath = buildEntityCanonicalPath({
    id: entry.entity.id,
    provider: entry.entity.provider,
    provider_id: entry.entity.providerId,
    type: entry.entity.type,
    title: entry.entity.title,
    artist_name: entry.entity.artistName,
  });
  const reviewPath = buildReviewCanonicalPath({
    id: entry.id,
    entities: {
      id: entry.entity.id,
      provider: entry.entity.provider,
      provider_id: entry.entity.providerId,
      type: entry.entity.type,
      title: entry.entity.title,
      artist_name: entry.entity.artistName,
    },
  });

  return {
    "@type": "Review",
    "@id": `${absoluteUrl(reviewPath)}#review`,
    url: absoluteUrl(reviewPath),
    name: entry.title?.trim() || `${entry.entity.title} review`,
    reviewBody: entry.body?.trim() || undefined,
    datePublished: entry.created_at || undefined,
    reviewRating: {
      "@type": "Rating",
      ratingValue: entry.rating,
      bestRating: 5,
      worstRating: 1,
    },
    author: {
      "@type": "Person",
      name: authorName(entry.author),
      "@id": `${absoluteUrl(buildProfilePath(entry.author.username))}#person`,
      url: absoluteUrl(buildProfilePath(entry.author.username)),
    },
    itemReviewed: {
      "@type": itemReviewedType,
      "@id": `${absoluteUrl(entityPath)}#${itemReviewedFragment}`,
      name: entry.entity.title,
      url: absoluteUrl(entityPath),
      image: entry.entity.coverUrl || undefined,
      sameAs: entry.entity.deezerUrl || undefined,
    },
  };
}

function buildBreadcrumbList(items: Array<{ name: string; path: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildSiteGraphJsonLd() {
  const siteUrl = absoluteUrl("/");

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}#organization`,
        name: "Kocteau",
        url: siteUrl,
        logo: absoluteUrl("/logo.svg"),
        founder: {
          "@type": "Person",
          "@id": "https://francozeta.com/#franco-zeta",
          name: "Franco Zeta",
          url: "https://francozeta.com/",
        },
        description: SITE_DESCRIPTION,
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}#website`,
        name: "Kocteau",
        url: siteUrl,
        description: HOME_PAGE_DESCRIPTION,
        publisher: {
          "@id": `${siteUrl}#organization`,
        },
      },
    ],
  };
}

export function buildHomePageJsonLd() {
  const siteUrl = absoluteUrl("/");
  const homeUrl = siteUrl;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${homeUrl}#webpage`,
        url: homeUrl,
        name: HOME_PAGE_TITLE,
        description: HOME_PAGE_DESCRIPTION,
        isPartOf: {
          "@id": `${siteUrl}#website`,
        },
        mainEntity: {
          "@id": `${siteUrl}#web-application`,
        },
      },
      {
        "@type": "WebApplication",
        "@id": `${siteUrl}#web-application`,
        name: "Kocteau",
        url: siteUrl,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web",
        publisher: {
          "@id": `${siteUrl}#organization`,
        },
        subjectOf: {
          "@type": "CreativeWork",
          "@id": "https://francozeta.com/work/kocteau#case-study",
          name: "Kocteau",
          url: "https://francozeta.com/work/kocteau",
        },
        description: HOME_PAGE_DESCRIPTION,
      },
    ],
  };
}

function indexableFeedEntries(entries: FeedStructuredDataEntry[]) {
  return entries.filter((entry) =>
    isPublicReviewIndexable({
      title: entry.reviewTitle,
      body: entry.reviewBody,
    }),
  );
}

export function buildFeedPageJsonLd(entries: FeedStructuredDataEntry[]) {
  const siteUrl = absoluteUrl("/");
  const indexableEntries = indexableFeedEntries(entries);

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${siteUrl}#feed`,
    name: "Recent music reviews and listening notes",
    description:
      "Read recent music reviews, ratings, and listening notes, discover active tracks, and explore public profiles on Kocteau.",
    url: siteUrl,
    isPartOf: {
      "@id": `${siteUrl}#website`,
    },
    mainEntity: {
      "@type": "ItemList",
      itemListOrder: "https://schema.org/ItemListOrderDescending",
      numberOfItems: indexableEntries.length,
      itemListElement: indexableEntries.map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(buildReviewCanonicalPath({
          id: entry.reviewId,
          entities: {
            id: entry.entity.id,
            provider: entry.entity.provider,
            provider_id: entry.entity.providerId,
            type: entry.entity.type,
            title: entry.entity.title,
            artist_name: entry.entity.artistName,
          },
        })),
        item: buildReviewNode({
          id: entry.reviewId,
          title: entry.reviewTitle,
          body: entry.reviewBody,
          rating: entry.rating,
          entity: entry.entity,
          author: entry.author,
        }),
      })),
    },
  };
}

export function buildReviewsPageJsonLd(entries: FeedStructuredDataEntry[]) {
  const url = absoluteUrl("/reviews");
  const indexableEntries = indexableFeedEntries(entries);

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#reviews`,
    name: "Music reviews on Kocteau",
    description:
      "Recent public music reviews, ratings, and listening notes from Kocteau.",
    url,
    isPartOf: {
      "@id": `${absoluteUrl("/")}#website`,
    },
    breadcrumb: buildBreadcrumbList([
      { name: "Kocteau", path: "/" },
      { name: "Reviews", path: "/reviews" },
    ]),
    mainEntity: {
      "@type": "ItemList",
      itemListOrder: "https://schema.org/ItemListOrderDescending",
      numberOfItems: indexableEntries.length,
      itemListElement: indexableEntries.map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(buildReviewCanonicalPath({
          id: entry.reviewId,
          entities: {
            id: entry.entity.id,
            provider: entry.entity.provider,
            provider_id: entry.entity.providerId,
            type: entry.entity.type,
            title: entry.entity.title,
            artist_name: entry.entity.artistName,
          },
        })),
        item: buildReviewNode({
          id: entry.reviewId,
          title: entry.reviewTitle,
          body: entry.reviewBody,
          rating: entry.rating,
          entity: entry.entity,
          author: entry.author,
        }),
      })),
    },
  };
}

export function buildAlbumPageJsonLd({
  entity,
  title,
  coverUrl,
}: {
  entity: EntityPage;
  title: string;
  coverUrl?: string | null;
}) {
  const path = buildEntityCanonicalPath(entity);
  const url = absoluteUrl(path);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        isPartOf: { "@id": `${absoluteUrl("/")}#website` },
        mainEntity: { "@id": `${url}#album` },
        breadcrumb: buildBreadcrumbList([
          { name: "Kocteau", path: "/" },
          { name: title, path },
        ]),
      },
      {
        "@type": "MusicAlbum",
        "@id": `${url}#album`,
        name: title,
        url,
        image: coverUrl || undefined,
      },
    ],
  };
}

export function buildArtistPageJsonLd({
  artist,
  name,
  imageUrl,
}: {
  artist: Pick<ArtistPage, "id" | "name" | "provider" | "provider_id" | "artist_type">;
  name: string;
  imageUrl?: string | null;
}) {
  const path = buildArtistCanonicalPath(artist);
  const url = absoluteUrl(path);
  const artistType = artist.artist_type?.trim().toLowerCase();
  // Source artist type is displayed on the page. Do not assume every artist is a band.
  const nodeType = artistType === "group" ? "MusicGroup" : artistType === "person" ? "Person" : undefined;
  const node = nodeType ? {
    "@type": nodeType,
    "@id": `${url}#artist`,
    name,
    url,
    image: imageUrl || undefined,
  } : undefined;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name,
        isPartOf: { "@id": `${absoluteUrl("/")}#website` },
        mainEntity: node ? { "@id": node["@id"] } : undefined,
        breadcrumb: buildBreadcrumbList([
          { name: "Kocteau", path: "/" },
          { name, path },
        ]),
      },
      ...(node ? [node] : []),
    ],
  };
}

export function buildTrackPageJsonLd({
  entity,
  reviewCount,
  averageRating,
  reviews = [],
}: {
  entity: EntityPage;
  reviewCount: number;
  averageRating?: number | null;
  reviews?: Array<{
    id: string;
    title?: string | null;
    body?: string | null;
    rating: number;
    created_at?: string | null;
    author?: {
      username: string;
      display_name?: string | null;
    } | null;
  }>;
}) {
  const entityPath = buildEntityCanonicalPath(entity);
  const url = absoluteUrl(entityPath);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: entity.artist_name ? `${entity.title} by ${entity.artist_name}` : entity.title,
        isPartOf: {
          "@id": `${absoluteUrl("/")}#website`,
        },
        mainEntity: {
          "@id": `${url}#recording`,
        },
        breadcrumb: buildBreadcrumbList([
          { name: "Kocteau", path: "/" },
          { name: entity.title, path: entityPath },
        ]),
      },
      {
        "@type": "MusicRecording",
        "@id": `${url}#recording`,
        name: entity.title,
        url,
        image: entity.cover_url || undefined,
        sameAs: entity.deezer_url || undefined,
        aggregateRating:
          reviewCount > 0 && typeof averageRating === "number"
            ? {
                "@type": "AggregateRating",
                ratingValue: Number(averageRating.toFixed(1)),
                reviewCount,
                bestRating: 5,
                worstRating: 1,
              }
            : undefined,
        review: reviews
          .filter((review) => review.author?.username)
          .map((review) =>
            buildReviewNode({
              id: review.id,
              title: review.title,
              body: review.body,
              rating: review.rating,
              created_at: review.created_at,
              entity: {
                id: entity.id,
                provider: entity.provider,
                providerId: entity.provider_id,
                type: entity.type,
                title: entity.title,
                artistName: entity.artist_name,
                coverUrl: entity.cover_url,
                deezerUrl: entity.deezer_url,
              },
              author: {
                username: review.author?.username ?? "",
                displayName: review.author?.display_name,
              },
            }),
          ),
      },
    ],
  };
}

export function buildReviewPageJsonLd(review: ReviewPageReview) {
  const entity = review.entities;
  const author = review.author;
  const url = absoluteUrl(buildReviewCanonicalPath(review));

  if (!entity || !author?.username) {
    return {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${url}#webpage`,
      url,
      name: review.title?.trim() || "Kocteau review",
      isPartOf: {
        "@id": `${absoluteUrl("/")}#website`,
      },
    };
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: review.title?.trim() || `${entity.title} review`,
        isPartOf: {
          "@id": `${absoluteUrl("/")}#website`,
        },
        mainEntity: {
          "@id": `${url}#review`,
        },
        breadcrumb: buildBreadcrumbList([
          { name: "Kocteau", path: "/" },
          { name: "Reviews", path: "/reviews" },
          {
            name: review.title?.trim() || `${entity.title} review`,
            path: buildReviewCanonicalPath(review),
          },
        ]),
      },
      buildReviewNode({
        id: review.id,
        title: review.title,
        body: review.body,
        rating: review.rating,
        created_at: review.created_at,
        entity: {
          id: entity.id,
          provider: entity.provider,
          providerId: entity.provider_id,
          type: entity.type,
          title: entity.title,
          artistName: entity.artist_name,
          coverUrl: entity.cover_url,
          deezerUrl: entity.deezer_url,
        },
        author: {
          username: author.username,
          displayName: author.display_name,
        },
      }),
    ],
  };
}

export function buildProfilePageJsonLd({
  profile,
  reviewCount,
}: {
  profile: PublicProfile;
  reviewCount: number;
}) {
  const url = absoluteUrl(buildProfilePath(profile.username));

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${url}#profile`,
        url,
        name: profile.display_name
          ? `${profile.display_name} (@${profile.username})`
          : `@${profile.username}`,
        isPartOf: {
          "@id": `${absoluteUrl("/")}#website`,
        },
        mainEntity: {
          "@id": `${url}#person`,
        },
      },
      {
        "@type": "Person",
        "@id": `${url}#person`,
        name: profile.display_name?.trim() || `@${profile.username}`,
        alternateName: `@${profile.username}`,
        url,
        image: profile.avatar_url || undefined,
        description: profile.bio?.trim() || undefined,
        interactionStatistic:
          reviewCount > 0
            ? {
                "@type": "InteractionCounter",
                interactionType: "https://schema.org/WriteAction",
                userInteractionCount: reviewCount,
              }
            : undefined,
      },
    ],
  };
}
