import { redirect } from "next/navigation";

import { OnboardingWelcomeFromUrl } from "@/components/auth/onboarding-welcome-dialog";
import AuthenticatedFeedSurface from "@/components/feed/authenticated-feed-surface";
import { getCurrentFeedIdentity, getCurrentViewerProfile } from "@/lib/auth/server";
import { getAuthenticatedFeedView } from "@/lib/feed-view";
import { createPageMetadata } from "@/lib/metadata";
import { measureServerTask } from "@/lib/perf";
import { canRecoverFeedRead, getFeedPageBundle } from "@/lib/queries/feed";

export const dynamic = "force-dynamic";

export const metadata = createPageMetadata({
  title: "Feed",
  description: "Your Kocteau music review feed.",
  path: "/",
  noIndex: true,
});

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; welcome?: string }>;
}) {
  const [params, identity] = await Promise.all([
    searchParams,
    measureServerTask("getFeedViewer", getCurrentFeedIdentity, { route: "/" }),
  ]);

  if (identity.unavailable) throw new Error("Session verification unavailable");
  const { userId } = identity;
  if (!userId) {
    redirect("/home");
  }

  const activeView = getAuthenticatedFeedView(params.view);
  const { feedPage, canRecover, viewerProfile } = await measureServerTask(
    "getAuthenticatedFeedData",
    async () => {
      const feedPagePromise = getFeedPageBundle(userId, activeView, {
        includeActiveUsers: false,
      }).then(
        (feedPage) => ({ feedPage, canRecover: false }),
        (error: unknown) => ({
          feedPage: null,
          canRecover: activeView === "for-you" && canRecoverFeedRead(error),
        }),
      );
      const viewerProfilePromise = getCurrentViewerProfile();
      const [feed, viewerProfile] = await Promise.all([
        feedPagePromise,
        viewerProfilePromise,
      ]);
      return { ...feed, viewerProfile };
    },
    { route: "/", view: activeView },
  );
  const feedData = feedPage && {
    view: feedPage.view,
    nextCursor: feedPage.nextCursor,
    activeUsers: [],
    feed: feedPage.feed.map((review) => ({
      ...review,
      viewer_has_liked: feedPage.likedReviewIds.has(review.id),
      viewer_has_bookmarked: feedPage.bookmarkedReviewIds.has(review.id),
    })),
    requiresAuth: false,
  };
  return (
    <>
      {params.welcome === "kocteau" ? <OnboardingWelcomeFromUrl /> : null}
      <AuthenticatedFeedSurface
        initialView={activeView}
        initialPage={feedData}
        initialRecovery={canRecover}
        viewer={viewerProfile}
      />
    </>
  );
}
