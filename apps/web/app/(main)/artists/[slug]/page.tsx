import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import CatalogEntityPage from "@/components/music/catalog-entity-page";
import JsonLd from "@/components/shared/json-ld";
import { buildArtistPageJsonLd } from "@/lib/structured-data";
import { getArtistPageData } from "@/lib/catalog/page-data";
import { createPageMetadata } from "@/lib/metadata";
import { getArtistPageByRouteId } from "@/lib/queries/artists";
import { buildArtistCanonicalPath, parseSeoRouteSegment } from "@/lib/seo-routes";

type ArtistRouteParams = { slug: string };

function routePath({ slug }: ArtistRouteParams) {
  return `/artists/${slug}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<ArtistRouteParams>;
}): Promise<Metadata> {
  const routeParams = await params;
  const identity = parseSeoRouteSegment(routeParams.slug);
  const artist = identity
    ? await getArtistPageByRouteId(identity.id)
    : null;

  if (!artist) {
    notFound();
  }

  return createPageMetadata({
    title: artist.name,
    description: `Essential tracks and releases by ${artist.name}.`,
    path: buildArtistCanonicalPath(artist),
    image: artist.image_url,
  });
}

export default async function ArtistPage({
  params,
}: {
  params: Promise<ArtistRouteParams>;
}) {
  const routeParams = await params;
  const identity = parseSeoRouteSegment(routeParams.slug);

  if (!identity) {
    notFound();
  }

  const artist = await getArtistPageByRouteId(identity.id);

  if (!artist) {
    notFound();
  }

  const canonicalPath = buildArtistCanonicalPath(artist);


  if (canonicalPath !== routePath(routeParams)) {
    permanentRedirect(canonicalPath);
  }

  const data = await getArtistPageData(artist);

  return (
    <>
      <JsonLd data={buildArtistPageJsonLd({ artist, name: data.artist.name, imageUrl: data.artist.picture_url })} id="artist-structured-data" />
      <CatalogEntityPage
        kind="Artist"
        title={data.artist.name}
        imageUrl={data.artist.picture_url}
        details={[
          artist.artist_type,
          artist.country_code,
          artist.genres.slice(0, 3).join(" · "),
        ]}
        context={artist.disambiguation}
        shelves={[
          {
            title: "Essential tracks",
            items: data.tracks.map((track) => ({
              provider: "deezer",
              providerId: track.provider_id,
              type: "track",
              title: track.title,
              artistName: track.artist_name,
              coverUrl: track.cover_url,
            })),
          },
          {
            title: "Releases",
            items: data.albums.map((album) => ({
              provider: "deezer",
              providerId: album.id,
              type: "album",
              title: album.title,
              artistName: album.artist_name ?? data.artist.name,
              coverUrl: album.cover_url,
            })),
          },
        ]}
      />
    </>
  );
}
