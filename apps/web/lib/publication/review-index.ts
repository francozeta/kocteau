export const reviewIndexLimit = 500;
export const reviewIndexLifetimeMs = 24 * 60 * 60 * 1000;
const shortId = /^[0-9a-f]{12}$/;

export type ReviewIndexSnapshot = { generatedAt: number; ids: readonly string[] };

/** A bounded, anonymous-visible admission list, not a visibility authorization cache. */
export function buildReviewIndexSnapshot(rows: unknown, count: number, now: number): ReviewIndexSnapshot {
  if (!Array.isArray(rows) || !Number.isSafeInteger(count) || count < 0 ||
      count > reviewIndexLimit || rows.length !== count || !Number.isSafeInteger(now) || now <= 0) {
    throw new Error("Incomplete or oversized publication index");
  }
  const ids = new Set<string>();
  for (const row of rows) {
    if (!row || typeof row.short_id !== "string" || !shortId.test(row.short_id) || ids.has(row.short_id)) {
      throw new Error("Invalid or ambiguous review identity");
    }
    ids.add(row.short_id);
  }
  return { generatedAt: now, ids: [...ids].sort() };
}

export type ReviewAdmission = "known" | "snapshot-miss" | "unavailable";

export function createReviewAdmission(snapshot: ReviewIndexSnapshot | null) {
  const valid = snapshot && Number.isSafeInteger(snapshot.generatedAt) &&
    snapshot.generatedAt > 0 && snapshot.ids.length <= reviewIndexLimit &&
    snapshot.ids.every(id => shortId.test(id)) &&
    new Set(snapshot.ids).size === snapshot.ids.length;
  const ids = new Set(valid ? snapshot.ids : []);
  return (id: string, now = Date.now()): ReviewAdmission => {
    if (!valid || !snapshot || !Number.isFinite(now) || now < snapshot.generatedAt ||
        now >= snapshot.generatedAt + reviewIndexLifetimeMs) return "unavailable";
    return ids.has(id) ? "known" : "snapshot-miss";
  };
}
