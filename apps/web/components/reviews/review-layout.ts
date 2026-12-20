import { cn } from "@/lib/utils";

export function reviewCoverGrid(featured = false) {
  return cn(
    "grid grid-cols-[clamp(6rem,29vw,7.5rem)_minmax(0,1fr)] items-center gap-3.5 sm:grid-cols-[8.75rem_minmax(0,1fr)] lg:grid-cols-[9rem_minmax(0,1fr)] lg:gap-4",
    featured && "grid-cols-[clamp(6.5rem,31vw,7.5rem)_minmax(0,1fr)] sm:grid-cols-[9rem_minmax(0,1fr)] lg:grid-cols-[9.75rem_minmax(0,1fr)]",
  );
}
