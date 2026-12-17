"use client";

import Link, { type LinkProps } from "next/link";
import { useRouter } from "next/navigation";
import { forwardRef, useEffect, useRef } from "react";
import type { AnchorHTMLAttributes } from "react";
import { createIntentPrefetchGate, isIntentPrefetchPath } from "@/lib/publication/intent-prefetch";

export type QueryWarmupDescriptor =
  | { kind: "feed" }
  | { kind: "review"; id: string }
  | { kind: "track"; id: string };

type PrefetchLinkProps = LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    queryWarmup?: QueryWarmupDescriptor | QueryWarmupDescriptor[];
  };

const gate = createIntentPrefetchGate();

const PrefetchLink = forwardRef<HTMLAnchorElement, PrefetchLinkProps>(
  ({ href, onMouseEnter, onMouseLeave, onFocus, onBlur, onTouchStart,
    queryWarmup: _queryWarmup, prefetch, ...props }, ref) => {
    const router = useRouter();
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const path = typeof href === "string" && isIntentPrefetchPath(href) ? href : null;
    void _queryWarmup;

    function cancel() {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    }

    function schedule() {
      if (!path || prefetch === false || timer.current !== null) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        if (gate(path, Date.now())) {
          // Prefetch is optional; navigation remains the fallback.
          try { void Promise.resolve(router.prefetch(path)).catch(() => {}); } catch {}
        }
      }, 150);
    }

    useEffect(() => () => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
    }, [href]);

    return (
      <Link
        ref={ref}
        href={href}
        prefetch={false}
        onMouseEnter={(event) => { onMouseEnter?.(event); if (!event.defaultPrevented) schedule(); }}
        onMouseLeave={(event) => { cancel(); onMouseLeave?.(event); }}
        onFocus={(event) => { onFocus?.(event); if (!event.defaultPrevented && event.currentTarget.matches(":focus-visible")) schedule(); }}
        onBlur={(event) => { cancel(); onBlur?.(event); }}
        onTouchStart={onTouchStart}
        {...props}
      />
    );
  },
);

PrefetchLink.displayName = "PrefetchLink";

export default PrefetchLink;
