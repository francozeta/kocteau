"use client";

import { reviewStack } from "@/components/reviews/review-layout";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { FeedReviewStackSkeleton } from "@/components/feed/feed-loading-skeletons";
import { Button } from "@/components/ui/button";
import { FeedReviewCard } from "@/components/reviews/review-route-cards";
import { Spinner } from "@/components/ui/spinner";
import { trackAnalyticsEvent } from "@/lib/analytics/client";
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

const reviewReadThresholds = [
  { depth: 50, eventType: "review_read_50" },
  { depth: 90, eventType: "review_read_90" },
] as const;
const minimumReadDwellMs = 1200;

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
  const trackedPageKeysRef = useRef(new Set<string>());
  const reviewNodeRefs = useRef(new Map<string, HTMLDivElement>());
  const trackedReadThresholdsRef = useRef(new Set<string>());
  const reviewVisibleSinceRef = useRef(new Map<string, number>());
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
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isPending, isFetching, refetch } =
    feedQuery;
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
  const forYouReadAnalyticsReviews = useMemo(
    () =>
      reviews.map((review, position) => ({
        id: review.id,
        entityId: review.entities?.id ?? null,
        reason: review.recommendation_reason ?? null,
        position,
      })),
    [reviews],
  );
  const setReviewNodeRef = useCallback(
    (reviewId: string) => (node: HTMLDivElement | null) => {
      if (node) {
        reviewNodeRefs.current.set(reviewId, node);
        return;
      }

      reviewNodeRefs.current.delete(reviewId);
    },
    [],
  );

  useEffect(() => {
    if (view !== "for-you" || !isAuthenticated) {
      return;
    }

    let reviewPositionOffset = 0;

    (data?.pages ?? []).forEach((page, pageIndex) => {
      const reviewIds = page.feed.map((review) => review.id);
      const pageStartPosition = reviewPositionOffset;
      reviewPositionOffset += page.feed.length;

      if (reviewIds.length === 0) {
        return;
      }

      const pageKey = `${view}:${pageIndex}:${reviewIds.join(",")}`;

      if (trackedPageKeysRef.current.has(pageKey)) {
        return;
      }

      trackedPageKeysRef.current.add(pageKey);
      trackAnalyticsEvent({
        eventType: "feed_loaded",
        source: "feed:for-you",
        metadata: {
          view,
          page_index: pageIndex,
          review_count: reviewIds.length,
          starter_count: 0,
          review_ids: reviewIds,
          has_cursor: Boolean(page.nextCursor),
          has_next_page: Boolean(page.nextCursor),
        },
      });

      page.feed.forEach((review, reviewIndex) => {
        trackAnalyticsEvent({
          eventType: "review_impression",
          source: "feed:for-you",
          metadata: {
            review_id: review.id,
            entity_id: review.entities?.id ?? null,
            reason: review.recommendation_reason ?? null,
            page_index: pageIndex,
            position: pageStartPosition + reviewIndex,
          },
        });
      });
    });
  }, [data?.pages, isAuthenticated, view]);

  useEffect(() => {
    if (
      view !== "for-you" ||
      !isAuthenticated ||
      forYouReadAnalyticsReviews.length === 0
    ) {
      return;
    }

    const scrollRoot = document.querySelector<HTMLElement>(
      "[data-kocteau-scroll-main]",
    );
    const reviewById = new Map(
      forYouReadAnalyticsReviews.map((review) => [review.id, review]),
    );
    let frame = 0;
    let dwellTimer = 0;

    function getViewportBounds() {
      if (scrollRoot) {
        const rect = scrollRoot.getBoundingClientRect();
        return {
          top: rect.top,
          bottom: rect.bottom,
        };
      }

      return {
        top: 0,
        bottom: window.innerHeight,
      };
    }

    function measureReadDepth() {
      frame = 0;
      const now = performance.now();
      const viewport = getViewportBounds();

      for (const review of reviewById.values()) {
        const node = reviewNodeRefs.current.get(review.id);

        if (!node) {
          continue;
        }

        const rect = node.getBoundingClientRect();

        if (
          rect.height <= 0 ||
          rect.bottom <= viewport.top ||
          rect.top >= viewport.bottom
        ) {
          reviewVisibleSinceRef.current.delete(review.id);
          continue;
        }

        if (!reviewVisibleSinceRef.current.has(review.id)) {
          reviewVisibleSinceRef.current.set(review.id, now);
        }

        const visibleFor =
          now - (reviewVisibleSinceRef.current.get(review.id) ?? now);

        const progress = Math.max(
          0,
          Math.min(1, (viewport.bottom - rect.top) / rect.height),
        );

        for (const threshold of reviewReadThresholds) {
          if (progress < threshold.depth / 100) {
            continue;
          }

          if (visibleFor < minimumReadDwellMs) {
            scheduleMeasureReadDepthAfter(minimumReadDwellMs - visibleFor);
            continue;
          }

          const thresholdKey = `${review.id}:${threshold.depth}`;

          if (trackedReadThresholdsRef.current.has(thresholdKey)) {
            continue;
          }

          trackedReadThresholdsRef.current.add(thresholdKey);
          trackAnalyticsEvent({
            eventType: threshold.eventType,
            source: "feed:for-you",
            metadata: {
              review_id: review.id,
              entity_id: review.entityId,
              reason: review.reason,
              position: review.position,
              read_depth: threshold.depth,
            },
          });
        }
      }
    }

    function scheduleMeasureReadDepthAfter(delay: number) {
      if (dwellTimer) {
        return;
      }

      dwellTimer = window.setTimeout(
        () => {
          dwellTimer = 0;
          scheduleMeasureReadDepth();
        },
        Math.max(0, delay),
      );
    }

    function scheduleMeasureReadDepth() {
      if (frame) {
        return;
      }

      frame = window.requestAnimationFrame(measureReadDepth);
    }

    scheduleMeasureReadDepth();
    window.addEventListener("resize", scheduleMeasureReadDepth);
    scrollRoot?.addEventListener("scroll", scheduleMeasureReadDepth, {
      passive: true,
    });

    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      if (dwellTimer) {
        window.clearTimeout(dwellTimer);
      }

      window.removeEventListener("resize", scheduleMeasureReadDepth);
      scrollRoot?.removeEventListener("scroll", scheduleMeasureReadDepth);
    };
  }, [forYouReadAnalyticsReviews, isAuthenticated, view]);

  useEffect(() => {
    const node = sentinelRef.current;

    if (!enablePagination || !node || !hasNextPage) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;

        if (entry?.isIntersecting && !isFetchingNextPage) {
          void fetchNextPage();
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
  }, [enablePagination, fetchNextPage, hasNextPage, isFetchingNextPage]);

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

  if (reviews.length === 0) {
    return <p className="py-12 text-center text-sm text-muted-foreground">No reviews yet</p>;
  }

  return (
    <div className={reviewStack}>
      {reviews.map((review, index) => {
        const author = review.author;

        return (
          <div key={review.id} ref={setReviewNodeRef(review.id)} className="kocteau-review-card-list-item">
            <FeedReviewCard
              review={review}
              entity={review.entities}
              author={author}
              showInteractionBar={isAuthenticated}
              isAuthenticated={isAuthenticated}
              canManage={Boolean(viewer?.id && author?.id === viewer.id)}
              imagePriority={index === 0}
              analyticsSource={view === "for-you" ? "feed:for-you" : null}
              viewer={viewer}
            />
          </div>
        );
      })}

      {!enablePagination ? null : hasNextPage ? (
        <div
          ref={sentinelRef}
          className="flex min-h-12 items-center justify-center py-2"
        >
          {isFetchingNextPage ? (
            <Spinner className="size-4 text-muted-foreground/70" />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
