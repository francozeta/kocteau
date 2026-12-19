import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type ReviewCardSkeletonProps = {
  featured?: boolean;
  showEyebrow?: boolean;
};

function SkeletonLine({ className }: { className?: string }) {
  return (
    <Skeleton
      className={cn("h-3 rounded-full bg-muted-foreground/[0.11]", className)}
    />
  );
}

export function FeedSearchSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="kocteau-control-surface flex h-10 w-full items-center gap-3 rounded-[var(--kocteau-radius-control)] px-3.5"
    >
      <Skeleton className="size-3.5 shrink-0 rounded-full bg-muted-foreground/[0.1]" />
      <SkeletonLine className="w-[min(15rem,62%)]" />
    </div>
  );
}

export function ReviewCardSkeleton({
  featured = false,
  showEyebrow = false,
}: ReviewCardSkeletonProps) {
  return (
    <article
      aria-hidden="true"
      className={cn(
        "py-3",
        featured && "rounded-[var(--kocteau-radius-card)] bg-card/[0.08] px-3",
      )}
    >
      <div className="flex items-center gap-2.5">
        <Skeleton className="size-7 shrink-0 rounded-full bg-muted-foreground/[0.11]" />
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <SkeletonLine className="h-3.5 w-24 bg-muted-foreground/[0.14]" />
          {showEyebrow ? <SkeletonLine className="h-3 w-14" /> : null}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
        <Skeleton className="aspect-square w-full rounded-[0.78rem] bg-muted-foreground/[0.1]" />
        <div className="min-w-0 space-y-3">
          <SkeletonLine className="h-6 w-[min(18rem,86%)] bg-muted-foreground/[0.16]" />
          <SkeletonLine className="h-3.5 w-[min(11rem,58%)]" />
          <div className="space-y-2 pt-2">
            <SkeletonLine className="w-full" />
            <SkeletonLine className="w-[72%] bg-muted-foreground/[0.08]" />
          </div>
        </div>
      </div>
    </article>
  );
}

export function FeedReviewStackSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <ReviewCardSkeleton />
      <ReviewCardSkeleton />
    </div>
  );
}

export default function FeedLoadingSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading feed"
      className="flex w-full flex-col gap-5"
    >
      <FeedReviewStackSkeleton />
    </section>
  );
}
