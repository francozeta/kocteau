import type { Metadata } from "next";

const SITE_NAME = "Kocteau";
export const HOME_PAGE_TITLE = "Kocteau — Music Reviews, Curation & Discovery";
export const HOME_PAGE_DESCRIPTION =
  "Read and write music reviews, rate tracks, explore albums and curated recommendations, and discover new music on Kocteau.";
export const HOME_HERO_DESCRIPTION =
  "Review tracks, explore albums, build your music library and discover music through listeners and editorial curation.";
export const SITE_DESCRIPTION = "Music reviews, curation and discovery by real listeners.";
const DEFAULT_DESCRIPTION =
  "Kocteau is a music review and taste discovery app for public listening notes, ratings, and profiles.";
const DEFAULT_OPEN_GRAPH_IMAGE = "/og/kocteau.webp";
const DEFAULT_TWITTER_IMAGE = "/og/kocteau.webp";
const CANONICAL_SITE_URL = "https://kocteau.com";

function resolveSiteUrl() {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (process.env.NODE_ENV !== "production") {
    if (!envUrl) {
      return "http://localhost:3000";
    }

    return envUrl.startsWith("http") ? envUrl : `https://${envUrl}`;
  }

  return CANONICAL_SITE_URL;
}

export function getMetadataBase() {
  return new URL(resolveSiteUrl());
}

function withSiteName(title: string) {
  return title === SITE_NAME ? SITE_NAME : `${title} | ${SITE_NAME}`;
}

function normalizePath(path?: string) {
  if (!path) {
    return undefined;
  }

  return path.startsWith("/") ? path : `/${path}`;
}

function normalizeImage(image?: string | null) {
  if (!image) {
    return undefined;
  }

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  return normalizePath(image);
}

function getImageContentType(image: string) {
  const pathname = image.split("?")[0]?.toLowerCase() ?? "";

  if (pathname.endsWith(".webp")) {
    return "image/webp";
  }

  if (pathname.endsWith(".jpg") || pathname.endsWith(".jpeg")) {
    return "image/jpeg";
  }

  return "image/png";
}

function buildImageDescriptor(image: string, fullTitle: string) {
  const alt = `${fullTitle} preview`;

  return {
    url: image,
    alt,
    width: 1200,
    height: 630,
    type: getImageContentType(image),
  };
}

type CreatePageMetadataOptions = {
  title: string;
  description?: string;
  path?: string;
  image?: string | null;
  noIndex?: boolean;
  absoluteTitle?: boolean;
};

export function createPageMetadata({
  title,
  description = DEFAULT_DESCRIPTION,
  path,
  image,
  noIndex = false,
  absoluteTitle = false,
}: CreatePageMetadataOptions): Metadata {
  const fullTitle = absoluteTitle ? title : withSiteName(title);
  const canonical = normalizePath(path);
  const normalizedImage = normalizeImage(image);
  const openGraphImage = normalizedImage ?? DEFAULT_OPEN_GRAPH_IMAGE;
  const twitterImage = normalizedImage ?? DEFAULT_TWITTER_IMAGE;
  const openGraphImageDescriptor = buildImageDescriptor(openGraphImage, fullTitle);
  const twitterImageDescriptor = buildImageDescriptor(twitterImage, fullTitle);

  return {
    title: absoluteTitle ? { absolute: fullTitle } : title,
    description,
    alternates: canonical
      ? {
          canonical,
        }
      : undefined,
    openGraph: {
      title: fullTitle,
      description,
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      url: canonical,
      images: [openGraphImageDescriptor],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [twitterImageDescriptor],
    },
    robots: noIndex
      ? {
          index: false,
          follow: true,
        }
      : undefined,
  };
}

export function createTrackDescription(title: string, artist?: string | null) {
  return artist
    ? `Reviews, ratings, and notes for ${title} by ${artist} on Kocteau.`
    : `Reviews, ratings, and notes for ${title} on Kocteau.`;
}

function truncateMetadataText(value: string, maxLength = 155) {
  const normalized = value.replace(/\s+/g, " ").trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

export function createReviewDescription({
  title,
  body,
  entityTitle,
  artistName,
  authorLabel,
}: {
  title?: string | null;
  body?: string | null;
  entityTitle: string;
  artistName?: string | null;
  authorLabel: string;
}) {
  const excerpt = body?.trim() || title?.trim();
  const trackLabel = artistName ? `${entityTitle} by ${artistName}` : entityTitle;

  if (excerpt) {
    return truncateMetadataText(`${excerpt} Review of ${trackLabel} by ${authorLabel} on Kocteau.`);
  }

  return `A Kocteau review of ${trackLabel} by ${authorLabel}.`;
}

export function createProfileDescription(
  username: string,
  displayName?: string | null,
  bio?: string | null,
) {
  if (bio?.trim()) {
    return bio.trim();
  }

  return `${displayName ?? `@${username}`} on Kocteau. Reviews, saves, and music taste.`;
}
