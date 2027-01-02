import type { ReactNode } from "react";

import BrandLogo from "@/components/brand/brand-logo";
import {
  KocteauBookmarkIcon,
  KocteauCommentIcon,
  KocteauLikeIcon,
  KocteauMoreIcon,
  KocteauProfileIcon,
  ReviewGlyphIcon,
} from "@/components/icons/kocteau-icons";
import ReviewCard from "@/components/reviews/review-card";
import {
  reviewActionClass,
  reviewColumn,
  reviewListDisplay,
  reviewStack,
} from "@/components/reviews/review-layout";
import { mobileDockCircleClassName } from "@/components/shell/mobile-dock-styles";
import { primaryNavigation } from "@/components/shell/primary-navigation";
import { sidebarPrimaryNavButtonClassName } from "@/components/shell/sidebar-nav-styles";
import type { FeedBundleReview } from "@/queries/feed";

// A noninteractive illustration of the current authenticated reading shell.
// Navigation and review display are shared with the app; no auth hooks or
// additional reads are mounted by the public landing.
const navigation = primaryNavigation("/", true);

function PreviewSidebar() {
  return (
    <aside
      data-home-preview-sidebar
      className="hidden min-h-0 flex-col bg-[var(--kocteau-preview-canvas)] px-2 py-2.5 md:flex"
    >
      <div className="flex min-h-10 items-center justify-between gap-2 px-1.5">
        <BrandLogo iconClassName="size-5" />
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-sidebar-border/58 bg-sidebar-accent/78 text-sidebar-foreground">
          <ReviewGlyphIcon className="size-4" />
        </span>
      </div>

      <div className="mt-2 space-y-0.5 px-1">
        {navigation.sidebar.map((item) => {
          const Icon = item.icon;
          return (
            <span
              key={item.title}
              data-active={item.isActive}
              className={`flex w-full items-center gap-2 px-2 ${sidebarPrimaryNavButtonClassName}`}
            >
              <Icon className="size-4 shrink-0" weight="regular" />
              <span className="truncate">{item.title}</span>
            </span>
          );
        })}
      </div>
    </aside>
  );
}

function PreviewMobileDock() {
  const SearchIcon = navigation.search.icon;
  return (
    <div
      data-home-preview-dock
      className="pointer-events-none absolute bottom-3 left-1/2 z-10 flex h-[53px] w-[calc(100%-2rem)] max-w-[302px] -translate-x-1/2 gap-[9px] md:hidden"
    >
      <div className="flex min-w-0 flex-1 items-center gap-0.5 rounded-full bg-[var(--kocteau-dock-surface)] p-1 shadow-[var(--kocteau-dock-shadow)]">
        {navigation.tabs.map((item) => {
          const Icon = item.icon;
          return (
            <span
              key={item.title}
              aria-current={item.isActive ? "page" : undefined}
              className="flex h-[45px] min-w-0 flex-1 items-center justify-center rounded-full text-foreground/70 aria-[current=page]:bg-[var(--kocteau-dock-current)] aria-[current=page]:text-foreground"
            >
              <Icon className="size-[1.2rem]" weight="regular" />
            </span>
          );
        })}
        <span className="flex h-[45px] min-w-0 flex-1 items-center justify-center rounded-full text-foreground/70">
          <KocteauProfileIcon className="size-5" />
        </span>
      </div>
      <span className={mobileDockCircleClassName}>
        <SearchIcon className="size-[1.2rem]" weight="regular" />
      </span>
    </div>
  );
}

function PreviewFeedHeader() {
  return (
    <header
      data-home-preview-feed-header
      className="relative flex h-11 shrink-0 items-center justify-center md:h-16"
    >
      <span className="absolute left-3 flex size-11 items-center justify-center text-muted-foreground md:hidden">
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="size-[1.15rem]">
          <path d="M1 2.75h14M1 7.75h9M1 12.75h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </span>
      <span className="flex h-11 items-center rounded-full px-3 text-[1.05rem] font-medium tracking-tight text-foreground">
        For You
      </span>
    </header>
  );
}

function PreviewReviewActions({ review }: { review: FeedBundleReview }) {
  return (
    <div className="inline-flex items-center gap-1" aria-hidden="true">
      <span className={reviewActionClass}>
        <KocteauLikeIcon className="size-4" weight="regular" />
        <span className="min-w-[3ch] text-start">{review.likes_count > 0 ? review.likes_count : null}</span>
      </span>
      <span className={reviewActionClass}>
        <KocteauCommentIcon className="size-4" />
        <span className="min-w-[3ch] text-start">{review.comments_count > 0 ? review.comments_count : null}</span>
      </span>
      <span className={reviewActionClass}>
        <KocteauBookmarkIcon className="size-4" weight="regular" />
      </span>
    </div>
  );
}

export function GuestPreviewReview({ reviews }: { reviews: FeedBundleReview[] }) {
  const visibleReviews = reviews.filter((item) => item.entities?.id && item.author?.username);
  if (visibleReviews.length === 0) {
    return (
      <div className={reviewColumn}>
        <p className="py-12 text-center text-sm text-muted-foreground">Public music reviews</p>
      </div>
    );
  }

  return (
    <div data-home-preview-review-stack className={`${reviewColumn} ${reviewStack}`}>
      {visibleReviews.map((review, index) => (
        <div key={review.id} className="kocteau-review-card-list-item">
          <ReviewCard
            review={review}
            entity={review.entities}
            author={review.author}
            rootProps={{ id: index === 0 ? "home-preview-review" : `home-preview-review-${index + 1}` }}
            display={reviewListDisplay(false)}
            slots={{
              headerActions: (
                <span className="flex size-9 items-center justify-center text-muted-foreground/60" aria-hidden="true">
                  <KocteauMoreIcon className="size-[1.05rem]" />
                </span>
              ),
              footer: <PreviewReviewActions review={review} />,
            }}
          />
        </div>
      ))}
    </div>
  );
}

export default function GuestProductPreview({
  recentReview,
}: {
  recentReview: ReactNode;
}) {
  return (
    <section
      aria-label="Kocteau product preview with public music content"
      className="kocteau-product-preview w-full max-w-none"
    >
      <div className="relative h-[28rem] overflow-hidden rounded-[0.95rem] bg-[var(--kocteau-preview-canvas)] shadow-[0_22px_70px_rgba(0,0,0,0.2)] ring-1 ring-foreground/[0.075] sm:h-[32rem] lg:h-[36rem]">
        <div
          inert
          data-home-preview-shell
          className="grid h-full min-w-0 grid-cols-[minmax(0,1fr)] md:grid-cols-[11.75rem_minmax(0,1fr)]"
        >
          <PreviewSidebar />
          <div className="kocteau-app-frame relative flex min-h-0 min-w-0 flex-col overflow-hidden bg-[var(--kocteau-preview-shell)] md:m-2.5 md:ml-0 md:rounded-[0.8rem] md:border md:border-[var(--kocteau-line)] md:shadow-[inset_0_1px_0_var(--kocteau-topline)]">
            <PreviewFeedHeader />
            <div className="min-h-0 min-w-0 flex-1 overflow-hidden px-3.5 pb-8 sm:px-6 md:px-7">
              {recentReview}
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,var(--kocteau-preview-shell),transparent)] md:hidden" />
            <PreviewMobileDock />
          </div>
        </div>
      </div>
    </section>
  );
}
