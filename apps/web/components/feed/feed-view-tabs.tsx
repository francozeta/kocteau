"use client";

import { useRef, useState } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { FeedView } from "@/lib/feed-view";

const views = [
  { value: "for-you", label: "For You" },
  { value: "following", label: "Following" },
  { value: "top-rated", label: "Trending" },
] as const;

export default function FeedViewTabs({ activeView, onViewChange }: {
  activeView: Exclude<FeedView, "latest">;
  onViewChange: (view: FeedView) => void;
}) {
  const [open, setOpen] = useState(false);
  const outsideTouch = useRef(false);
  const current = views.find(view => view.value === activeView)!;
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button type="button" data-feed-trigger="" className="flex h-11 items-center rounded-full px-3 text-[1.05rem] font-medium tracking-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {current.label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuPortal>
        <div
          aria-hidden="true"
          className="pointer-events-auto fixed inset-0 z-[49]"
          onPointerDown={(event) => { outsideTouch.current = event.pointerType === "touch"; }}
          onPointerCancel={() => { outsideTouch.current = false; }}
          onClick={() => {
            if (outsideTouch.current) setOpen(false);
            outsideTouch.current = false;
          }}
        />
      </DropdownMenuPortal>
      <DropdownMenuContent
        onPointerDownOutside={(event) => {
          // Unmounting on touch-down sends the synthesized click to the review below.
          if (event.detail.originalEvent.pointerType === "touch") event.preventDefault();
        }}
        align="center" sideOffset={2} side="bottom" avoidCollisions={false} className="kocteau-feed-options w-40 border-0 bg-transparent p-0 shadow-none ring-0">
        {views.filter(view => view !== current).map(({ value, label }) => (
          <DropdownMenuItem key={value} onSelect={() => onViewChange(value)} className="min-h-12 cursor-pointer justify-center px-5 text-[1.05rem] font-medium tracking-tight focus:bg-transparent focus:text-foreground focus-visible:ring-1 focus-visible:ring-ring">
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
