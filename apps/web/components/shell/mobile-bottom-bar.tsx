"use client";

import type { CSSProperties } from "react";
import dynamic from "next/dynamic";
import ReadingLinkStatus from "@/components/shell/reading-link-status";
import Link from "@/components/shared/prefetch-link";
import { usePathname } from "next/navigation";
import { KocteauProfileIcon } from "@/components/icons/kocteau-icons";
import { isWithin, primaryNavigation } from "./primary-navigation";
import { useRouteHeader } from "@/components/shell/route-header-context";
import UserAvatar from "@/components/profile/user-avatar";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

const ReviewCommentDock = dynamic(
  () => import("@/components/reviews/review-comment-dock"),
  {
    ssr: false,
    loading: () => <div className="h-11 w-full rounded-full bg-white/[0.08]" />,
  },
);

type MobileBottomBarProps = {
  isAuthenticated: boolean;
  profile: {
    id: string;
    username: string;
    display_name: string | null;
    avatar_url: string | null;
    bio: string | null;
    spotify_url: string | null;
    apple_music_url: string | null;
    deezer_url: string | null;
  } | null;
};

// Subtle progressive backdrop blur instead of an opaque black bottom fade.
// Keep this decorative and behind the three mobile dock variants.
const BOTTOM_BLUR_STRENGTHS = [1, 3, 6] as const;

function BottomBlur({ mode = "standard" }: { mode?: "standard" | "search" | "review" }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-40 overflow-hidden md:hidden",
        mode === "review"
          ? "h-[calc(13rem+env(safe-area-inset-bottom))]"
          : mode === "search"
            ? "h-[calc(9rem+env(safe-area-inset-bottom))]"
            : "h-[calc(7rem+env(safe-area-inset-bottom))]",
      )}
    >
      {BOTTOM_BLUR_STRENGTHS.map((blur, index) => (
        <div
          key={blur}
          className="kocteau-mobile-bottom-blur-layer absolute inset-0"
          style={
            {
              "--bottom-blur": `${blur}px`,
              "--bottom-blur-start": `${index * 30}%`,
              "--bottom-blur-end": `${index * 30 + 40}%`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

const tabStyle = cn(
  "relative flex h-[45px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full text-foreground/70",
  "transition-colors duration-150 motion-reduce:transition-none hover:bg-[var(--kocteau-dock-tab-hover)] hover:text-foreground active:bg-foreground/15",
  "aria-[current=page]:bg-[var(--kocteau-dock-current)] aria-[current=page]:text-foreground",
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current",
);

export default function MobileBottomBar({ profile, isAuthenticated }: MobileBottomBarProps) {
  const pathname = usePathname();
  const { detailHeader } = useRouteHeader();
  const isMobile = useIsMobile();

  // The public landing intentionally has no app dock.
  if (!isMobile || pathname === "/home") return null;

  const pathSegments = pathname.split("/").filter(Boolean);
  const isReviewDetail =
    detailHeader?.kind === "review" &&
    Boolean(detailHeader.reviewId) &&
    ((pathSegments[0] === "review" && pathSegments.length === 2) ||
      (pathSegments[0] === "reviews" && pathSegments.length === 3));

  const { home, search, tabs } = primaryNavigation(pathname, isAuthenticated);
  const isSearchRoute = isWithin(pathname, search.url);
  const action = isSearchRoute ? home : search;
  const profileUrl = profile ? `/u/${profile.username}` : "/settings/profile";
  const isProfileActive = isWithin(pathname, profileUrl);

  return (
    <>
      <BottomBlur mode={isReviewDetail ? "review" : isSearchRoute ? "search" : "standard"} />
      {/* Filters float above the dock; the dock itself is one stable surface. */}
      {isSearchRoute ? (
        <div
          id="mobile-search-filters"
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] left-1/2 z-50 w-[calc(100%-2rem)] max-w-[28rem] -translate-x-1/2 md:hidden"
        />
      ) : null}
      {isReviewDetail && detailHeader?.reviewId ? (
        <nav
          aria-label="Comment controls"
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] left-1/2 z-50 w-[calc(100%-2rem)] -translate-x-1/2 md:hidden"
        >
          <ReviewCommentDock
            reviewId={detailHeader.reviewId}
            initialCount={detailHeader.commentsCount ?? 0}
            profile={profile}
            returnPath={pathname}
          />
        </nav>
      ) : null}
      <nav
        aria-label={isSearchRoute ? "Search and return navigation" : "Primary navigation"}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] left-1/2 z-50 flex h-[53px] w-[calc(100%-2rem)] max-w-[302px] -translate-x-1/2 gap-[9px] md:hidden"
      >
        <div className="relative min-w-0 flex-1 rounded-full bg-[var(--kocteau-dock-surface)] p-1 shadow-[var(--kocteau-dock-shadow)]">
          {/* Keep the portal mounted so it is available on the first Search render. */}
          <div id="mobile-search-dock" hidden={!isSearchRoute} className="absolute inset-1 rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring" />
          {!isSearchRoute && (
            <div className="flex h-full items-center gap-0.5">
              {tabs.map(({ title, url, icon: Icon, isActive }) => (
                <Link
                  key={url}
                  href={url}
                  aria-label={title}
                  aria-current={isActive ? "page" : undefined}
                  className={tabStyle}
                >
                  <Icon className="size-[1.2rem] shrink-0" weight="regular" />
                  {!isAuthenticated && <span className="text-[12px] font-medium">{title}</span>}
                  <ReadingLinkStatus destination={title} />
                </Link>
              ))}
              {isAuthenticated && (
                <Link
                  href={profileUrl}
                  aria-label={profile ? "Profile" : "Profile settings"}
                  aria-current={isProfileActive ? "page" : undefined}
                  className={tabStyle}
                >
                  <ReadingLinkStatus destination="Profile" />
                  {profile ? (
                    <UserAvatar
                      avatarUrl={profile.avatar_url}
                      displayName={profile.display_name}
                      username={profile.username}
                      className="size-7"
                      sizes="28px"
                    />
                  ) : (
                    <KocteauProfileIcon className="size-5" />
                  )}
                </Link>
              )}
            </div>
          )}
        </div>
        <Link
          href={action.url}
          aria-current={!isSearchRoute && search.isActive ? "location" : undefined}
          aria-label={isSearchRoute ? `Back to ${home.title}` : "Search music"}
          className="relative flex size-[53px] shrink-0 items-center justify-center rounded-full bg-[var(--kocteau-dock-review-surface)] text-foreground shadow-[var(--kocteau-dock-shadow)] transition-colors motion-reduce:transition-none hover:bg-[var(--kocteau-dock-review-hover)] aria-[current=location]:bg-[var(--kocteau-dock-current)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
        >
          <action.icon className="size-[1.2rem]" weight="regular" />
          <ReadingLinkStatus destination={action.title} />
        </Link>
      </nav>
    </>
  );
}
