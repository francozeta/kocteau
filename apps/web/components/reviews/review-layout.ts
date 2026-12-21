// The reading column and card geometry are shared by all lists and their fallbacks.
export const reviewColumn = "mx-auto w-full max-w-3xl";
export const readingHeading = "font-heading text-2xl font-medium tracking-normal text-foreground sm:text-3xl";
export const reviewStack = "flex flex-col gap-[clamp(1.75rem,5vw,2.5rem)]";
export const reviewContent = "space-y-3.5 py-3.5 sm:py-4";
export const reviewCoverGrid =
  "grid grid-cols-[clamp(6.5rem,31vw,7.5rem)_minmax(0,1fr)] items-center gap-3.5 sm:grid-cols-[9rem_minmax(0,1fr)] lg:gap-4";
export const reviewCover = "aspect-square w-full rounded-xl";

export function reviewListDisplay(imagePriority = false, eyebrow?: string | null) {
  return { imagePriority, bodyClampLines: 4, entityMode: "cover", eyebrow: eyebrow ?? undefined } as const;
}

// Keep the hit area steady. Only the glyph responds to pressure.
export const reviewActionClass = [
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md border border-transparent px-2 py-1",
  "text-[11px] font-medium tabular-nums text-muted-foreground/88 aria-pressed:text-foreground aria-expanded:text-foreground",
  "hover:bg-foreground/[0.055] hover:text-foreground active:bg-foreground/[0.075] aria-busy:opacity-80",
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
  "motion-safe:transition-[color,background-color,opacity] motion-safe:duration-150",
  "motion-safe:[&>svg]:transition-[scale] motion-safe:[&>svg]:duration-150 motion-safe:active:[&>svg]:scale-[0.96]",
].join(" ");
