import "server-only";

import { revalidateTag, unstable_cache } from "next/cache";
import { cache } from "react";
import { getOrCreateLoader } from "./cache-loader";
import { canonicalLookupKey, matchesCanonicalIdentity } from "../publication/canonical-identity";
import { getShortRouteId } from "@/lib/seo-routes";

export function canonicalRouteTag(kind: "review" | "entity" | "artist", id: string) {
  return `${kind}-route:${getShortRouteId(id).slice(0, 8)}`;
}

export function expireCanonicalRouteReads(
  kind: "review" | "entity" | "artist",
  id: string,
) {
  revalidateTag(`${kind}:${id.toLowerCase()}`, { expire: 0 });
  revalidateTag(canonicalRouteTag(kind, id), { expire: 0 });
}

/** The unique generated short_id is shared by canonical paths and complete UUIDs.
 * The public-only reader creates its own request-local database client.
 */
export function createCanonicalReader<T extends { id: string }>(
  kind: "review" | "entity" | "artist",
  read: (key: string) => Promise<T[]>,
  sharedTags: readonly string[] = [],
) {
  const loaders = new Map<string, () => Promise<T | null>>();
  async function load(key: string) {
    const rows = await read(key);
    return rows.length === 1 && matchesCanonicalIdentity(key, rows[0].id)
      ? rows[0] : null;
  }
  const byKey = cache(async (key: string) => getOrCreateLoader(
    loaders, [kind, key],
    () => unstable_cache(
      // Bound callbacks let the versioned key stay stable across page and route bundles.
      load.bind(null, key),
      [`${kind}-route-v4`, key],
      { revalidate: 60, tags: [...sharedTags, canonicalRouteTag(kind, key)] },
    ),
  )());
  return async (id: string): Promise<T | null> => {
    const key = canonicalLookupKey(id);
    if (!key) return null;
    const row = await byKey(key);
    return row && matchesCanonicalIdentity(id, row.id) ? row : null;
  };
}
