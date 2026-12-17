import "server-only";

import type {
  ReviewCardAuthor,
  ReviewCardData,
  ReviewCardEntity,
} from "@/components/reviews/review-card";
import {
  runReviewListQuery,
} from "@/lib/queries/review-likes";
import { createCanonicalReader } from "@/lib/queries/canonical-cache";
import { normalizeRelation } from "@/lib/queries/normalize-relation";
import { buildReviewHydrationSelect } from "@/lib/queries/review-hydration";
import { getViewerReviewCollectionState } from "@/lib/queries/viewer";
import { measureServerTask } from "@/lib/perf";
import { isFullUuid } from "@/lib/seo-routes";
import { REVIEW_PUBLIC_METADATA_TAG } from "@/lib/publication/canonical-identity";
import { supabasePublic } from "@/lib/supabase/public";
import { supabaseServer } from "@/lib/supabase/server";

export type ReviewPageReview = {
  id: ReviewCardData["id"];
  title: ReviewCardData["title"];
  body: ReviewCardData["body"];
  rating: ReviewCardData["rating"];
  likes_count: ReviewCardData["likes_count"];
  comments_count: ReviewCardData["comments_count"];
  created_at: ReviewCardData["created_at"];
  is_pinned?: boolean;
  entities: ReviewPageEntity | null;
  author: ReviewCardAuthor | null;
};

export type ReviewPageEntity = ReviewCardEntity & {
  provider: string;
  provider_id: string;
  type: "track" | "album";
  deezer_url: string | null;
};

export type ViewerReview = {
  id: string;
};

function normalizeReviewPageReview(review: ReviewPageReview): ReviewPageReview {
  return {
    ...review,
    entities: normalizeRelation(review.entities),
    author: normalizeRelation(review.author),
  };
}

function logQueryFallbackError(
  scope: "getViewerReview" | "getPublicReviewById",
  error: {
    code?: string | null;
    message?: string | null;
    details?: string | null;
    hint?: string | null;
  },
  context: Record<string, unknown>,
) {
  console.error(`[reviews.${scope}] failed`, {
    code: error.code ?? null,
    message: error.message ?? null,
    details: error.details ?? null,
    hint: error.hint ?? null,
    context,
  });
}

export const getPublicReviewByRouteId = createCanonicalReader<ReviewPageReview>(
  "review",
  (key) => measureServerTask("getPublicReviewByRouteId", async () => {
    const reviews = await runReviewListQuery<ReviewPageReview>(async (mode) => {
      const query = supabasePublic().from("reviews")
        .select(buildReviewHydrationSelect(mode, { includeAuthor: true, includeEntity: true, includePinned: true }))
        .limit(2);
      return (key.length === 8 ? query.like("short_id", `${key}%`) : query.eq("short_id", key))
        .returns<ReviewPageReview[]>();
    }, { throwOnError: true });
    return reviews.map(normalizeReviewPageReview);
  }, { routeId: key }),
  [REVIEW_PUBLIC_METADATA_TAG],
);

export async function getPublicReviewById(
  rawId: string,
  { throwOnError = false }: { throwOnError?: boolean } = {},
) {
  if (!isFullUuid(rawId)) return null;
  try {
    return await getPublicReviewByRouteId(rawId);
  } catch (error) {
    logQueryFallbackError(
      "getPublicReviewById",
      error as { code?: string; message?: string; details?: string; hint?: string },
      { reviewId: rawId.toLowerCase() },
    );
    if (throwOnError) throw error;
    return null;
  }
}

export async function getReviewViewerState(
  viewerId: string | null | undefined,
  reviewId: string,
) {
  if (!viewerId) {
    return {
      liked: false,
      bookmarked: false,
    };
  }

  const { likedReviewIds, bookmarkedReviewIds } = await measureServerTask(
    "getReviewViewerState",
    async () => getViewerReviewCollectionState(viewerId, [reviewId]),
    { viewerId, reviewId },
  );

  return {
    liked: likedReviewIds.has(reviewId),
    bookmarked: bookmarkedReviewIds.has(reviewId),
  };
}

export async function getReviewPageBundle(
  reviewId: string,
  viewerId?: string | null,
) {
  const [review, viewerState] = await Promise.all([
    getPublicReviewById(reviewId, { throwOnError: true }),
    getReviewViewerState(viewerId, reviewId),
  ]);

  if (!review) {
    return null;
  }

  return {
    review,
    ...viewerState,
  };
}

export async function getViewerReview(
  entityId: string,
  viewerId: string | null | undefined,
) {
  if (!viewerId) {
    return null;
  }

  return measureServerTask(
    "getViewerReview",
    async () => {
      const supabase = await supabaseServer();
      const { data, error } = await supabase
        .from("reviews")
        .select("id")
        .eq("entity_id", entityId)
        .eq("author_id", viewerId)
        .maybeSingle<ViewerReview>();

      if (error) {
        logQueryFallbackError("getViewerReview", error, {
          entityId,
          viewerId,
        });
        return null;
      }

      return data;
    },
    { entityId, viewerId },
  );
}
