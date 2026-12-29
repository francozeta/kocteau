import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import CatalogEntityPage from "@/components/music/catalog-entity-page";
import { getDeezerAlbumPageData } from "@/lib/catalog/page-data";
import { getDeezerAlbum, isDeezerProviderId } from "@/lib/deezer";
import { resolveProviderMetadata } from "@/lib/catalog/provider-metadata";
import { createPageMetadata } from "@/lib/metadata";
import { getEntityPageByProvider } from "@/lib/queries/entities";
import { buildEntityCanonicalPath } from "@/lib/seo-routes";

type ProviderAlbumParams = { providerId: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<ProviderAlbumParams>;
}): Promise<Metadata> {
  const { providerId } = await params;
  const result = await resolveProviderMetadata(providerId, isDeezerProviderId,
    (id) => getEntityPageByProvider("deezer", "album", id), getDeezerAlbum);
  const album = result.kind === "missing" ? null : result.value;
  return createPageMetadata({
    title: album?.title ?? "Album",
    description: album
      ? `Listen through ${album.title}${album.artist_name ? ` by ${album.artist_name}` : ""}.`
      : "Album context on Kocteau.",
    path: result.kind === "local" ? buildEntityCanonicalPath(result.value) : `/album/deezer/${providerId}`,
    image: album?.cover_url,
    noIndex: result.kind !== "local",
  });
}

export default async function DeezerAlbumPage({
  params,
}: {
  params: Promise<ProviderAlbumParams>;
}) {
  const { providerId } = await params;
  if (!isDeezerProviderId(providerId)) notFound();

  const localEntity = await getEntityPageByProvider("deezer", "album", providerId);

  if (localEntity) {
    permanentRedirect(buildEntityCanonicalPath(localEntity));
  }

  const data = await getDeezerAlbumPageData(providerId);

  if (!data) {
    notFound();
  }

  return (
    <CatalogEntityPage
      kind="Album"
      albumPath={`/album/deezer/${providerId}`}
      title={data.album.title}
      subtitle={data.album.artist_name}
      imageUrl={data.album.cover_url}
      details={[data.album.release_date?.slice(0, 4), data.album.record_type]}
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
  );
}
