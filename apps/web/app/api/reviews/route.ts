import { REVIEW_PUBLIC_METADATA_TAG } from "@/lib/publication/canonical-identity";
import { expireCanonicalRouteReads } from "@/lib/queries/canonical-cache";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import {
  CREATOR_PERK_KEY,
  didUnlockCreatorPerkOnReview,
} from "@/lib/creator-perks";
import { findEntityByProvider } from "@/lib/queries/entities";
import { getViewerReview } from "@/lib/queries/reviews";
import { enforceRateLimit, rateLimits } from "@/lib/rate-limit";
import {
  inferEntityPreferenceTagsFromReview,
  syncEntityPreferenceTagsFromStarterTrack,
} from "@/lib/recommendations/entity-tags";
import { supabaseServer } from "@/lib/supabase/server";
import { createReviewSchema } from "@/lib/validation/schemas";
import { validationErrorResponse } from "@/lib/validation/server";

function logReviewCreationError(
  error: {
    code?: string | null;
    message?: string | null;
    details?: string | null;
    hint?: string | null;
  },
  context: {
    userId: string;
    providerId: string;
    type: string;
    title: string;
  },
) {
  console.error("[reviews.create] failed", {
    code: error.code ?? null,
    message: error.message ?? null,
    details: error.details ?? null,
    hint: error.hint ?? null,
    context,
  });
}

function logCreatorPerkReadError(
  error: {
    code?: string | null;
    message?: string | null;
    details?: string | null;
    hint?: string | null;
  },
  context: {
    stage: "before-create" | "after-create";
    userId: string;
    reviewId?: string | null;
  },
) {
  console.error("[reviews.create.creator-perk] failed", {
    code: error.code ?? null,
    message: error.message ?? null,
    details: error.details ?? null,
    hint: error.hint ?? null,
    context,
  });
}

export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const rateLimited = await enforceRateLimit(
    rateLimits.createReview,
    auth.user.id,
  );

  if (rateLimited) {
    return rateLimited;
  }

  const payload = (await req.json().catch(() => null)) as unknown;
  const parsed = createReviewSchema.safeParse(payload);

  if (!parsed.success) {
    return validationErrorResponse(parsed.error, "Please review the track and rating before publishing.");
  }

  const review = parsed.data;

  const { data: existingCreatorPerk, error: existingCreatorPerkError } =
    await supabase
      .from("user_creator_perks")
      .select("first_review_id")
      .eq("user_id", auth.user.id)
      .eq("perk_key", CREATOR_PERK_KEY)
      .maybeSingle<{ first_review_id: string | null }>();

  if (existingCreatorPerkError) {
    logCreatorPerkReadError(existingCreatorPerkError, {
      stage: "before-create",
      userId: auth.user.id,
    });
  }

  const hadCreatorPerkBefore = Boolean(existingCreatorPerk);

  const { data, error } = await supabase.rpc("create_review_with_entity", {
    p_provider: review.provider,
    p_provider_id: review.provider_id,
    p_type: review.type,
    p_title: review.title,
    p_artist_name: review.artist_name ?? undefined,
    p_artist_provider_id: review.artist_provider_id ?? undefined,
    p_artist_image_url: review.artist_picture_url ?? undefined,
    p_album_provider_id: review.album_provider_id ?? undefined,
    p_album_title: review.album_title ?? undefined,
    p_album_cover_url: review.album_cover_url ?? undefined,
    p_album_deezer_url: review.album_deezer_url ?? undefined,
    p_album_release_date: review.album_release_date ?? undefined,
    p_album_record_type: review.album_record_type ?? undefined,
    p_cover_url: review.cover_url ?? undefined,
    p_deezer_url: review.deezer_url ?? undefined,
    p_review_title: review.review_title ?? undefined,
    p_review_body: review.review_body ?? undefined,
    p_rating: review.rating,
    p_is_pinned: review.is_pinned,
  });

  if (error) {
    logReviewCreationError(error, {
      userId: auth.user.id,
      providerId: review.provider_id,
      type: review.type,
      title: review.title,
    });

    const isDuplicateReview =
      error.code === "23505" ||
      error.message?.toLowerCase().includes("duplicate key") ||
      false;

    if (isDuplicateReview) {
      const existingEntity = await findEntityByProvider(
        review.provider,
        review.type,
        review.provider_id,
      );
      const existingReview =
        existingEntity?.id
          ? await getViewerReview(existingEntity.id, auth.user.id)
          : null;

      return NextResponse.json(
        {
          error:
            "No puedes hacer una reseña de la misma canción dos veces. Puedes editar tu reseña existente.",
          code: "ALREADY_REVIEWED",
          reviewId: existingReview?.id ?? null,
          entityId: existingEntity?.id ?? null,
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        error: "Ocurrió un error al crear la reseña. Intenta nuevamente.",
        code: error.code === "42501" ? "UNAUTHORIZED" : "CREATE_REVIEW_FAILED",
      },
      { status: error.code === "42501" ? 401 : 500 }
    );
  }

  const result = Array.isArray(data) ? data[0] : data;
  const reviewId = result?.review_id ?? null;
  const entityId = result?.entity_id ?? null;
  let creatorPerkUnlocked = false;

  await syncEntityPreferenceTagsFromStarterTrack(supabase, {
    entityId,
    provider: review.provider,
    providerId: review.provider_id,
    type: review.type,
    context: "reviews.create",
  });

  await inferEntityPreferenceTagsFromReview(supabase, {
    entityId,
    rating: review.rating,
    context: "reviews.create",
  });

  if (reviewId) {
    const { data: persistedCreatorPerk, error: persistedCreatorPerkError } =
      await supabase
        .from("user_creator_perks")
        .select("first_review_id")
        .eq("user_id", auth.user.id)
        .eq("perk_key", CREATOR_PERK_KEY)
        .maybeSingle<{ first_review_id: string | null }>();

    if (persistedCreatorPerkError) {
      logCreatorPerkReadError(persistedCreatorPerkError, {
        stage: "after-create",
        userId: auth.user.id,
        reviewId,
      });
    } else {
      creatorPerkUnlocked = didUnlockCreatorPerkOnReview({
        hadPerkBefore: hadCreatorPerkBefore,
        reviewId,
        persistedFirstReviewId: persistedCreatorPerk?.first_review_id ?? null,
      });
    }
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", auth.user.id)
    .maybeSingle<{ username: string | null }>();

  revalidateTag("feed", "max");
  revalidateTag("reviews", "max");
  // Author or catalog metadata is embedded in the public review projection.
  revalidateTag(REVIEW_PUBLIC_METADATA_TAG, "max");
  revalidateTag("profiles", "max");
  revalidateTag("entities", "max");
  revalidateTag(`profile:${auth.user.id}:reviews`, "max");
  revalidateTag(`creator-perks:${auth.user.id}`, "max");

  if (entityId) {
    expireCanonicalRouteReads("entity", entityId);
    revalidateTag(`entity:${entityId}:reviews`, "max");
    revalidatePath(`/track/${entityId}`);
  }

  if (reviewId) {
    expireCanonicalRouteReads("review", reviewId);
  }

  if (profile?.username) {
    revalidateTag(`profile:${profile.username}`, "max");
    revalidatePath(`/u/${profile.username}`);
  }

  revalidatePath("/");
  revalidatePath("/track");

  return NextResponse.json({
    ok: true,
    review: result,
    reviewId,
    entityId,
    authorUsername: profile?.username ?? null,
    creatorPerkUnlocked,
  });
}
