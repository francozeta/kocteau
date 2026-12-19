"use client";

import { KocteauHomeIcon, KocteauProfileIcon } from "@/components/icons/kocteau-icons";
import { ExternalLink as TrendIcon, IconChevronDown } from "@/components/ui/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { FeedView } from "@/lib/feed-view";

const views = [
  { value: "for-you", label: "For You", Icon: KocteauHomeIcon },
  { value: "following", label: "Following", Icon: KocteauProfileIcon },
  { value: "top-rated", label: "Trending", Icon: TrendIcon },
] as const;

export default function FeedViewTabs({ activeView, onViewChange }: {
  activeView: Exclude<FeedView, "latest">;
  onViewChange: (view: FeedView) => void;
}) {
  const current = views.find(view => view.value === activeView)!;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" data-feed-trigger="" className="group flex h-11 items-center gap-1.5 rounded-full px-3 text-[1.05rem] font-medium tracking-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {current.label}
          <IconChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" sideOffset={2} side="bottom" avoidCollisions={false} className="kocteau-feed-options w-40 border-0 bg-transparent p-0 shadow-none ring-0">
        {views.filter(view => view !== current).map(({ value, label, Icon }) => (
          <DropdownMenuItem key={value} onSelect={() => onViewChange(value)} className="min-h-12 cursor-pointer gap-3 px-5 text-[1.05rem] font-medium tracking-tight focus:bg-transparent focus:text-foreground focus-visible:ring-1 focus-visible:ring-ring">
            <Icon className="size-5" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
