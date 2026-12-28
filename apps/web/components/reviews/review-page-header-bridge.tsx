"use client";

import { useEffect } from "react";
import type { EditReviewDialogSeed } from "@/components/reviews/edit-review-dialog";
import { useRouteHeader } from "@/components/shell/route-header-context";

type ReviewPageHeaderBridgeProps = {
  reviewId: string;
  commentsCount?: number;
  entityId?: string | null;
  isAuthenticated?: boolean;
  sharePath?: string;
  title: string;
  entityTitle?: string | null;
  artistName?: string | null;
  reviewTitle?: string | null;
  entityPath?: string | null;
  canManage?: boolean;
  editSeed?: EditReviewDialogSeed | null;
  initialBookmarked?: boolean;
};

export default function ReviewPageHeaderBridge({
  reviewId,
  commentsCount = 0,
  entityId,
  isAuthenticated = false,
  sharePath,
  title,
  entityTitle,
  artistName,
  reviewTitle = null,
  entityPath = null,
  canManage = false,
  editSeed = null,
  initialBookmarked = false,
}: ReviewPageHeaderBridgeProps) {
  const { setDetailHeader } = useRouteHeader();

  useEffect(() => {
    const trackLabel = entityTitle
      ? artistName?.trim()
        ? `${entityTitle} — ${artistName}`
        : entityTitle
      : "Review";

    setDetailHeader({
      kind: "review",
      title,
      shareLabel: title.trim() || trackLabel,
      sharePath: sharePath ?? `/review/${reviewId}`,
      reviewId,
      commentsCount,
      reviewActions: {
        reviewTitle,
        entityTitle: entityTitle ?? null,
        entityId: entityId ?? null,
        entityPath,
        canManage,
        editSeed,
        initialBookmarked,
        isAuthenticated,
      },
      externalLinks: [],
    });

    return () => {
      setDetailHeader(null);
    };
  }, [
    artistName,
    canManage,
    commentsCount,
    editSeed,
    entityId,
    entityPath,
    entityTitle,
    initialBookmarked,
    isAuthenticated,
    reviewId,
    reviewTitle,
    setDetailHeader,
    sharePath,
    title,
  ]);

  return null;
}
