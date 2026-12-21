"use client";

import { useMemo } from "react";
import type { Ref } from "react";
import { KocteauLikeIcon } from "@/components/icons/kocteau-icons";
import { useReviewLike } from "@/hooks/use-review-like";
import { useReviewAction } from "@/components/reviews/use-review-action";
import { reviewActionClass } from "@/components/reviews/review-layout";

type ReviewLikeButtonProps = {
  reviewId: string;
  initialCount: number;
  initialLiked: boolean;
  isAuthenticated: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
  analyticsSource?: string | null;
};

export default function ReviewLikeButton({
  reviewId,
  initialCount,
  initialLiked,
  isAuthenticated,
  buttonRef,
  analyticsSource = null,
}: ReviewLikeButtonProps) {
  const initialState = useMemo(
    () => ({
      count: Math.max(initialCount, initialLiked ? 1 : 0),
      liked: initialLiked,
    }),
    [initialCount, initialLiked],
  );
  const { state, toggleLike, isPending } = useReviewLike({
    reviewId,
    initialState,
    source: analyticsSource,
  });
  const visibleCount = Math.max(state.count, state.liked ? 1 : 0);

  const handleClick = useReviewAction("like", isAuthenticated, toggleLike);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={handleClick}
      aria-disabled={isPending}
      aria-pressed={state.liked}
      aria-busy={isPending}
      aria-label={state.liked ? "Unlike this review" : "Like this review"}
      className={reviewActionClass}
    >
      <KocteauLikeIcon
        weight={state.liked ? "fill" : "regular"}
        className="size-4"
      />
      <span className="min-w-[3ch] text-start">
        {visibleCount > 0 ? visibleCount : null}
      </span>
    </button>
  );
}
