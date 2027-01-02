import type { ElementType, ReactNode } from "react";

import BrandLogo from "@/components/brand/brand-logo";
import EntityCoverImage from "@/components/music/entity-cover-image";
import {
  KocteauHomeIcon,
  KocteauLibraryIcon,
  KocteauSearchIcon,
  KocteauReviewsIcon,
  ReviewGlyphIcon,
} from "@/components/icons/kocteau-icons";
import ReviewCard from "@/components/reviews/review-card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Bookmark,
  Heart,
  MessageCircle,
  MoreHorizontal,
} from "@/components/ui/icons";
import type { StarterTrack } from "@/lib/starter";
import type { FeedBundleReview } from "@/queries/feed";

type GuestProductPreviewProps = {
  starterTracks: StarterTrack[];
  starterPicks?: ReactNode;
  recentReview?: ReactNode;
  recentWriters?: ReactNode;
};

const browseItems = [
  { label: "Feed", icon: KocteauHomeIcon, active: true },
  { label: "Search", icon: KocteauSearchIcon },
  { label: "Reviews", icon: KocteauReviewsIcon },
] as const;

const libraryItems = [
  { label: "Library", icon: KocteauLibraryIcon },
] as const;

type PreviewNavigationItem = {
  label: string;
  icon: ElementType;
  active?: boolean;
};

function PreviewNavigationGroup({
  label,
  items,
}: {
  label: string;
  items: readonly PreviewNavigationItem[];
}) {
  return (
    <div className="space-y-1.5">
      <p className="px-2 text-[10px] font-medium text-sidebar-foreground/52">
        {label}
      </p>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className={`flex h-8 items-center gap-2.5 rounded-xl px-2 text-[11px] font-medium ${
                item.active
                  ? "bg-sidebar-accent/82 text-sidebar-foreground"
                  : "text-sidebar-foreground/58"
              }`}
            >
              <Icon
                className={`size-3.5 shrink-0 ${
                  item.active
                    ? "text-sidebar-foreground"
                    : "text-sidebar-foreground/52"
                }`}
                weight="regular"
              />
              <span className="truncate">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PreviewSidebar() {
  return (
    <aside className="flex min-h-0 select-none flex-col bg-[var(--kocteau-preview-canvas)] px-2 py-2.5">
      <div className="flex min-h-9 items-center justify-between gap-2 px-1">
        <BrandLogo iconClassName="size-[1.15rem]" />
        <div className="flex items-center gap-1">
          <span className="flex size-7 items-center justify-center rounded-full text-sidebar-foreground/64">
            <KocteauSearchIcon className="size-3.5" />
          </span>
          <span className="flex size-7 items-center justify-center rounded-full bg-sidebar-accent/82 text-sidebar-foreground">
            <ReviewGlyphIcon className="size-3.5" />
          </span>
        </div>
      </div>

      <div className="mt-3 space-y-3.5">
        <PreviewNavigationGroup label="Browse" items={browseItems} />
        <PreviewNavigationGroup label="Library" items={libraryItems} />
      </div>

      <p className="mt-auto hidden px-2 py-2 text-[9px] text-sidebar-foreground/52 lg:block">Product preview</p>
    </aside>
  );
}

function PreviewFeedTabs() {
  return (
    <div className="grid w-[16rem] select-none grid-cols-3 gap-1 rounded-full p-0.5">
      {["For You", "Following", "Trending"].map((label, index) => (
        <span
          key={label}
          className={`inline-flex h-8 items-center justify-center rounded-full px-2 text-[11px] font-medium ${
            index === 0
              ? "bg-foreground/[0.07] text-foreground"
              : "text-muted-foreground/78"
          }`}
        >
          {label}
        </span>
      ))}
    </div>
  );
}

export function GuestPreviewReview({ reviews }: { reviews: FeedBundleReview[] }) {
  const review = reviews.find((item) => item.entities?.id && item.author?.username);
  if (!review) {
    return (
      <div className="rounded-[0.8rem] border border-white/[0.07] px-6 py-8">
        <p className="font-circular text-xs text-muted-foreground/72">Public music reviews</p>
        <p className="mt-3 font-editorial text-2xl text-foreground">Read listening notes from real listeners.</p>
      </div>
    );
  }
  return (
    <ReviewCard
      review={review}
      entity={review.entities}
      author={review.author}
      rootProps={{ id: "home-preview-review" }}
      display={{
        entityMode: "cover",
        bodyClampLines: 4,
      }}
      slots={{
        headerActions: (
          <span className="flex size-7 select-none items-center justify-center text-muted-foreground/60">
            <MoreHorizontal className="size-3.5" />
          </span>
        ),
        footer: (
          <div className="inline-flex select-none items-center gap-0.5 rounded-full bg-foreground/[0.055] p-1">
            {[Heart, MessageCircle, Bookmark].map((Icon, index) => (
              <span
                key={index}
                className="flex size-7 items-center justify-center text-muted-foreground/72"
              >
                <Icon className="size-3.5" />
              </span>
            ))}
          </div>
        ),
      }}
    />
  );
}

export function GuestPreviewStarterPicks({ starterTracks }: { starterTracks: StarterTrack[] }) {
  const visibleStarterTracks = starterTracks.slice(0, 3);
  if (visibleStarterTracks.length === 0) return null;

  return (
      <section className="mt-auto space-y-2.5 pt-5">
        <p className="px-1 text-[10px] font-medium leading-none text-muted-foreground/70">
          Selections
        </p>
        <div className="flex gap-2 overflow-hidden px-1">
          {visibleStarterTracks.map((track) => (
            <div key={track.id} className="w-[4.5rem] shrink-0">
              <EntityCoverImage
                src={track.cover_url}
                alt={`${track.title} by ${track.artist_name}`}
                sizes="72px"
                variant="thumbnail"
                className="aspect-square w-full rounded-[0.58rem] bg-muted shadow-[0_0_0_1px_rgba(255,255,255,0.06)]"
              />
              <p className="mt-1.5 truncate text-[9px] font-medium text-foreground/86">
                {track.title}
              </p>
              <p className="mt-0.5 truncate text-[8px] text-muted-foreground/58">
                {track.artist_name}
              </p>
            </div>
          ))}
        </div>
      </section>
  );
}

export function GuestPreviewWriters({ reviews }: { reviews: FeedBundleReview[] }) {
  const seen = new Set<string>();
  const writers = reviews.flatMap((review) => {
    const writer = review.author;
    if (!review.entities?.id || !writer?.username || seen.has(writer.username)) return [];
    seen.add(writer.username);
    return [writer];
  }).slice(0, 3);
  if (writers.length === 0) return <div aria-hidden="true" className="min-h-[12.5rem]" />;
  return (
    <section aria-label="Writers to notice" className="min-h-[12.5rem] space-y-2.5">
      <p className="px-1 text-[10px] font-medium leading-none text-muted-foreground/70">
        Writers to notice
      </p>
      <div>
        {writers.map((writer) => (
          <div
            key={writer.username}
            data-preview-writer={writer.username}
            className="flex items-start gap-2 rounded-[0.62rem] px-1 py-2.5"
          >
            <Avatar className="size-7 ring-1 ring-white/[0.05]">
              <AvatarImage
                src={writer.avatar_url ?? undefined}
                alt={`@${writer.username}`}
              />
              <AvatarFallback className="text-[8px]">
                {(writer.display_name || writer.username).slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="truncate text-[10px] font-medium text-foreground">
                {writer.display_name || writer.username}
              </p>
              <p className="truncate text-[9px] text-muted-foreground/70">
                Reviewing lately
              </p>
            </div>
            <span className="select-none pt-1 text-[8.5px] font-medium text-foreground/82">
              Follow
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function PreviewEditorialRail({
  starterTracks,
  starterPicks,
  recentWriters,
}: GuestProductPreviewProps) {

  return (
    <aside className="flex min-h-0 flex-col px-3 pb-4 pt-3">
      {recentWriters ?? <GuestPreviewWriters reviews={[]} />}
      {starterPicks ?? <GuestPreviewStarterPicks starterTracks={starterTracks} />}

      <footer className="mt-5 select-none px-1 text-[8.5px] leading-4 text-muted-foreground/48">
        <p>Terms&nbsp;&nbsp; Privacy&nbsp;&nbsp; Cookies</p>
        <p>Changelog&nbsp;&nbsp; GitHub&nbsp;&nbsp; Discord</p>
        <p>© 2026 Kocteau</p>
      </footer>
    </aside>
  );
}

export default function GuestProductPreview({
  starterTracks,
  starterPicks,
  recentReview,
  recentWriters,
}: GuestProductPreviewProps) {
  return (
    <section
      aria-label="Kocteau product preview with public music content"
      className="kocteau-product-preview w-[calc(100%+5.5rem)] max-w-none sm:w-[calc(100%+4rem)] lg:w-[calc(100%+2rem)] xl:w-[calc(100%+3rem)]"
    >
      <div className="relative h-[28rem] overflow-hidden rounded-[0.95rem] bg-[var(--kocteau-preview-canvas)] shadow-[0_22px_70px_rgba(0,0,0,0.2)] ring-1 ring-foreground/[0.075] sm:h-[32rem] lg:h-[36rem]">
        <div className="grid h-full min-w-[52rem] grid-cols-[10.5rem_minmax(0,1fr)] lg:min-w-0 lg:grid-cols-[11.75rem_minmax(0,1fr)]">
          <PreviewSidebar />

          <div className="kocteau-app-frame m-1.5 ml-0 flex min-h-0 flex-col overflow-hidden rounded-[0.8rem] border border-[var(--kocteau-line)] bg-[var(--kocteau-preview-shell)] shadow-[inset_0_1px_0_var(--kocteau-topline)] sm:m-2.5 sm:ml-0">
            <header className="relative flex h-14 shrink-0 select-none items-center justify-center shadow-[inset_0_-1px_0_rgba(255,255,255,0.045)] sm:h-16">
              <p className="text-[12px] font-medium text-foreground sm:text-sm">
                Feed
              </p>
            </header>

            <div className="grid min-h-0 flex-1 grid-cols-[minmax(28rem,1fr)_13.5rem] gap-4 bg-[var(--kocteau-preview-shell)] px-5 lg:gap-5 lg:px-6">
              <div className="no-scrollbar min-w-0 overflow-hidden pb-8 pt-3">
                <PreviewFeedTabs />
                <div className="mt-3.5">
                  {recentReview ?? <GuestPreviewReview reviews={[]} />}
                </div>
              </div>

              <PreviewEditorialRail starterTracks={starterTracks} starterPicks={starterPicks} recentWriters={recentWriters} />
            </div>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-[38%] sm:w-[28%] lg:hidden"
          style={{
            background:
              "linear-gradient(to left, var(--kocteau-preview-shell) 6%, color-mix(in oklch, var(--kocteau-preview-shell) 76%, transparent) 48%, transparent 100%)",
          }}
        />
      </div>
    </section>
  );
}
