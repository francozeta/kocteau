import { createTrackOgImage } from "@/lib/og";
import { getEntityPageById } from "@/lib/queries/entities";
import { isFullUuid } from "@/lib/seo-routes";

export const runtime = "nodejs";
export const revalidate = 300;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isFullUuid(id)) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  let entity;
  try {
    entity = await getEntityPageById(id, { throwOnError: true });
  } catch {
    return new Response("Temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  if (!entity || entity.type !== "track") {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  return createTrackOgImage({
    title: entity.title,
    artistName: entity.artist_name,
    coverUrl: entity.cover_url,
  });
}
