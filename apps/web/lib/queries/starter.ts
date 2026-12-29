import "server-only";

import { unstable_cache } from "next/cache";
import { measureServerTask } from "@/lib/perf";
import { getOrCreateLoader } from "@/lib/queries/cache-loader";
import type { StarterSurface } from "@/lib/starter/surface";
import {
  createStarterRotationSeed,
  rotateStarterTracks,
} from "@/lib/starter/rotation";
import { supabaseServer } from "@/lib/supabase/server";
import { supabasePublic } from "@/lib/supabase/public";
import type { StarterTrack } from "@/lib/starter";

const publicStarterLoaders = new Map<string, () => Promise<StarterTrack[]>>();

type PublicStarterTrackRow = Pick<
  StarterTrack,
  | "id"
  | "provider"
  | "provider_id"
  | "type"
  | "title"
  | "artist_name"
  | "cover_url"
  | "deezer_url"
  | "prompt"
  | "editorial_note"
> & {
  is_featured: boolean;
  sort_order: number;
  created_at: string;
};

type StarterEntityLookup = {
  id: string;
  provider: string;
  provider_id: string;
  type: string;
};

type ReviewedEntityLookup = {
  entity_id: string;
};

function getStarterTrackKey(track: {
  provider: string;
  provider_id: string;
  type: string;
}) {
  return `${track.provider}:${track.type}:${track.provider_id}`;
}

function isMissingSurfaceRpc(error: { code?: string | null; message?: string | null }) {
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    Boolean(error.message?.includes("get_starter_tracks_for_surface"))
  );
}

function mapPublicStarterTrack(track: PublicStarterTrackRow): StarterTrack {
  return {
    id: track.id,
    provider: track.provider,
    provider_id: track.provider_id,
    type: track.type,
    title: track.title,
    artist_name: track.artist_name,
    cover_url: track.cover_url,
    deezer_url: track.deezer_url,
    prompt: track.prompt,
    editorial_note: track.editorial_note,
    collection_slug: "starter-picks",
    collection_title: "Selections",
    matched_tag_count: 0,
    score: track.is_featured ? 0.35 : 0,
  };
}

export async function getPublicStarterTracks({
  limit = 6,
  seed,
  contextKey = "public",
}: {
  limit?: number;
  seed?: string;
  contextKey?: string | null;
} = {}): Promise<StarterTrack[]> {
  const requestedLimit = Math.max(1, Math.min(limit, 32));
  const rotationSeed = `${seed ?? createStarterRotationSeed()}:${contextKey ?? "public"}`;
  // Rotate the current Selections catalog server-side. Keep the smaller
  // shared pools on other surfaces and the existing 32-item response cap.
  const lookupLimit = contextKey === "search-orbit"
    ? 256
    : Math.max(24, Math.min(requestedLimit * 12, 120));

  // The SQL pool depends on its size, not on caller-controlled rotation context.
  const loader = getOrCreateLoader(
    publicStarterLoaders,
    ["public-starter-pool-v2", lookupLimit],
    () =>
      unstable_cache(
        async () =>
          measureServerTask(
            "getPublicStarterTracks",
            async () => {
              const supabase = supabasePublic();
              const { data, error } = await supabase
                .from("starter_tracks")
                .select(`
                  id,
                  provider,
                  provider_id,
                  type,
                  title,
                  artist_name,
                  cover_url,
                  deezer_url,
                  prompt,
                  editorial_note,
                  is_featured,
                  sort_order,
                  created_at
                `)
                .eq("is_active", true)
                .order("is_featured", { ascending: false })
                .order("sort_order", { ascending: true })
                .order("created_at", { ascending: false })
                .limit(lookupLimit)
                .returns<PublicStarterTrackRow[]>();

              if (error) {
                console.error("[starter.getPublicStarterTracks] failed", {
                  code: error.code ?? null,
                  message: error.message ?? null,
                });

                throw error;
              }

              return (data ?? []).map(mapPublicStarterTrack);
            },
            {
              lookupLimit,
            },
          ),
        ["public-starter-pool-v2", String(lookupLimit)],
        {
          revalidate: 15 * 60,
          tags: ["starter-tracks"],
        },
      ),
  );

  try {
    return rotateStarterTracks(await loader(), rotationSeed).slice(0, requestedLimit);
  } catch {
    // A failed fill must not become a reusable empty catalog.
    return [];
  }
}

export async function getStarterTracks({
  viewerId,
  limit = 6,
}: {
  viewerId: string | null | undefined;
  limit?: number;
}): Promise<StarterTrack[]> {
  return measureServerTask(
    "getStarterTracks",
    async () => {
      const supabase = await supabaseServer();
      const requestedLimit = Math.max(1, Math.min(limit, 12));
      const { data, error } = await supabase.rpc("get_starter_tracks", {
        p_limit: 12,
      });

      if (error) {
        console.error("[starter.getStarterTracks] failed", {
          code: error.code ?? null,
          message: error.message ?? null,
        });

        return [];
      }

      const tracks = (data ?? []) as StarterTrack[];
      const providerIds = Array.from(
        new Set(tracks.map((track) => track.provider_id).filter(Boolean)),
      );

      if (providerIds.length === 0) {
        return tracks.slice(0, requestedLimit);
      }

      if (!viewerId) {
        return tracks.slice(0, requestedLimit);
      }

      const { data: entities, error: entitiesError } = await supabase
        .from("entities")
        .select("id, provider, provider_id, type")
        .in("provider_id", providerIds)
        .returns<StarterEntityLookup[]>();

      if (entitiesError) {
        console.error("[starter.getStarterTracks] entity lookup failed", {
          code: entitiesError.code ?? null,
          message: entitiesError.message ?? null,
        });

        return tracks.slice(0, requestedLimit);
      }

      const entityIds = (entities ?? []).map((entity) => entity.id);

      if (entityIds.length === 0) {
        return tracks.slice(0, requestedLimit);
      }

      const { data: reviewedEntities, error: reviewsError } = await supabase
        .from("reviews")
        .select("entity_id")
        .eq("author_id", viewerId)
        .in("entity_id", entityIds)
        .returns<ReviewedEntityLookup[]>();

      if (reviewsError) {
        console.error("[starter.getStarterTracks] review lookup failed", {
          code: reviewsError.code ?? null,
          message: reviewsError.message ?? null,
        });

        return tracks.slice(0, requestedLimit);
      }

      const reviewedEntityIds = new Set(
        (reviewedEntities ?? []).map((review) => review.entity_id),
      );
      const reviewedStarterKeys = new Set(
        (entities ?? [])
          .filter((entity) => reviewedEntityIds.has(entity.id))
          .map(getStarterTrackKey),
      );

      return tracks
        .filter((track) => !reviewedStarterKeys.has(getStarterTrackKey(track)))
        .slice(0, requestedLimit);
    },
    {
      viewerId,
      limit,
    },
  );
}

export async function getStarterTracksForSurface({
  viewerId,
  limit = 6,
  surface = "home",
  contextKey,
  excludeProviderIds = [],
}: {
  viewerId: string | null | undefined;
  limit?: number;
  surface?: StarterSurface;
  contextKey?: string | null;
  excludeProviderIds?: string[];
}): Promise<StarterTrack[]> {
  return measureServerTask(
    "getStarterTracksForSurface",
    async () => {
      if (!viewerId) {
        return [];
      }

      const supabase = await supabaseServer();
      const requestedLimit = Math.max(1, Math.min(limit, 12));
      const { data, error } = await supabase.rpc("get_starter_tracks_for_surface", {
        p_limit: requestedLimit,
        p_surface: surface,
        p_context_key: contextKey ?? surface,
        p_exclude_provider_ids: excludeProviderIds,
      });

      if (error) {
        console.error("[starter.getStarterTracksForSurface] failed", {
          code: error.code ?? null,
          message: error.message ?? null,
          surface,
          contextKey,
        });

        if (isMissingSurfaceRpc(error)) {
          return getStarterTracks({ viewerId, limit: requestedLimit });
        }

        return [];
      }

      return ((data ?? []) as StarterTrack[]).slice(0, requestedLimit);
    },
    {
      viewerId,
      limit,
      surface,
      contextKey,
    },
  );
}
