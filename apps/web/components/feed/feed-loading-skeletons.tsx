import { reviewCoverGrid } from "@/components/reviews/review-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type ReviewCardSkeletonProps = {
  featured?: boolean;
  profileActions?: boolean;
  variant?: "list" | "detail" | "discussion";
};

function Line({ className }: { className: string }) {
  return <Skeleton className={cn("h-3 rounded-full bg-muted-foreground/10", className)} />;
}

export function ReviewCardSkeleton({
  featured = false,
  profileActions = false,
  variant = "list",
}: ReviewCardSkeletonProps) {
  const discussion = variant === "discussion";
  // Only the text length is unknown. Model four excerpt lines on phones,
  // three on wide screens and a longer body on an individual review.
  const lines = variant === "detail" ? 6 : 4;
  return (
    <article aria-hidden="true" className="space-y-3.5 py-3.5 sm:py-4">
      <div className={cn("flex items-center gap-2", profileActions ? "h-11 sm:h-10" : "h-6")}>
        <Skeleton className="size-6 rounded-full" />
        <Line className="w-24" />
        <Line className="h-2.5 w-16" />
      </div>
      {!discussion && (
        <div className={reviewCoverGrid(featured)}>
          <Skeleton className="aspect-square w-full rounded-xl" />
          <div className="space-y-2.5">
            <Line className="h-5 w-3/4 max-w-64" />
            <Line className="w-1/2 max-w-40" />
            <Line className="h-2.5 w-20" />
          </div>
        </div>
      )}
      <div className={cn(!discussion && "pt-0.5")}>
        <div className={cn("flex items-center", discussion ? "h-[26px] sm:h-7" : "h-6 sm:h-7")}>
          <Line className="h-4 w-2/3 max-w-96" />
        </div>
        <div className={discussion ? "mt-3.5" : "mt-2"}>
          {Array.from({ length: lines }, (_, index) => (
            <div key={index} className={cn(
              "flex items-center",
              discussion ? "h-[23.12px]" : "h-[23.2px] sm:h-6",
              index >= 3 && "lg:hidden",
            )}>
              <Line className={index === lines - 1 ? "w-3/5" : "w-full"} />
            </div>
          ))}
        </div>
        <div className="flex gap-2 pt-4">
          {[0, 1, 2].map(index => (
            <div key={index} className="grid size-11 place-items-center">
              <Skeleton className="size-4 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

export function FeedReviewStackSkeleton({ signedIn = false, featured = false }: {
  signedIn?: boolean;
  featured?: boolean;
}) {
  return (
    <div className="flex flex-col gap-[clamp(1.75rem,5vw,2.5rem)]">
      <ReviewCardSkeleton featured={featured} profileActions={signedIn} />
      <ReviewCardSkeleton profileActions={signedIn} />
    </div>
  );
}

export default function FeedLoadingSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading feed" className="w-full">
      <FeedReviewStackSkeleton signedIn />
    </section>
  );
}
