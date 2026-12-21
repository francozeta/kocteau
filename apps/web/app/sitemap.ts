import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { documentation } from "@/lib/docs";
import { HELP_LAST_UPDATED, helpRoutes } from "@/lib/help";
import { getMetadataBase } from "@/lib/metadata";
import { buildPublicSitemap } from "@/lib/public-sitemap";
import { supabasePublic } from "@/lib/supabase/public";

// The sitemap must not be prerendered during a CI build (which may have no
// catalog access), or frozen at deployment time as new reviews are published.
// Cache successful runtime reads for one hour to avoid hammering Supabase.
export const dynamic = "force-dynamic";

async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = supabasePublic();
  const [profilesResult, reviewsResult, albumsResult, artistsResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, created_at, updated_at")
      .eq("onboarded", true)
      .not("username", "is", null)
      .order("updated_at", { ascending: false })
      .limit(5000),
    supabase
      .from("reviews")
      .select(`
        id,
        author_id,
        title,
        body,
        created_at,
        updated_at,
        entities (
          id,
          created_at,
          updated_at,
          type,
          title,
          artist_name
        )
      `)
      .order("updated_at", { ascending: false })
      .limit(5000),
    supabase
      .from("entities")
      .select("id, provider, provider_id, created_at, updated_at, type, title, artist_name")
      .eq("type", "album")
      .order("updated_at", { ascending: false })
      .limit(5000),
    supabase
      .from("artists")
      .select("id, provider, provider_id, name, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(5000),
  ]);

  // Do not serve a successful but almost-empty sitemap after a transient DB
  // failure: search engines may interpret it as removal of canonical URLs.
  if (
    profilesResult.error ||
    reviewsResult.error ||
    albumsResult.error ||
    artistsResult.error
  ) {
    throw new Error("Public sitemap data could not be loaded");
  }

  return buildPublicSitemap({
    base: getMetadataBase(),
    help: helpRoutes.map((route) => route.href),
    helpUpdated: new Date(HELP_LAST_UPDATED),
    docs: documentation.map((page) => page.href),
    profiles: profilesResult.data,
    reviews: reviewsResult.data,
    albums: albumsResult.data,
    artists: artistsResult.data,
  });
}

const getCachedSitemap = unstable_cache(buildSitemap, ["public-sitemap-v6"], {
  revalidate: 60 * 60,
});

export default function sitemap(): Promise<MetadataRoute.Sitemap> {
  return getCachedSitemap();
}
