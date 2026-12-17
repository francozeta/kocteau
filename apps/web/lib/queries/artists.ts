import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";
import { isFullUuid } from "@/lib/seo-routes";
import { createCanonicalReader } from "@/lib/queries/canonical-cache";
import { supabasePublic } from "@/lib/supabase/public";
import type { Database } from "@/lib/supabase/database.types";

export type ArtistPage = Database["public"]["Tables"]["artists"]["Row"];

const artistSelect =
  "id, provider, provider_id, name, image_url, deezer_url, musicbrainz_id, musicbrainz_match_score, artist_type, country_code, disambiguation, life_span_begin, life_span_end, genres, musicbrainz_synced_at, short_id, created_at, updated_at";
const artistLookupRevalidateSeconds = 15 * 60;

function logArtistQueryError(
  scope: string,
  error: { code?: string | null; message?: string | null },
  context: Record<string, unknown>,
) {
  console.error(`[artists.${scope}] failed`, {
    code: error.code ?? null,
    message: error.message ?? null,
    context,
  });
}

export const getArtistPageByRouteId = createCanonicalReader<ArtistPage>(
  "artist",
  async (key) => {
    const query = supabasePublic().from("artists").select(artistSelect).limit(2);
    const { data, error } = await (key.length === 8
      ? query.like("short_id", `${key}%`) : query.eq("short_id", key)).returns<ArtistPage[]>();
    if (error) throw error;
    return data ?? [];
  },
  ["artists"],
);

export async function getArtistPageById(
  artistId: string,
  { throwOnError = false }: { throwOnError?: boolean } = {},
) {
  if (!isFullUuid(artistId)) return null;
  try {
    return await getArtistPageByRouteId(artistId);
  } catch (error) {
    logArtistQueryError("getArtistPageById", error as { code?: string; message?: string }, { artistId });
    if (throwOnError) throw error;
    return null;
  }
}

export const getArtistPageByProvider = cache(async function getArtistPageByProvider(
  provider: string,
  providerId: string,
) {
  try {
    const loader = unstable_cache(
      async () => {
        const { data, error } = await supabasePublic()
          .from("artists")
          .select(artistSelect)
          .eq("provider", provider)
          .eq("provider_id", providerId)
          .maybeSingle<ArtistPage>();

        if (error) {
          throw error;
        }

        return data;
      },
      ["artist-page-by-provider", provider, providerId],
      {
        revalidate: artistLookupRevalidateSeconds,
        tags: ["artists", `artist-provider:${provider}:${providerId}`],
      },
    );

    return await loader();
  } catch (error) {
    logArtistQueryError(
      "getArtistPageByProvider",
      error as { code?: string; message?: string },
      { provider, providerId },
    );
    return null;
  }
});
