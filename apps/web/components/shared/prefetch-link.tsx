"use client";

import Link, { type LinkProps } from "next/link";
import { useRouter } from "next/navigation";
import { forwardRef } from "react";
import type { AnchorHTMLAttributes } from "react";
import { isIntentPrefetchPath } from "@/lib/publication/intent-prefetch";

export type QueryWarmupDescriptor =
  | { kind: "feed" }
  | { kind: "review"; id: string }
  | { kind: "track"; id: string };

type PrefetchLinkProps = LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    queryWarmup?: QueryWarmupDescriptor | QueryWarmupDescriptor[];
  };

const PrefetchLink = forwardRef<HTMLAnchorElement, PrefetchLinkProps>(
  ({ href, onMouseEnter, onFocus, queryWarmup: _queryWarmup, prefetch, ...props }, ref) => {
    const router = useRouter();
    void _queryWarmup;
    function warm() {
      if (prefetch === false || typeof href !== "string" || !isIntentPrefetchPath(href)) return;
      try { void Promise.resolve(router.prefetch(href)).catch(() => {}); } catch {}
    }
    return (
      <Link
        ref={ref}
        href={href}
        prefetch={false}
        onMouseEnter={(event) => { onMouseEnter?.(event); if (!event.defaultPrevented) warm(); }}
        onFocus={(event) => { onFocus?.(event); if (!event.defaultPrevented && event.currentTarget.matches(":focus-visible")) warm(); }}
        {...props}
      />
    );
  },
);
PrefetchLink.displayName = "PrefetchLink";
export default PrefetchLink;
