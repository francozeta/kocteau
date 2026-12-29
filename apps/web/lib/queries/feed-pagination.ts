import type { FeedView } from "../feed-view";

export type FeedCursorPayload = { id: string; created_at: string; rating?: number; score?: number };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Keep Postgres microseconds intact: converting to Date would lose precision
// and skip/duplicate rows with nearly identical timestamps.
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
export function decodeFeedCursor(cursor: string | null | undefined): FeedCursorPayload | null {
  if (!cursor || cursor.length > 512 || !/^[A-Za-z0-9_-]+$/.test(cursor)) return null;
  try {
    const p = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    if (!p || typeof p.id !== "string" || !uuid.test(p.id) ||
        typeof p.created_at !== "string" || !timestamp.test(p.created_at) || !Number.isFinite(Date.parse(p.created_at))) return null;
    if (p.rating !== undefined && (typeof p.rating !== "number" || !Number.isFinite(p.rating) || p.rating < 0.5 || p.rating > 5)) return null;
    if (p.score !== undefined && (typeof p.score !== "number" || !Number.isFinite(p.score))) return null;
    return {id:p.id.toLowerCase(),created_at:p.created_at,...(p.rating!==undefined?{rating:p.rating}:{}),...(p.score!==undefined?{score:p.score}:{})};
  } catch { return null; }
}
export function canonicalFeedCursor(cursor: string | null | undefined): string | null {
  const p = decodeFeedCursor(cursor);
  return p ? Buffer.from(JSON.stringify(p)).toString("base64url") : null;
}
export function encodeFeedCursor(review: {id:string;created_at:string;rating:number;recommendation_score?:number|null}, view:FeedView) {
  const payload: FeedCursorPayload = {id:review.id,created_at:review.created_at,
    ...(view==="top-rated"?{rating:review.rating}:{}),
    ...(view==="for-you"&&typeof review.recommendation_score==="number"?{score:review.recommendation_score}:{})};
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}
