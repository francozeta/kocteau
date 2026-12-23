import { isSeoRouteId, parseSeoRouteSegment } from "../seo-routes";
import { isPublicationPreview, parseReviewDocumentPath } from "./review-document";

/** Public read protection only. Never infer authorization from user agent/IP. */
export type PublicReadClass = "documents" | "expensive" | "resolver" | "missing";

export function isExpandedTrack(url: URL) {
  return /^\/tracks\/[^/]+\/?$/.test(url.pathname) && url.searchParams.getAll("musicMap").join(" ") === "full";
}

function isTrackMusicMap(pathname: string) {
  return /^\/api\/tracks\/[^/]+\/music-map\/?$/.test(pathname);
}

export function isRetiredDocumentationPath(pathname: string): boolean {
  return /^\/docs(?:\/|$)/.test(pathname);
}

export function classifyPublicRead(method: string, pathname: string): PublicReadClass | null {
  if (method !== "GET" && method !== "HEAD") return null;
  if (isRetiredDocumentationPath(pathname)) return "missing";
  // No PHP entrypoints or WordPress trees. Leave nested filenames to app routes.
  if (/^\/(?:wp-(?:admin|includes|content)(?:\/|$)|[^/]+\.php$)/i.test(pathname)) return "missing";
  if (isTrackMusicMap(pathname)) return "expensive";
  const path = pathname.replace(/\/+$/, "") || "/";
  if (/^\/(?:track|album|artist)\/deezer\/|^\/search\/(?:track|album|artist)\//.test(path)) return "resolver";
  if (/^\/publication\/reviews(?:\/|$)/.test(path)) return "expensive";
  if (/^\/(?:_next\/image(?:\/|$)|api\/(?:search|deezer\/search|discovery\/map|og)(?:\/|$)|search\/.+|.+\/(?:opengraph-image|twitter-image)(?:\/|$))/.test(path)) {
    return "expensive";
  }
  if (/^\/api\/(?:feed|starter\/rail|profiles\/active|tracks\/recent|reviews\/[^/]+\/(?:bundle|comments))(?:\/|$)/.test(path)) return "documents";
  if (path === "/" || /^\/(?:home|feed|search|tracks|albums|artists|reviews|review|track|u|help)(?:\/|$)/.test(path) || /^\/(?:sitemap\.xml|robots\.txt|llms\.txt)$/.test(path)) {
    return "documents";
  }
  return null;
}

export function malformedProviderPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "");
  const match = /^\/(?:track|album|artist)\/deezer\/([^/]+)$/.exec(path)
    ?? /^\/search\/(?:track|album|artist)\/[^/]+\/([^/]+)$/.exec(path);
  if (!match) return false;
  try {
    return !/^[1-9]\d{0,19}$/.test(decodeURIComponent(match[1]));
  } catch {
    return true;
  }
}

/** Keep route syntax checks, including historical compact/legacy aliases. */
export function malformedPublicDocumentPath(pathname: string): boolean {
  // Metadata images are children of the canonical or legacy document, not IDs.
  pathname = pathname.replace(/\/(?:opengraph-image|twitter-image)(?:\/[^/]+)?\/?$/, "");
  const compact = /^\/(tracks|albums|artists|reviews)\/([^/]+)\/?$/.exec(pathname);
  const legacyReview = /^\/reviews\/([^/]+)\/[^/]+\/?$/.exec(pathname);
  const legacyEntity = /^\/(?:tracks|albums|artists)\/[^/]+\/([^/]+)\/?$/.exec(pathname);
  const singular = /^\/(?:review|track)\/([^/]+)\/?$/.exec(pathname);
  const oldTrack = /^\/tracks\/[^/]+\/([^/]+)\/[^/]+\/?$/.exec(pathname);
  const profile = /^\/u\/([^/]+)\/?$/.exec(pathname);
  try {
    if (compact) return !parseSeoRouteSegment(decodeURIComponent(compact[2]!));
    if (legacyReview || legacyEntity || singular || oldTrack) return !isSeoRouteId(decodeURIComponent((legacyReview ?? legacyEntity ?? singular ?? oldTrack)![1]!));
    if (profile) return !/^[a-z0-9_]{3,20}$/.test(decodeURIComponent(profile[1]!));
    return false;
  } catch {
    return true;
  }
}

/** UA is a cost hint only, never identity, authentication, or a rate-limit exemption. */
export function deniedPublicRead(request: Request): 404 | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  const path = url.pathname;
  if (isRetiredDocumentationPath(path)) return 404;
  if (/^\/publication\/reviews(?:\/|$)/.test(path) && (!isPublicationPreview(url.hostname) || !parseReviewDocumentPath(path) || url.search)) return 404;
  if (/^\/publication-demo(?:\/|$)/.test(path) && !isPublicationPreview(url.hostname)) return 404;
  if (malformedProviderPath(path) || malformedPublicDocumentPath(path)) return 404;
  const agent = request.headers.get("user-agent") ?? "";
  const crawler = /bot|crawler|spider|slurp|ahrefs|semrush|chatgpt-user/i.test(agent);
  // Retired endpoint. Stale clients must stop before application or provider reads.
  if (isTrackMusicMap(path)) return 404;
  if (isExpandedTrack(url) && (crawler || request.method !== "GET" ||
      request.headers.has("next-router-prefetch") ||
      /\bprefetch\b/.test([request.headers.get("purpose"), request.headers.get("sec-purpose")].join(" ")))) return 404;
  // Live interactive search and provider resolver paths are not indexable.
  // Canonical documents, sitemap, robots and social cards remain reachable.
  if (crawler && /^\/(?:search(?:\/|$)|(?:track|album|artist)\/deezer(?:\/|$)|api\/(?:search|deezer\/search|discovery\/map)(?:\/|$))/.test(path)) return 404;
  return null;
}
