import { getShortRouteId, isFullUuid, isShortUuidPrefix } from "../seo-routes";

export function reviewLookupKey(id: string): string | null {
  if (isFullUuid(id)) return getShortRouteId(id);
  return isShortUuidPrefix(id) ? id.toLowerCase() : null;
}

/** A full UUID must match the entire row, never just its indexed prefix. */
export function matchesReviewIdentity(requested: string, actual: string): boolean {
  if (!isFullUuid(actual)) return false;
  if (isFullUuid(requested)) return requested.toLowerCase() === actual.toLowerCase();
  const key = reviewLookupKey(requested);
  return key !== null && getShortRouteId(actual).startsWith(key);
}

export const REVIEW_PUBLIC_METADATA_TAG = "review-public-metadata";
