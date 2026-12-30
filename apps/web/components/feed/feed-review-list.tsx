"use client";

import { reviewStack } from "@/components/reviews/review-layout";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { FeedReviewStackSkeleton } from "@/components/feed/feed-loading-skeletons";
import { Button } from "@/components/ui/button";
import { FeedReviewCard } from "@/components/reviews/review-route-cards";
import { Spinner } from "@/components/ui/spinner";
import type { FeedView } from "@/lib/feed-view";
import {
  feedInfiniteQueryOptions,
  type FeedBundleQueryData,
} from "@/queries/feed";

type FeedReviewListViewer = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
} | null;

type FeedReviewListProps = {
  view: FeedView;
  initialPage?: FeedBundleQueryData | null;
  initialRecovery?: boolean;
  claimInitialRecovery?: () => boolean;
  isAuthenticated: boolean;
  viewer: FeedReviewListViewer;
  enablePagination?: boolean;
};

export default function FeedReviewList({
  view,
  initialPage,
  initialRecovery = false,
  claimInitialRecovery,
  isAuthenticated,
  viewer,
  enablePagination = true,
}: FeedReviewListProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [recoveredView, setRecoveredView] = useState<FeedView | null>(null);
  const paused = initialPage === null && recoveredView !== view;
  const feedQuery = useInfiniteQuery({
    ...feedInfiniteQueryOptions(view),
    enabled: !paused,
    // An initial server failure has already consumed the first attempt.
    // The explicit recovery must not enter TanStack's normal retry loop.
    ...(paused ? { retry: false } : {}),
    ...(initialPage
      ? {
          initialData: {
            pages: [initialPage],
            pageParams: [null],
          },
        }
      : {}),
  });
  const { data, fetchNextPage, hasNextPage, isFetchNextPageError, isFetchingNextPage, isPending, isFetching, refetch } =
    feedQuery;
  const followingRefreshFailed =
    view === "following" && feedQuery.isRefetchError && !isFetchNextPageError;
  const recover = useCallback(() => {
    void refetch({ cancelRefetch: false }).then((result) => {
      if (paused && result.isSuccess) setRecoveredView(view);
    });
  }, [refetch, paused, view]);

  useEffect(() => {
    if (!initialRecovery || !paused || !claimInitialRecovery?.()) return;
    // Keep previously successful cards, including an already in-flight read.
    if (!data && !isFetching) recover();
  }, [initialRecovery, paused, claimInitialRecovery, data, isFetching, recover]);
  const reviews = useMemo(() => {
    const seen = new Set<string>();

    return (data?.pages ?? []).flatMap((page) =>
      page.feed.filter((review) => {
        if (seen.has(review.id)) {
          return false;
        }

        seen.add(review.id);
        return true;
      }),
    );
  }, [data?.pages]);
  useEffect(() => {
    const node = sentinelRef.current;

    if (!enablePagination || !node || !hasNextPage || isFetching || isFetchNextPageError || followingRefreshFailed) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;

        if (entry?.isIntersecting) {
          void fetchNextPage({ cancelRefetch: false });
        }
      },
      {
        rootMargin: "360px 0px",
      },
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [enablePagination, fetchNextPage, hasNextPage, isFetchNextPageError, isFetching, followingRefreshFailed]);

  if (!data && (paused || feedQuery.isError) && !isFetching && !initialRecovery) {
    return (
      <div role="alert" className="flex items-center justify-center gap-3 py-12 text-sm">
        Reviews unavailable
        <Button variant="outline" size="sm" onClick={recover}>Try again</Button>
      </div>
    );
  }

  if (isPending || (!data && (isFetching || initialRecovery))) {
    return (
      <div aria-busy="true" aria-label="Loading feed">
        <FeedReviewStackSkeleton signedIn={isAuthenticated} />
      </div>
    );
  }

  if (reviews.length === 0 && !followingRefreshFailed) {
    return <p className="py-12 text-center text-sm text-muted-foreground">No reviews yet</p>;
  }

  return (
    <div className={reviewStack}>
      {reviews.map((review, index) => {
        const author = review.author;

        return (
          <div key={review.id} className="kocteau-review-card-list-item">
            <FeedReviewCard
              review={review}
              entity={review.entities}
              author={author}
              showInteractionBar={isAuthenticated}
              isAuthenticated={isAuthenticated}
              canManage={Boolean(viewer?.id && author?.id === viewer.id)}
              imagePriority={index === 0}
              viewer={viewer}
            />
          </div>
        );
      })}

      {followingRefreshFailed && !isFetching ? (
        <div role="alert" className="flex items-center justify-center gap-3 py-2 text-sm">
          Reviews could not be refreshed
          <Button variant="outline" size="sm" onClick={recover}>Try again</Button>
        </div>
      ) : null}

      {!enablePagination ? null : hasNextPage ? (
        <div
          ref={sentinelRef}
          className="flex min-h-12 items-center justify-center py-2"
        >
          {isFetchingNextPage ? (
            <Spinner className="size-4 text-muted-foreground/70" />
          ) : isFetchNextPageError ? (
            <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void fetchNextPage({ cancelRefetch: false })}>Try again</Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
