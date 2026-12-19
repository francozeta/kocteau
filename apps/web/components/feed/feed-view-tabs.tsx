"use client";

import { KocteauHomeIcon, KocteauProfileIcon, KocteauActivityIcon } from "@/components/icons/kocteau-icons";
import { IconChevronDown } from "@/components/ui/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { FeedView } from "@/lib/feed-view";

const views = [
  { value: "for-you", label: "For You", Icon: KocteauHomeIcon },
  { value: "following", label: "Following", Icon: KocteauProfileIcon },
  { value: "top-rated", label: "Trending", Icon: KocteauActivityIcon },
] as const;

export default function FeedViewTabs({ activeView, onViewChange }: {
  activeView: Exclude<FeedView, "latest">;
  onViewChange: (view: FeedView) => void;
}) {
  const current = views.find(view => view.value === activeView)!;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" className="group flex h-11 items-center gap-1.5 rounded-full px-3 text-[1.05rem] font-medium tracking-tight text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {current.label}
          <IconChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" sideOffset={5} className="w-44 rounded-2xl border-white/10 bg-popover/95 p-1.5 shadow-xl backdrop-blur-xl">
        {views.filter(view => view !== current).map(({ value, label, Icon }) => (
          <DropdownMenuItem key={value} onSelect={() => onViewChange(value)} className="min-h-11 gap-3 rounded-xl px-3 text-[0.95rem]">
            <Icon className="size-5" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
