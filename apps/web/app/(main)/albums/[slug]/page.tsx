import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import CatalogEntityPage from "@/components/music/catalog-entity-page";
import JsonLd from "@/components/shared/json-ld";
import { buildAlbumPageJsonLd } from "@/lib/structured-data";
import { getAlbumPageData } from "@/lib/catalog/page-data";
import { createPageMetadata } from "@/lib/metadata";
import { getEntityPageByRouteId } from "@/lib/queries/entities";
import { buildEntityCanonicalPath, parseSeoRouteSegment } from "@/lib/seo-routes";

type AlbumRouteParams = { slug: string };

function routePath({ slug }: AlbumRouteParams) {
  return `/albums/${slug}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<AlbumRouteParams>;
}): Promise<Metadata> {
  const routeParams = await params;
  const identity = parseSeoRouteSegment(routeParams.slug);
  const entity = identity
    ? await getEntityPageByRouteId(identity.id)
    : null;

  if (!entity || entity.type !== "album") {
    notFound();
  }

  return createPageMetadata({
    title: entity.artist_name
      ? `${entity.title} — ${entity.artist_name}`
      : entity.title,
    description: `Tracks and release context for ${entity.title}${entity.artist_name ? ` by ${entity.artist_name}` : ""}.`,
    path: buildEntityCanonicalPath(entity),
    image: entity.cover_url,
  });
}

export default async function AlbumPage({
  params,
}: {
  params: Promise<AlbumRouteParams>;
}) {
  const routeParams = await params;
  const identity = parseSeoRouteSegment(routeParams.slug);

  if (!identity) {
    notFound();
  }

  const entity = await getEntityPageByRouteId(identity.id);

  if (!entity) {
    notFound();
  }

  const canonicalPath = buildEntityCanonicalPath(entity);

  if (entity.type !== "album" || canonicalPath !== routePath(routeParams)) {
    permanentRedirect(canonicalPath);
  }

  const data = await getAlbumPageData(entity);

  return (
    <>
      <JsonLd data={buildAlbumPageJsonLd({ entity, title: data.title, coverUrl: data.coverUrl })} id="album-structured-data" />
      <CatalogEntityPage
        kind="Album"
        albumPath={canonicalPath}
        title={data.title}
        subtitle={data.artistName}
        imageUrl={data.coverUrl}
        details={[
          data.releaseDate?.slice(0, 4),
          data.recordType,
          data.genres.slice(0, 3).join(" · "),
        ]}
        context={entity.disambiguation}
        shelves={[
          {
            title: "Tracks",
            items: data.tracks.map((track) => ({
              provider: "deezer",
              providerId: track.provider_id,
              type: "track",
              title: track.title,
              artistName: track.artist_name,
              coverUrl: track.cover_url,
            })),
          },
        ]}
      />
    </>
  );
}
