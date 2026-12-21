"use client";

import { useMemo } from "react";
import type { Ref } from "react";
import { KocteauBookmarkIcon } from "@/components/icons/kocteau-icons";
import { useReviewBookmark } from "@/hooks/use-review-bookmark";
import { useReviewAction } from "@/components/reviews/use-review-action";
import { reviewActionClass } from "@/components/reviews/review-layout";

type ReviewBookmarkButtonProps = {
  reviewId: string;
  initialBookmarked: boolean;
  isAuthenticated: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
  analyticsSource?: string | null;
};

export default function ReviewBookmarkButton({
  reviewId,
  initialBookmarked,
  isAuthenticated,
  buttonRef,
  analyticsSource = null,
}: ReviewBookmarkButtonProps) {
  const initialState = useMemo(
    () => ({
      bookmarked: initialBookmarked,
    }),
    [initialBookmarked],
  );
  const { state, toggleBookmark, isPending } = useReviewBookmark({
    reviewId,
    initialState,
    source: analyticsSource,
  });

  const handleClick = useReviewAction("bookmark", isAuthenticated, toggleBookmark);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={handleClick}
      aria-disabled={isPending}
      aria-pressed={state.bookmarked}
      aria-busy={isPending}
      aria-label={state.bookmarked ? "Remove from saved reviews" : "Save this review"}
      className={reviewActionClass}
    >
      <KocteauBookmarkIcon
        weight={state.bookmarked ? "fill" : "regular"}
        className="size-4"
      />
    </button>
  );
}
