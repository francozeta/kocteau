import { NextResponse } from "next/server";
import { isDeezerProviderId } from "@/lib/deezer";
import { getEntityPageByRouteId } from "@/lib/queries/entities";
import { getArtistPageById } from "@/lib/queries/artists";
import { getTrackRecommendations } from "@/lib/queries/track-recommendations";
import { isFullUuid } from "@/lib/seo-routes";
import { withSearchDeadline } from "@/lib/search/deadline";

const noStore = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export function HEAD() {
  return new Response(null, { status: 405, headers: { ...noStore, Allow: "GET" } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("entityId");
  const lane = params.get("lane");
  if (!id || !isFullUuid(id) || (lane !== "related" && lane !== "deep") ||
      params.size !== 2) {
    return NextResponse.json({ error: "Invalid track or recommendation lane." }, { status: 400, headers: noStore });
  }
  try {
    const entity = await getEntityPageByRouteId(id);
    if (!entity || entity.type !== "track" || entity.provider !== "deezer" || !isDeezerProviderId(entity.provider_id)) {
      return NextResponse.json({ error: "Track unavailable." }, { status: 404, headers: noStore });
    }
    const artist = entity.artist_id ? await getArtistPageById(entity.artist_id) : null;
    const contextArtist = artist?.provider === "deezer" && isDeezerProviderId(artist.provider_id)
      ? { id: artist.provider_id, name: artist.name, fan_count: null }
      : null;
    const groups = await withSearchDeadline((signal) => getTrackRecommendations({
      currentEntityId: entity.id,
      currentProviderId: entity.provider_id,
      title: entity.title,
      artistName: entity.artist_name,
      includeLocalSignals: false,
      includeRelatedCandidates: lane === "related",
      includeDeepCuts: lane === "deep",
      contextArtist,
      strictProvider: true,
      signal,
    }), { signal: request.signal, timeoutMs: 4_500 });
    return NextResponse.json({ groups }, {
      headers: {
        "Cache-Control": request.headers.has("cookie") || request.headers.has("authorization")
          ? "private, no-store" : "public, max-age=60, s-maxage=300",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    return NextResponse.json({ error: "Recommendations unavailable. Try again." }, {
      status: request.signal.aborted ? 499 : 503, headers: noStore,
    });
  }
}
