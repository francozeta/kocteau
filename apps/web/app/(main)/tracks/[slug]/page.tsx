import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { decodeEntityReviewCursor, getEntityReviewPageHref } from "@/lib/reviews/entity-pagination";
import { Music2 } from "@/components/ui/icons";
import { notFound, permanentRedirect } from "next/navigation";
import JsonLd from "@/components/shared/json-ld";
import TrackPageHeaderBridge from "@/components/music/track-page-header-bridge";
import TrackPageHero from "@/components/music/track-page-hero";
import TrackMoreToHear, { TrackMoreToHearSkeleton } from "@/components/music/track-more-to-hear";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { TrackReviewCard } from "@/components/reviews/review-route-cards-server";
import { markTrackPrimary, markTrackRecommendations } from "@/lib/runtime/catalog-measurement";
import { getCurrentUserId } from "@/lib/auth/server";
import { createPageMetadata, createTrackDescription } from "@/lib/metadata";
import {
  getEntityPageByRouteId,
  getEntityPageById,
  getTrackPublicBundle,
  getTrackDiscussion,
  getEntityReviewSummary,
  getTrackViewerState,
} from "@/lib/queries/entities";
import { isDeezerProviderId } from "@/lib/deezer";
import { getArtistPageById, type ArtistPage } from "@/lib/queries/artists";
import {
  getEntityLibraryStateOrEmpty,
  getViewerEntityLibraryState,
} from "@/lib/queries/entity-library";
import { getTrackRecommendations } from "@/lib/queries/track-recommendations";
import { buildEntityCanonicalPath, parseSeoRouteSegment, preserveCanonicalQuery } from "@/lib/seo-routes";
import { buildTrackPageJsonLd } from "@/lib/structured-data";

type TrackRouteParams = {
  slug: string;
};

function getRoutePath({ slug }: TrackRouteParams) {
  return `/tracks/${slug}`;
}

type TrackQuery = { editReview?: string; reviewsAfter?: string; musicMap?: string; musicMapRetry?: string };

async function TrackRecommendations({ bundle, artist, path, query }: {
  bundle: NonNullable<Awaited<ReturnType<typeof getTrackPublicBundle>>>;
  artist: ArtistPage | null;
  path: string;
  query: TrackQuery;
}) {
  const { entity } = bundle;
  const canExpand = entity.provider === "deezer" && isDeezerProviderId(entity.provider_id);
  const expanded = canExpand && query.musicMap === "full";
  const contextArtist = artist?.provider === "deezer" && isDeezerProviderId(artist.provider_id)
    ? { id: artist.provider_id, name: artist.name, fan_count: null }
    : null;
  let providerFailed = false;
  const groups = await getTrackRecommendations({
    currentEntityId: entity.id,
    currentProviderId: entity.provider_id,
    title: entity.title,
    artistName: entity.artist_name,
    contextArtist,
    includeRelatedCandidates: expanded,
    includeDeepCuts: expanded,
    resolveLocalLinks: expanded,
    signal: expanded ? AbortSignal.timeout(4_500) : undefined,
    onProviderError: expanded ? () => { providerFailed = true; } : undefined,
    visiblePerGroup: 3,
  });
  markTrackRecommendations(groups.reduce((count, group) => count + group.recommendations.length, 0), providerFailed);

  const href = preserveCanonicalQuery(path, { ...query, musicMap: "full" }) + "#music-map";
  return (
    <>
      <TrackMoreToHear groups={groups} />
      {providerFailed ? (
        <form action={path + "#music-map"} method="get">
          <input type="hidden" name="musicMap" value="full" />
          {/* A distinct query forces a request even when the fragment is already active. */}
          <input type="hidden" name="musicMapRetry" value={query.musicMapRetry === "1" ? "0" : "1"} />
          {query.reviewsAfter ? <input type="hidden" name="reviewsAfter" value={query.reviewsAfter} /> : null}
          {query.editReview ? <input type="hidden" name="editReview" value={query.editReview} /> : null}
          <Button type="submit" variant="ghost" className="min-h-10">Retry recommendations</Button>
        </form>
      ) : canExpand && !expanded ? (
        <Button asChild variant="ghost" className="min-h-10">
          <Link href={href} prefetch={false} rel="nofollow">Explore more tracks</Link>
        </Button>
      ) : expanded && groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">No more tracks found.</p>
      ) : null}
    </>
  );
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<TrackRouteParams>;
  searchParams: Promise<TrackQuery>;
}): Promise<Metadata> {
  const routeParams = await params;

  const identity = parseSeoRouteSegment(routeParams.slug);
  if (!identity) {
    notFound();
  }

  const entity = await getEntityPageByRouteId(identity.id);

  if (!entity || entity.type !== "track") {
    notFound();
  }

  const title = entity.artist_name ? `${entity.title} — ${entity.artist_name}` : entity.title;
  const canonicalPath = buildEntityCanonicalPath(entity);
  const query = await searchParams;
  if (query.reviewsAfter !== undefined && !decodeEntityReviewCursor(query.reviewsAfter)) notFound();
  const reviewSummary = query.reviewsAfter
    ? await getEntityReviewSummary(entity.id)
    : (await getTrackDiscussion(entity.id, null)).reviewSummary;

  return createPageMetadata({
    title,
    description: createTrackDescription(entity.title, entity.artist_name),
    path: canonicalPath,
    image: `/api/og/track/${entity.id}`,
    noIndex: reviewSummary.reviewCount === 0 || query.musicMap === "full",
  });
}

export default async function TrackPage({
  params,
  searchParams,
}: {
  params: Promise<TrackRouteParams>;
  searchParams: Promise<TrackQuery>;
}) {
  const [routeParams, query] = await Promise.all([params, searchParams]);

  if (query.reviewsAfter !== undefined && !decodeEntityReviewCursor(query.reviewsAfter)) notFound();

  const identity = parseSeoRouteSegment(routeParams.slug);
  if (!identity) {
    notFound();
  }

  const [entityPage, userId] = await Promise.all([
    getEntityPageByRouteId(identity.id),
    getCurrentUserId(),
  ]);

  if (!entityPage || entityPage.type !== "track") {
    notFound();
  }

  const canonicalPath = buildEntityCanonicalPath(entityPage);

  if (canonicalPath !== getRoutePath(routeParams)) {
    permanentRedirect(preserveCanonicalQuery(canonicalPath, query));
  }

  const publicBundlePromise = getTrackPublicBundle(entityPage, query.reviewsAfter ?? null);
  const [bundle, artist, album] = await Promise.all([
    publicBundlePromise,
    entityPage.artist_id ? getArtistPageById(entityPage.artist_id) : Promise.resolve(null),
    entityPage.parent_album_id
      ? getEntityPageById(entityPage.parent_album_id)
      : Promise.resolve(null),
  ]);

  if (!bundle) notFound();

  const emptyViewerState = {
    likedReviewIds: new Set<string>(),
    bookmarkedReviewIds: new Set<string>(),
    viewerReviewId: null as string | null,
    viewerReview: null,
  };
  const [viewerState, libraryStates] = await Promise.all([
    userId
      ? getTrackViewerState(userId, entityPage.id, bundle.reviews)
      : Promise.resolve(emptyViewerState),
    userId
      ? getViewerEntityLibraryState(userId, [entityPage.id])
      : Promise.resolve(new Map()),
  ]);
  const initialLibraryState = getEntityLibraryStateOrEmpty(
    libraryStates,
    entityPage.id,
  );

  const trackData = {
    entity: bundle.entity,
    reviews: bundle.reviews.map((review) => ({
      ...review,
      viewer_has_liked: viewerState.likedReviewIds.has(review.id),
      viewer_has_bookmarked: viewerState.bookmarkedReviewIds.has(review.id),
    })),
  };

  const { entity, reviews: trackReviews } = trackData;
  const viewerReview = viewerState.viewerReview;
  const shouldOpenViewerEditor = Boolean(
    viewerReview &&
      query.editReview &&
      query.editReview === viewerReview.id,
  );
  const averageRating = bundle.reviewSummary.averageRating;
  markTrackPrimary(Boolean(userId));

  return (
    <>
      <JsonLd
        data={buildTrackPageJsonLd({
          entity,
          reviewCount: bundle.reviewSummary.reviewCount,
          averageRating,
          reviews: trackReviews.slice(0, 12).map((review) => ({
            id: review.id,
            title: review.title,
            body: review.body,
            rating: review.rating,
            created_at: review.created_at,
            author: review.author
              ? {
                  username: review.author.username,
                  display_name: review.author.display_name,
                }
              : null,
          })),
        })}
        id="track-structured-data"
      />
      <section className="w-full max-w-6xl space-y-4 sm:space-y-5">
        <TrackPageHeaderBridge
          entityId={entity.id}
          provider={entity.provider}
          providerId={entity.provider_id}
          type={entity.type}
          isAuthenticated={Boolean(userId)}
          title={entity.title}
          artistName={entity.artist_name}
          deezerUrl={entity.deezer_url}
          sharePath={canonicalPath}
        />

        <TrackPageHero
          entity={entity}
          artist={
            artist
              ? {
                  provider_id: artist.provider_id,
                  image_url: artist.image_url,
                  href: buildEntityCanonicalPath({
                    id: artist.id,
                    provider: artist.provider,
                    provider_id: artist.provider_id,
                    type: "artist",
                    title: artist.name,
                  }),
                }
              : null
          }
          album={
            album?.type === "album"
              ? {
                  provider_id: album.provider_id,
                  title: album.title,
                  cover_url: album.cover_url,
                  deezer_url: album.deezer_url,
                  release_date: album.release_date,
                  record_type: album.record_type,
                  href: buildEntityCanonicalPath(album),
                }
              : null
          }
          isAuthenticated={Boolean(userId)}
          initialLibraryState={initialLibraryState}
          viewerReview={
            viewerReview
              ? {
                  id: viewerReview.id,
                  title: viewerReview.title ?? "",
                  body: viewerReview.body ?? "",
                  rating: viewerReview.rating,
                  is_pinned: Boolean(viewerReview.is_pinned),
                }
              : null
          }
          sharePath={canonicalPath}
          shouldOpenViewerEditor={shouldOpenViewerEditor}
        />

        <div id="music-map" className="scroll-mt-6 space-y-2">
          <Suspense key={query.musicMap} fallback={<TrackMoreToHearSkeleton />}>
            <TrackRecommendations bundle={bundle} artist={artist} path={canonicalPath} query={query} />
          </Suspense>
        </div>

        <div id="reviews" role="region" className="space-y-4 scroll-mt-6" aria-labelledby="track-reviews-title">
          <h2 id="track-reviews-title" className="sr-only">Track reviews</h2>
          {trackReviews.length > 0 ? (
            <div className="space-y-4">
              {trackReviews.map((review) => {
                const author = review.author;

                return (
                  <TrackReviewCard
                    key={review.id}
                    review={review}
                    entity={entity}
                    author={author}
                    isAuthenticated={Boolean(userId)}
                    canManage={Boolean(userId && author?.id === userId)}
                  />
                );
              })}
            </div>
          ) : (
            <Empty className="rounded-[1.45rem] border-border/28 bg-card/20 px-6 py-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] md:border-border/20 md:bg-card/18">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Music2 className="size-4" />
                </EmptyMedia>
                <EmptyTitle>{bundle.reviewSummary.reviewCount > 0 ? "No more notes" : "No notes yet"}</EmptyTitle>
                <EmptyDescription>
                  {bundle.reviewSummary.reviewCount > 0
                    ? "Return to the latest reviews for this track."
                    : "This track is still waiting for the first review."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {query.reviewsAfter || bundle.nextReviewCursor ? (
            <nav aria-label="Review pages" className="flex flex-wrap items-center justify-between gap-2">
              {query.reviewsAfter ? (
                <Button asChild variant="ghost" className="min-h-10">
                  <Link href={getEntityReviewPageHref(canonicalPath)} prefetch={false}>
                    Latest reviews
                  </Link>
                </Button>
              ) : null}
              {bundle.nextReviewCursor ? (
                <Button asChild variant="ghost" className="ml-auto min-h-10">
                  <Link href={getEntityReviewPageHref(canonicalPath, bundle.nextReviewCursor)} prefetch={false}>
                    Older reviews
                  </Link>
                </Button>
              ) : null}
            </nav>
          ) : null}
        </div>
      </section>
    </>
  );
}
