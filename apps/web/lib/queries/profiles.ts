import { cache } from "react";
import { unstable_cache } from "next/cache";
import { buildReviewHydrationSelect } from "@/lib/queries/review-hydration";
import { getOrCreateLoader } from "@/lib/queries/cache-loader";
import { normalizeRelation } from "@/lib/queries/normalize-relation";
import { CREATOR_PERK_KEY } from "@/lib/creator-perks";
import { getViewerReviewCollectionState } from "@/lib/queries/viewer";
import { measureServerTask } from "@/lib/perf";
import { supabasePublic } from "@/lib/supabase/public";

export type PublicProfile = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  spotify_url: string | null;
  apple_music_url: string | null;
  deezer_url: string | null;
  is_official: boolean;
  official_label: string | null;
  created_at: string;
};

export type ProfileReviewEntity = {
  id: string;
  title: string;
  artist_name: string | null;
  cover_url: string | null;
};

export type ProfileReview = {
  id: string;
  title: string | null;
  body: string | null;
  rating: number;
  likes_count: number;
  comments_count: number;
  is_pinned?: boolean;
  created_at: string;
  entities: ProfileReviewEntity | null;
};

type ProfilePublicBundle = {
  profile: PublicProfile;
  creatorPerk: { unlocked_at: string } | null;
  pinnedReview: ProfileReview | null;
  reviews: ProfileReview[];
};

export type ActiveProfile = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  viewer_is_following?: boolean;
};

type ActiveProfileAuthor = Pick<
  PublicProfile,
  "id" | "username" | "display_name" | "avatar_url"
>;

type ActiveProfileRow = {
  author_id: string;
  author: ActiveProfileAuthor | null;
};

const publicProfileLoaders = new Map<string, () => Promise<PublicProfile | null>>();
const profilePageLoaders = new Map<string, () => Promise<ProfilePublicBundle | null>>();
const activeProfileLoaders = new Map<string, () => Promise<ActiveProfile[]>>();

function logProfilesQueryError(
  scope: "getPublicProfileByUsername" | "getRecentlyActiveProfiles",
  error: {
    code?: string | null;
    message?: string | null;
    details?: string | null;
    hint?: string | null;
  },
  context: Record<string, unknown>,
) {
  console.error(`[profiles.${scope}] failed`, {
    code: error.code ?? null,
    message: error.message ?? null,
    details: error.details ?? null,
    hint: error.hint ?? null,
    context,
  });
}

function getActiveProfileAuthor(row: ActiveProfileRow) {
  return row.author;
}

const publicProfileFields = "id, username, display_name, avatar_url, bio, spotify_url, apple_music_url, deezer_url, is_official, official_label, created_at";

export const getPublicProfileByUsername = cache(async (username: string) => {
  return getOrCreateLoader(
    publicProfileLoaders,
    ["public-profile-recovery-v2", username],
    () =>
      unstable_cache(
        async () =>
          measureServerTask(
            "getPublicProfileByUsername",
            async () => {
              const supabase = supabasePublic();

              const { data, error } = await supabase
                .from("profiles")
                .select(publicProfileFields)
                .eq("username", username)
                .maybeSingle<PublicProfile>();

              if (error) {
                logProfilesQueryError("getPublicProfileByUsername", error, {
                  username,
                });
                // A transport/read failure is not evidence that this username is missing.
                // Throw inside unstable_cache so a transient fault cannot pin a false 404.
                throw error;
              }

              return data;
            },
            { username },
          ),
        ["public-profile-recovery-v2", username],
        {
          revalidate: 120,
          tags: ["profiles", `profile:${username}`],
        },
      ),
  )();
});

export async function getRecentlyActiveProfiles(limit = 6): Promise<ActiveProfile[]> {
  return getOrCreateLoader(
    activeProfileLoaders,
    ["recently-active-profiles-recovery-v2", limit],
    () =>
      unstable_cache(
        async () =>
          measureServerTask(
            "getRecentlyActiveProfiles",
            async () => {
              const supabase = supabasePublic();

              const { data, error } = await supabase
                .from("reviews")
                .select(`
                  author_id,
                  author:profiles!reviews_author_id_fkey (
                    id,
                    username,
                    display_name,
                    avatar_url
                  )
                `)
                .order("created_at", { ascending: false })
                .limit(Math.max(limit * 3, 18));

              if (error) {
                logProfilesQueryError("getRecentlyActiveProfiles", error, {
                  limit,
                });
                // Only the caller may substitute an optional empty rail, not cache it.
                throw error;
              }

              const seen = new Set<string>();
              const activeProfiles: ActiveProfile[] = [];
              const normalizedRows = ((data ?? []) as Array<ActiveProfileRow & {
                author: ActiveProfileAuthor | ActiveProfileAuthor[] | null;
              }>).map((entry) => ({
                ...entry,
                author: normalizeRelation(entry.author),
              }));

              for (const row of normalizedRows) {
                if (seen.has(row.author_id)) {
                  continue;
                }

                const author = getActiveProfileAuthor(row);

                if (!author?.username) {
                  continue;
                }

                seen.add(row.author_id);

                activeProfiles.push({
                  id: author.id,
                  username: author.username,
                  display_name: author.display_name,
                  avatar_url: author.avatar_url,
                });

                if (activeProfiles.length >= limit) {
                  break;
                }
              }

              return activeProfiles;
            },
            { limit },
          ),
        ["recently-active-profiles-recovery-v2", String(limit)],
        {
          revalidate: 60,
          tags: ["profiles", "reviews", `recently-active-profiles:${limit}`],
        },
      ),
  )().catch(() => [] as ActiveProfile[]);
}

// Left embeds preserve empty profiles. Keep this select anonymous and bounded
// to the same public columns used by the card and the profile badge.
const profilePageFields = [
  publicProfileFields,
  `reviews!reviews_author_id_fkey(${buildReviewHydrationSelect("all", {
    includeEntity: true,
    includePinned: true,
  })})`,
  "perks:user_creator_perks!user_creator_perks_user_id_fkey(unlocked_at)",
].join(",");

async function readProfilePage(username: string): Promise<ProfilePublicBundle | null> {
  const { data, error } = await supabasePublic()
    .from("profiles")
    .select(profilePageFields)
    .eq("username", username)
    .eq("perks.perk_key", CREATOR_PERK_KEY)
    .order("is_pinned", { referencedTable: "reviews", ascending: false })
    .order("created_at", { referencedTable: "reviews", ascending: false })
    .maybeSingle<PublicProfile & {
      reviews: ProfileReview[];
      perks: { unlocked_at: string }[];
    }>();

  // Never turn an upstream failure into a cached missing profile.
  if (error) throw error;
  if (!data) return null;
  const { reviews = [], perks = [], ...profile } = data;
  const rows = reviews.map((review) => ({
    ...review,
    likes_count: review.likes_count ?? 0,
    comments_count: review.comments_count ?? 0,
    entities: normalizeRelation(review.entities),
  }));
  const pinnedReview = rows.find((review) => review.is_pinned) ?? null;
  return {
    profile,
    creatorPerk: perks[0] ?? null,
    pinnedReview,
    reviews: pinnedReview ? rows.filter((row) => row.id !== pinnedReview.id) : rows,
  };
}

export const getProfilePublicBundle = cache(async (username: string) => {
  const key = ["public-profile-page-v3", username];
  return getOrCreateLoader(profilePageLoaders, key, () =>
    unstable_cache(
      () => measureServerTask("getProfilePublicBundle", () => readProfilePage(username), { username }),
      key,
      { revalidate: 60, tags: ["profiles", "reviews", `profile:${username}`] },
    ),
  )();
});

export async function getProfileViewerState(
  viewerId: string | null | undefined,
  reviewIds: string[],
) {
  if (!viewerId || reviewIds.length === 0) {
    return {
      likedReviewIds: new Set<string>(),
      bookmarkedReviewIds: new Set<string>(),
    };
  }

  return measureServerTask(
    "getProfileViewerState",
    async () => getViewerReviewCollectionState(viewerId, reviewIds),
    { viewerId, reviewCount: reviewIds.length },
  );
}
