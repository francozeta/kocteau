import type { SearchEntityType } from "../search-types.ts";
import { buildEntityCanonicalPath } from "../seo-routes.ts";
import type { CanvasSession } from "./canvas.ts";

type DiscoveryEntityRouteInput = {
  entityId: string | null;
  providerId: string;
  type: SearchEntityType;
  title: string;
  artistName: string | null;
};

export function getDiscoveryEntityPath({
  entityId,
  providerId,
  type,
  title,
  artistName,
}: DiscoveryEntityRouteInput) {
  return buildEntityCanonicalPath({
    id: entityId,
    provider: "deezer",
    provider_id: providerId,
    type,
    title,
    artist_name: artistName,
  });
}

export function matchDiscoverySessionToPath(
  session: CanvasSession | null,
  path: string,
) {
  if (!session) return null;
  const matches = (index: number) => {
    const focus = session.frames[index]?.focus;
    // Slugs are descriptive; provider/type are the stable canvas identity.
    // A shared link with an older slug must still restore its saved frame.
    const match = path.match(discoverySeedPathPattern);
    return focus
      ? match?.[1] === focus.type && match[2] === focus.provider_id
      : path === "/search";
  };
  if (matches(session.cursor)) return session;
  const cursor = session.frames.findLastIndex((_, index) => matches(index));
  return cursor < 0 ? null : { ...session, cursor };
}

// Pass only app-owned fields to the public History API. Both Next and vinext
// attach their own router metadata; copying it marks a shallow write as an
// internal router write and prevents restoration of the live route tree.
export function discoveryHistoryData(state: unknown) {
  if (!state || typeof state !== "object") return {};
  const entry = state as { discovery?: unknown; discoverySearch?: unknown };
  return { discovery: entry.discovery, discoverySearch: entry.discoverySearch };
}

const discoverySeedPathPattern = /^\/search\/(track|album|artist)\/[^/]+\/(\d+)$/;

export function discoverySearchPath(path: string) {
  return path === "/search" || discoverySeedPathPattern.test(path);
}
