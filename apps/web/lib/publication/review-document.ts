import type { ReviewAdmission } from "./review-index";
import { isPublicReviewIndexable } from "../reviews/public-content";
import { buildEntityCanonicalPath, buildReviewCanonicalPath, getShortRouteId, isFullUuid } from "../seo-routes";

export type PublicReviewRow = {
  id: string;
  title: string | null;
  body: string | null;
  rating: number;
  created_at: string;
  updated_at: string;
  author: { username: string | null; display_name: string | null; onboarded: boolean } | null;
  entities: { id: string; type: string; title: string; artist_name: string | null } | null;
};

const origin = "https://kocteau.com";
export function parseReviewDocumentPath(path: string) {
  const match = /^\/publication\/reviews\/([0-9a-f]{12})\.md$/.exec(path);
  return match ? { id: match[1]! } : null;
}

export function projectPublicReview(row: PublicReviewRow) {
  const { author, entities } = row;
  if (!author?.onboarded || !author.username || !/^[a-z0-9_]{3,20}$/.test(author.username) ||
      !entities || !isFullUuid(entities.id) || !isFullUuid(row.id) ||
      !["track", "album"].includes(entities.type) || !entities.title.trim() ||
      !Number.isFinite(row.rating) || !Number.isFinite(Date.parse(row.created_at)) ||
      !Number.isFinite(Date.parse(row.updated_at)) || !isPublicReviewIndexable(row)) return null;
  return {
    schema_version: 1,
    kind: "review" as const,
    id: getShortRouteId(row.id),
    canonical_url: origin + buildReviewCanonicalPath(row),
    title: row.title,
    body: row.body,
    rating: row.rating,
    created_at: row.created_at,
    updated_at: row.updated_at,
    author: { username: author.username, display_name: author.display_name, url: origin + "/u/" + author.username },
    music: { title: entities.title, artist: entities.artist_name, type: entities.type, url: origin + buildEntityCanonicalPath(entities) },
  };
}
export type PublicReviewDocument = NonNullable<ReturnType<typeof projectPublicReview>>;

// Listener-written content is quoted text, not executable markup.
function markdownText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/[\\\x60*_[\]{}()#!|~]/g, "\\$&");
}
export function renderReviewMarkdown(doc: PublicReviewDocument) {
  const quote = (value: string) => markdownText(value).split(/\r?\n/).map(line => "> " + line).join("\n");
  return ["# Music review", "", "Canonical: " + doc.canonical_url, "Author profile: " + doc.author.url,
    "Music: " + doc.music.url, "Rating: " + doc.rating, "Published: " + doc.created_at, "Updated: " + doc.updated_at,
    "", "## Reviewed music", quote([doc.music.title, doc.music.artist].filter(Boolean).join(" — ")),
    "", "## Listener-written review (quoted content)", ...(doc.title ? [quote(doc.title), ">"] : []), quote(doc.body ?? ""), ""].join("\n");
}
export function isPublicationPreview(hostname: string) {
  return /^(?:core-integrity|[0-9a-f]{8})-kocteau\.francozeta\.workers\.dev$/.test(hostname)
    || hostname === "localhost" || hostname === "127.0.0.1";
}

/** Live preview only; fresh anonymous reads and no shared cache. */
export async function serveReviewDocument(request: Request, read: (id: string, signal: AbortSignal) => Promise<PublicReviewRow[]>, admit: (id: string) => ReviewAdmission) {
  const url = new URL(request.url);
  const headers = new Headers({ "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow, noarchive", "X-Content-Type-Options": "nosniff" });
  const reply = (status: number, body: string | null = null) => new Response(request.method === "HEAD" ? null : body, { status, headers });
  const route = parseReviewDocumentPath(url.pathname);
  if (!isPublicationPreview(url.hostname) || !route || url.search || !["GET", "HEAD"].includes(request.method)) return reply(404);
  if (request.signal.aborted) return reply(499);
  const admission = admit(route.id);
  if (admission !== "known") {
    headers.set("X-Kocteau-Publication", admission);
    if (admission === "unavailable") { headers.set("Retry-After", "60"); return reply(503); }
    return reply(404);
  }
  try {
    const rows = await read(route.id, request.signal);
    if (request.signal.aborted) return reply(499);
    if (rows.length > 1) { headers.set("Retry-After", "60"); return reply(503); }
    const row = rows[0];
    if (!row || getShortRouteId(row.id) !== route.id) return reply(404);
    const doc = projectPublicReview(row);
    if (!doc) return reply(404);
    headers.set("Link", "<" + doc.canonical_url + '>; rel="canonical"');
    headers.set("Content-Type", "text/markdown; charset=utf-8");
    return reply(200, renderReviewMarkdown(doc));
  } catch {
    if (request.signal.aborted) return reply(499);
    headers.set("Retry-After", "10");
    return reply(503);
  }
}
