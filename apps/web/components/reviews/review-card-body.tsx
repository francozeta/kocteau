"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type ReviewCardBodyProps = {
  body: string;
  footer?: ReactNode;
  className?: string;
  clampLines?: 3 | 4 | 5;
};

export default function ReviewCardBody({
  body,
  footer,
  className,
  clampLines,
}: ReviewCardBodyProps) {
  const bodyId = useId();
  const bodyRef = useRef<HTMLParagraphElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);
  const canToggle = Boolean(clampLines && (expanded || hasOverflow));
  const isCollapsed = Boolean(clampLines && !expanded);

  function toggleBody() {
    const node = bodyRef.current;
    if (!node || !clampLines) return;

    const { height, top } = node.getBoundingClientRect();
    if (expanded && top < 0) node.scrollIntoView({ block: "start", behavior: "instant" });
    node.getAnimations().forEach((animation) => animation.cancel());
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.animate(
        [{ maxHeight: `${height}px` }, { maxHeight: expanded ? `${clampLines}lh` : `${node.scrollHeight}px` }],
        { duration: 210, easing: "cubic-bezier(0.2, 0, 0, 1)" },
      );
    }
    setExpanded(!expanded);
  }

  useEffect(() => {
    if (!clampLines || expanded) {
      return;
    }

    const node = bodyRef.current;

    if (!node) {
      return;
    }

    const syncOverflow = () => {
      const lineHeight = parseFloat(getComputedStyle(node).lineHeight);
      setHasOverflow(node.scrollHeight > clampLines * lineHeight + 1);
    };

    syncOverflow();

    const observer = new ResizeObserver(syncOverflow);
    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [body, clampLines, expanded]);

  return (
    <div>
      <p
        id={bodyId}
        ref={bodyRef}
        className={cn(className, clampLines && "scroll-mt-24 overflow-hidden")}
        style={isCollapsed ? { maxHeight: `${clampLines}lh` } : undefined}
      >
        {body}
      </p>

      {footer || canToggle ? (
        <div
          data-prevent-review-link="true"
          className="relative z-[2] flex flex-wrap items-center justify-between gap-x-3 pt-4"
        >
          {footer}
          {canToggle ? (
            <button
              aria-controls={bodyId}
              aria-expanded={expanded}
              className="relative z-[2] inline-flex min-h-11 items-center rounded-[0.48rem] pr-2 text-[12.5px] font-medium text-muted-foreground/82 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              data-prevent-review-link="true"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                toggleBody();
              }}
              type="button"
            >
              {expanded ? "Show less" : "Read more"}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
