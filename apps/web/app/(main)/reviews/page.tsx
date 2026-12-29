import { readingHeading, reviewColumn, reviewStack } from "@/components/reviews/review-layout";
import { Suspense } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import { KocteauChevronRightSmallIcon } from "@/components/icons/kocteau-icons";
import { notFound } from "next/navigation";
import { canonicalFeedCursor } from "@/lib/queries/feed-pagination";
import { FeedReviewStackSkeleton } from "@/components/feed/feed-loading-skeletons";
import { FeedReviewCard } from "@/components/reviews/review-route-cards-server";
import JsonLd from "@/components/shared/json-ld";
import { getCurrentUserId } from "@/lib/auth/server";
import { createPageMetadata } from "@/lib/metadata";
import { getFeedPage, getFeedViewerState } from "@/lib/queries/feed";
import { buildReviewsPageJsonLd } from "@/lib/structured-data";

export const metadata = createPageMetadata({
  title: "Music Reviews",
  description:
    "Read recent public music reviews, ratings, and listening notes from Kocteau.",
  path: "/reviews",
});

async function PublicReviewsList({ cursor }: { cursor: string | null }) {
  // Public reviews and viewer identity are independent. Start the shared public
  // read immediately instead of serializing it behind session resolution.
  const [publicBundle, userId] = await Promise.all([
    getFeedPage({
      view: "latest",
      includeActiveUsers: false,
      publicOnly: true,
      limit: 14,
      cursor,
    }),
    getCurrentUserId(),
  ]);
  const viewerState =
    userId && publicBundle.feed.length > 0
      ? await getFeedViewerState(
          userId,
          publicBundle.feed.map((review) => review.id),
        )
      : {
          likedReviewIds: new Set<string>(),
          bookmarkedReviewIds: new Set<string>(),
        };
  const reviews = publicBundle.feed.map((review) => ({
    ...review,
    viewer_has_liked: viewerState.likedReviewIds.has(review.id),
    viewer_has_bookmarked: viewerState.bookmarkedReviewIds.has(review.id),
  }));
  const structuredEntries = reviews.flatMap((review) => {
    const entity = review.entities;
    const author = review.author;

    if (!entity?.id || !author?.username) {
      return [];
    }

    return [
      {
        reviewId: review.id,
        reviewTitle: review.title,
        reviewBody: review.body,
        rating: review.rating,
        entity: {
          id: entity.id,
          provider: entity.provider,
          providerId: entity.provider_id,
          type: entity.type,
          title: entity.title,
          artistName: entity.artist_name,
          coverUrl: entity.cover_url,
        },
        author: {
          username: author.username,
          displayName: author.display_name,
        },
      },
    ];
  });

  return (
    <>
      <JsonLd data={buildReviewsPageJsonLd(structuredEntries)} id="reviews-structured-data" />
      <div className={reviewStack}>
        {reviews.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">No public reviews yet.</p>
        ) : null}
        {reviews.map((review, index) => {
          const entity = review.entities;
          const author = review.author;

          return (
            <FeedReviewCard
              key={review.id}
              review={review}
              entity={entity}
              author={author}
              isAuthenticated={Boolean(userId)}
              canManage={Boolean(userId && author?.id === userId)}
              imagePriority={index === 0}
              showInteractionBar
            />
          );
        })}
        <nav aria-label="Review pages" className="flex items-center justify-between gap-4 pt-4 text-sm">
          {cursor ? <Link href="/reviews" prefetch={false} className="text-muted-foreground hover:text-foreground">Latest reviews</Link> : <span />}
          {publicBundle.nextCursor ? (
            <Link
              href={`/reviews?after=${encodeURIComponent(publicBundle.nextCursor)}`}
              prefetch={false}
              aria-label="Next page of reviews"
              rel="next"
              className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-2"
            >
              <KocteauChevronRightSmallIcon aria-hidden="true" className="size-5" />
            </Link>
          ) : null}
        </nav>
      </div>
    </>
  );
}

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{after?: string | string[]}> }) {
  const [{ after }, requestHeaders] = await Promise.all([searchParams, headers()]);
  const cursor = typeof after === "string" ? canonicalFeedCursor(after) : null;
  if (after !== undefined && !cursor) notFound();
  // Stream direct documents. On a client navigation let the existing layout
  // boundary retain the previous page until the chronological list is ready.
  const list = <PublicReviewsList cursor={cursor} />;
  return (
    <section className={`${reviewColumn} space-y-5 pb-4 pt-6 sm:space-y-6 md:pt-0`}>
      <h1 className={readingHeading}>
        Music reviews
      </h1>

      {requestHeaders.get("accept")?.includes("text/x-component") ? list : (
        <Suspense
          fallback={
            <div aria-busy="true" aria-label="Loading music reviews">
              <FeedReviewStackSkeleton />
            </div>
          }
        >
          {list}
        </Suspense>
      )}
    </section>
  );
}
