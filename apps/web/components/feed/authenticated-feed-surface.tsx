"use client";

import { reviewColumn } from "@/components/reviews/review-layout";
import { useCallback, useEffect, useRef, useState } from "react";
import FeedReviewList from "@/components/feed/feed-review-list";
import FeedViewTabs from "@/components/feed/feed-view-tabs";
import {
  getAuthenticatedFeedView,
  getFeedViewHref,
  type FeedView,
} from "@/lib/feed-view";
import type { CurrentViewerProfile } from "@/lib/auth/server";
import { createPortal } from "react-dom";
import { useRouteHeader } from "@/components/shell/route-header-context";
import { useIsPresent } from "motion/react";
import type { FeedBundleQueryData } from "@/queries/feed";

type AuthenticatedFeedSurfaceProps = {
  initialView: Exclude<FeedView, "latest">;
  initialPage: FeedBundleQueryData | null;
  initialRecovery: boolean;
  viewer: CurrentViewerProfile | null;
};

function readViewFromLocation() {
  const params = new URLSearchParams(window.location.search);
  return getAuthenticatedFeedView(params.get("view"));
}

export default function AuthenticatedFeedSurface({
  initialView,
  initialPage,
  initialRecovery,
  viewer,
}: AuthenticatedFeedSurfaceProps) {
  const { feedSlot } = useRouteHeader();
  const present = useIsPresent();
  const [activeView, setActiveView] = useState(initialView);
  const recoveryClaim = useRef(initialRecovery);
  const [recoveryAvailable, setRecoveryAvailable] = useState(initialRecovery);
  const claimInitialRecovery = useCallback(() => {
    if (!recoveryClaim.current) return false;
    recoveryClaim.current = false;
    setRecoveryAvailable(false);
    return true;
  }, []);

  useEffect(() => {
    const handlePopState = () => setActiveView(readViewFromLocation());

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleViewChange = useCallback(
    (view: FeedView) => {
      const nextView = getAuthenticatedFeedView(view);

      if (nextView === activeView) {
        return;
      }

      window.history.pushState(null, "", getFeedViewHref(nextView));
      setActiveView(nextView);

      const main = document.querySelector<HTMLElement>("[data-kocteau-scroll-main]");
      const scroller = main && getComputedStyle(main).overflowY === "auto" ? main : window;
      scroller.scrollTo({ top: 0, behavior: "instant" });
    },
    [activeView],
  );

  return (
    <section data-feed-view={activeView} className={reviewColumn}>
      {present && feedSlot ? createPortal(
        <FeedViewTabs activeView={activeView} onViewChange={handleViewChange} />,
        feedSlot,
      ) : null}
      <div className="w-full space-y-4">
        <FeedReviewList
          view={activeView}
          initialPage={activeView === initialView ? initialPage : undefined}
          initialRecovery={activeView === initialView && recoveryAvailable}
          claimInitialRecovery={claimInitialRecovery}
          isAuthenticated
          viewer={viewer}
        />
      </div>
    </section>
  );
}
