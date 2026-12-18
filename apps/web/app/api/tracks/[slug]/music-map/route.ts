import { deniedPublicRead } from "@/lib/publication/traffic-policy";
import { getEntityPageByRouteId } from "@/lib/queries/entities";
import { canExpandTrackMusicMap, getTrackMusicMap } from "@/lib/queries/track-recommendations";
import { buildEntityCanonicalPath, parseSeoRouteSegment } from "@/lib/seo-routes";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (deniedPublicRead(request)) return new Response(null, { status: 404, headers });

  const { slug } = await params;
  const identity = parseSeoRouteSegment(slug);
  if (!identity) return new Response(null, { status: 404, headers });

  const entity = await getEntityPageByRouteId(identity.id);
  if (!entity || !canExpandTrackMusicMap(entity) || buildEntityCanonicalPath(entity) !== "/tracks/" + slug) {
    return new Response(null, { status: 404, headers });
  }

  return Response.json(await getTrackMusicMap(entity, true), { headers });
}

export function HEAD() {
  return new Response(null, { status: 404, headers });
}
