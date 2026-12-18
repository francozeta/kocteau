import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import CatalogEntityPage from "@/components/music/catalog-entity-page";
import { getDeezerArtistPageData } from "@/lib/catalog/page-data";
import { getDeezerArtist, isDeezerProviderId } from "@/lib/deezer";
import { resolveProviderMetadata } from "@/lib/catalog/provider-metadata";
import { createPageMetadata } from "@/lib/metadata";
import { getArtistPageByProvider } from "@/lib/queries/artists";
import { buildEntityCanonicalPath } from "@/lib/seo-routes";

type ProviderArtistParams = { providerId: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<ProviderArtistParams>;
}): Promise<Metadata> {
  const { providerId } = await params;
  const result = await resolveProviderMetadata(providerId, isDeezerProviderId,
    (id) => getArtistPageByProvider("deezer", id), getDeezerArtist);
  const artist = result.kind === "missing" ? null : result.value;
  return createPageMetadata({
    title: artist?.name ?? "Artist",
    description: artist ? `Tracks and releases from ${artist.name}.` : "Artist context on Kocteau.",
    path: result.kind === "local" ? buildEntityCanonicalPath({
      id: result.value.id, type: "artist", title: result.value.name,
    }) : `/artist/deezer/${providerId}`,
    image: result.kind === "local" ? result.value.image_url
      : result.kind === "remote" ? result.value.picture_url : undefined,
    noIndex: result.kind !== "local",
  });
}

export default async function DeezerArtistPage({
  params,
}: {
  params: Promise<ProviderArtistParams>;
}) {
  const { providerId } = await params;
  if (!isDeezerProviderId(providerId)) notFound();

  const localArtist = await getArtistPageByProvider("deezer", providerId);

  if (localArtist) {
    permanentRedirect(
      buildEntityCanonicalPath({
        id: localArtist.id,
        provider: localArtist.provider,
        provider_id: localArtist.provider_id,
        type: "artist",
        title: localArtist.name,
      }),
    );
  }

  const data = await getDeezerArtistPageData(providerId);

  if (!data) {
    notFound();
  }

  return (
    <CatalogEntityPage
      kind="Artist"
      title={data.artist.name}
      imageUrl={data.artist.picture_url}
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
  );
}
