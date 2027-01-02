import { Suspense } from "react";
import type { Viewport } from "next";
import { notFound } from "next/navigation";
import { circular, redaction } from "@/app/landing-fonts";
import GuestHeader from "@/components/landing/guest-header";
import GuestHome, {
  GuestRecentReviews,
  ProductFeatureGrid,
} from "@/components/landing/guest-home";
import GuestProductPreview, { GuestPreviewReview, GuestPreviewStarterPicks, GuestPreviewWriters } from "@/components/landing/guest-product-preview";
import { FeedReviewStackSkeleton } from "@/components/feed/feed-loading-skeletons";
import type { StarterTrack } from "@/lib/starter";
import type { FeedBundleReview } from "@/queries/feed";
import JsonLd from "@/components/shared/json-ld";
import { createPageMetadata, HOME_PAGE_DESCRIPTION, HOME_PAGE_TITLE } from "@/lib/metadata";
import { documentThemeColors } from "@/lib/document-viewport";
import { measureServerTask } from "@/lib/perf";
import { getFeedPage } from "@/lib/queries/feed";
import { getPublicStarterTracks } from "@/lib/queries/starter";
import {
  buildFeedPageJsonLd,
  buildHomePageJsonLd,
} from "@/lib/structured-data";

export const revalidate = 300;

// The first /home request fills ISR without coupling builds to the public origin.
export function generateStaticParams() {
  return [];
}

export const viewport: Viewport = {
  themeColor: documentThemeColors.landing,
};

export const metadata = createPageMetadata({
  title: HOME_PAGE_TITLE,
  absoluteTitle: true,
  description: HOME_PAGE_DESCRIPTION,
  // /home remains an accessible public alias; / is its preferred canonical.
  path: "/",
});

async function HomePreviewStarterPicks({
  tracks,
}: {
  tracks: Promise<StarterTrack[]>;
}) {
  return <GuestPreviewStarterPicks starterTracks={await tracks} />;
}

async function HomeProductFeatures({
  tracks,
}: {
  tracks: Promise<StarterTrack[]>;
}) {
  return <ProductFeatureGrid starterTracks={await tracks} />;
}

async function HomePreviewReview({ data }: { data: Promise<FeedBundleReview[]> }) {
  return <GuestPreviewReview reviews={await data} />;
}

async function HomePreviewWriters({ data }: { data: Promise<FeedBundleReview[]> }) {
  return <GuestPreviewWriters reviews={await data} />;
}

async function HomeRecentReviews({
  data,
}: {
  data: Promise<FeedBundleReview[]>;
}) {
  const reviews = await data;
  const feedStructuredData = buildFeedPageJsonLd(
    reviews.flatMap((review) => {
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
    }),
  );
  return (
    <>
      <JsonLd data={feedStructuredData} id="home-structured-data" />
      <GuestRecentReviews reviews={reviews} />
    </>
  );
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  if ((await params).path?.length) notFound();

  const recentReviews = measureServerTask(
    "getPublicHomeReviews",
    () =>
      getFeedPage({
        view: "latest",
        limit: 3,
        includeActiveUsers: false,
        publicOnly: true,
        revalidateSeconds: 5 * 60,
      }),
    { route: "/home" },
  ).then((bundle) => bundle.feed);
  const starterTracks = measureServerTask(
    "getPublicHomeStarters",
    () => getPublicStarterTracks({ limit: 6, contextKey: "home" }),
    { route: "/home" },
  );
  return (
    <div
      data-kocteau-document-canvas="landing"
      className={`${circular.variable} ${redaction.variable} kocteau-guest-typography kocteau-guest-grain min-h-svh overflow-x-clip bg-[var(--kocteau-landing-canvas)] text-foreground`}
    >
      {/* Mobile Safari may restore a previous scrolled position on reload,
          hiding the hero while its initial animation plays offscreen.
          Reset only genuine reloads; preserve history/back scroll normally. */}
      <script
        id="kocteau-home-reload-scroll"
        dangerouslySetInnerHTML={{
          __html: `(function () {
            try {
              if (document.readyState !== "loading" || location.hash) return;
              var nav = performance.getEntriesByType("navigation")[0];
              if (!nav || nav.type !== "reload") return;
              var previous = history.scrollRestoration;
              history.scrollRestoration = "manual";
              window.scrollTo(0, 0);
              window.addEventListener("pageshow", function () {
                window.scrollTo(0, 0);
                requestAnimationFrame(function () {
                  window.scrollTo(0, 0);
                  history.scrollRestoration = previous;
                });
              }, { once: true });
            } catch (_) {}
          })();`,
        }}
      />
      <GuestHeader />
      <main className="pt-15 sm:pt-16">
        <JsonLd data={buildHomePageJsonLd()} id="home-page-structured-data" />
        <GuestHome
          recentReviews={
            <Suspense
              fallback={
                <div className="mx-auto w-full max-w-[80rem] px-4 sm:px-6 lg:px-10">
                  <FeedReviewStackSkeleton />
                </div>
              }
            >
              <HomeRecentReviews data={recentReviews} />
            </Suspense>
          }
          productPreview={
            <GuestProductPreview
              starterTracks={[]}
              recentReview={
                <Suspense fallback={<GuestPreviewReview reviews={[]} />}>
                  <HomePreviewReview data={recentReviews} />
                </Suspense>
              }
              recentWriters={
                <Suspense fallback={<GuestPreviewWriters reviews={[]} />}>
                  <HomePreviewWriters data={recentReviews} />
                </Suspense>
              }
              starterPicks={
                <Suspense
                  fallback={<div aria-hidden="true" className="mt-auto min-h-[8rem]" />}
                >
                  <HomePreviewStarterPicks tracks={starterTracks} />
                </Suspense>
              }
            />
          }
          productFeatures={
            <Suspense fallback={<ProductFeatureGrid starterTracks={[]} />}>
              <HomeProductFeatures tracks={starterTracks} />
            </Suspense>
          }
        />
      </main>
    </div>
  );
}
