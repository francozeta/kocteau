import type { ReactNode } from "react";

import {
  ReviewCardSkeleton,
} from "@/components/feed/feed-loading-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function SkeletonLine({ className }: { className?: string }) {
  return (
    <Skeleton
      className={cn("h-3 rounded-full bg-muted-foreground/[0.11]", className)}
    />
  );
}

function PageHeadingSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <header aria-hidden="true" className="space-y-3">
      <SkeletonLine
        className={cn(
          "bg-muted-foreground/[0.16]",
          compact ? "h-7 w-36" : "h-9 w-[min(22rem,68%)]",
        )}
      />
      <SkeletonLine className="w-[min(30rem,82%)]" />
    </header>
  );
}

function ListRowsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="space-y-5">
      {Array.from({ length: count }).map((_, index) => (
        <div key={`route-row-${index}`} className="flex items-center gap-3.5">
          <Skeleton className="size-12 shrink-0 rounded-[0.65rem] bg-muted-foreground/[0.1]" />
          <div className="min-w-0 flex-1 space-y-2">
            <SkeletonLine className={index % 2 === 0 ? "w-[44%]" : "w-[58%]"} />
            <SkeletonLine className="w-[30%] bg-muted-foreground/[0.07]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function LoadingSection({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-busy="true"
      aria-label={label}
      className={cn("flex w-full flex-col gap-8", className)}
    >
      {children}
    </section>
  );
}

export function SearchPageLoadingSkeleton() {
  // The shell removes its header inset for the full-viewport discovery canvas.
  return (
    <section
      data-kocteau-full-width
      data-kocteau-search-surface
      aria-busy="true"
      aria-label="Loading search"
      className="grid h-svh place-items-center lg:h-[calc(100dvh-5.25rem)]"
    >
      <SkeletonLine className="w-52" />
    </section>
  );
}

export function ActivityPageLoadingSkeleton() {
  return (
    <LoadingSection label="Loading activity" className="max-w-3xl gap-5 sm:gap-6">
      <div className="flex h-[37px] items-start border-b border-border/34 pt-1">
        <SkeletonLine className="w-36" />
      </div>
      <ListRowsSkeleton count={3} />
    </LoadingSection>
  );
}

export function TracksPageLoadingSkeleton() {
  return (
    <LoadingSection label="Loading tracks" className="max-w-6xl">
      <PageHeadingSkeleton />
      <ListRowsSkeleton count={4} />
    </LoadingSection>
  );
}

export function ReviewPageLoadingSkeleton() {
  return (
    <LoadingSection label="Loading review" className="max-w-3xl">
      <ReviewCardSkeleton variant="detail" />
    </LoadingSection>
  );
}

export function TrackPageLoadingSkeleton() {
  return (
    <LoadingSection label="Loading track" className="max-w-6xl gap-4 sm:gap-5">
      <div aria-hidden="true" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border-b border-border/24 pb-4 md:gap-x-5">
        <Skeleton className="size-24 rounded-xl md:row-span-2 md:size-36" />
        <div className="space-y-1.5 md:self-end">
          <SkeletonLine className="h-[30px] w-4/5 max-w-80 sm:h-[37.5px]" />
          <SkeletonLine className="h-5 w-1/2 max-w-40 sm:h-[22px]" />
        </div>
        <SkeletonLine className="col-span-full h-10 w-36 rounded-xl md:col-span-1 md:col-start-2 md:h-11 md:self-start" />
      </div>
      <div className="space-y-4">
        <SkeletonLine className="h-6 w-24" />
        <ReviewCardSkeleton variant="discussion" />
      </div>
    </LoadingSection>
  );
}
