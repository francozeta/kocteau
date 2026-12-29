"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useIsPresent } from "motion/react";
import EntityCoverImage from "@/components/music/entity-cover-image";
import PrefetchLink from "@/components/shared/prefetch-link";
import {
  KocteauChevronLeftMediumIcon,
  KocteauMoreIcon,
  KocteauSearchIcon,
  KocteauShareIcon,
} from "@/components/icons/kocteau-icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePortalTarget } from "@/hooks/use-portal-target";
import { shareUrl } from "@/lib/share";
import { getDiscoverySeedPath, type DiscoverySeed } from "@/lib/discovery/seed";
import type { SearchScope } from "@/lib/search-types";
import { cn } from "@/lib/utils";
import { mobileDockCircleClassName } from "@/components/shell/mobile-dock-styles";

const scopes: { value: SearchScope; label: string }[] = [
  { value: "all", label: "All" },
  { value: "track", label: "Songs" },
  { value: "album", label: "Albums" },
  { value: "artist", label: "Artists" },
];
const typeLabels = { track: "Song", album: "Album", artist: "Artist" };
const iconButton =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function DiscoveryNavigation({
  scope,
  onScopeChange,
  seed,
  href,
  pending,
  searchActive,
  mobileSelectedSearching,
  onOpenMobileSearch,
  onCloseMobileSearch,
  canGoBack,
  onBack,
  onRestart,
  onForget,
}: {
  scope: SearchScope;
  onScopeChange: (scope: SearchScope) => void;
  seed: DiscoverySeed | null;
  href?: string;
  pending: boolean;
  searchActive: boolean;
  mobileSelectedSearching: boolean;
  onOpenMobileSearch: () => void;
  onCloseMobileSearch: () => void;
  canGoBack: boolean;
  onBack: () => void;
  onRestart: () => void;
  onForget: () => void;
}) {
  const mobile = useIsMobile();
  const present = useIsPresent();
  const [open, setOpen] = useState(false);
  const headerTarget = usePortalTarget(
    "[data-kocteau-search-mobile-header-slot]",
  );
  const filtersTarget = usePortalTarget("[data-discovery-mobile-filters]");
  const searchTriggerTarget = usePortalTarget("#mobile-search-dock-trigger");
  const desktopIdentityTarget = usePortalTarget("[data-kocteau-search-desktop-identity-slot]");
  const desktopFiltersTarget = usePortalTarget("[data-kocteau-search-desktop-filters-slot]");
  const desktopOptionsTarget = usePortalTarget("[data-kocteau-search-desktop-options-slot]");
  const Root = mobile ? Drawer : Dialog;
  const Trigger = mobile ? DrawerTrigger : DialogTrigger;
  const Content = mobile ? DrawerContent : DialogContent;
  const Header = mobile ? DrawerHeader : DialogHeader;
  const Title = mobile ? DrawerTitle : DialogTitle;
  const Description = mobile ? DrawerDescription : DialogDescription;
  // Header portals sit outside the fading route and must leave with its exit.
  if (!present) return null;

  const scopeControls = (
    <div
      role="group"
      aria-label="Search for"
      className={cn(
        "no-scrollbar flex min-w-0 items-center gap-0.5 overflow-x-auto",
        mobile && "h-11 flex-1 gap-2",
      )}
    >
      {scopes.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={scope === option.value}
          onClick={() => {
            setOpen(false);
            onScopeChange(option.value);
          }}
          className={cn(
            "group flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full px-1 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            mobile && "min-h-11 px-0 text-[11px] max-[350px]:text-[10.5px]",
          )}
        >
          <span
            className={cn(
              "flex min-h-7 items-center rounded-full px-2.5 transition-[background-color,color,box-shadow] duration-150",
              mobile && "min-h-7 px-3 shadow-[var(--kocteau-dock-selected-shadow)] max-[350px]:px-2.5",
              scope === option.value
                ? mobile
                  ? "bg-[var(--kocteau-dock-tab-active)] text-foreground"
                  : "bg-[var(--kocteau-surface-control-hover)] text-foreground"
                : mobile
                  ? "bg-[var(--kocteau-dock-surface)] text-muted-foreground group-hover:bg-[var(--kocteau-dock-review-hover)] group-hover:text-foreground"
                  : "bg-[var(--kocteau-surface-control)] text-muted-foreground group-hover:text-foreground",
            )}
          >
            {option.label}
          </span>
        </button>
      ))}
    </div>
  );
  const identity = (
    <div className="flex min-h-11 min-w-0 items-center gap-1">
      {seed ? (
        <button
          type="button"
          aria-label={canGoBack ? "Previous canvas" : "Back to all music"}
          onClick={canGoBack ? onBack : onRestart}
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <KocteauChevronLeftMediumIcon className="size-6" />
        </button>
      ) : null}
      {seed && href ? (
        <PrefetchLink
          href={href}
          data-discovery-focus
          data-selected-music-card
          aria-label={`Open ${typeLabels[seed.type].toLowerCase()}: ${seed.title}`}
          className="group flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full bg-[var(--kocteau-surface-control)] py-1 ps-1 pe-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <EntityCoverImage
            src={seed.cover_url}
            alt=""
            sizes="24px"
            className={cn(
              "size-6 shrink-0 ring-1 ring-inset ring-white/10",
              seed.type === "artist" ? "rounded-full" : "rounded-lg",
            )}
          />
          <span className="min-w-0">
            <span className="block truncate text-xs font-medium text-foreground">
              {seed.title}
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
              {seed.type === "artist"
                ? "Artist"
                : seed.artist_name || typeLabels[seed.type]}
            </span>
          </span>
        </PrefetchLink>
      ) : (
        <h2
          data-discovery-focus
          tabIndex={-1}
          className="sr-only"
        >
          Search
        </h2>
      )}
      <span role="status" className="sr-only">
        {pending ? "Finding new paths…" : ""}
      </span>
    </div>
  );
  const options = (
    <Root open={open} onOpenChange={setOpen}>
      <Trigger asChild>
        <button
          type="button"
          aria-label="Canvas options"
          className={iconButton}
        >
          <KocteauMoreIcon className="size-[1.125rem]" />
        </button>
      </Trigger>
      <Content className={mobile ? "px-4 pb-8" : "max-w-sm"}>
        <Header className={seed ? "sr-only" : undefined}>
          <Title>{seed ? "Music options" : "Discovery"}</Title>
          <Description>{seed ? "Share the selected music." : "Your exploration stays on this browser."}</Description>
        </Header>
        <div className="grid gap-1">
          {seed && href ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void shareUrl({
                  title: seed.type === "artist"
                    ? seed.title
                    : [seed.title, seed.artist_name].filter(Boolean).join(" — "),
                  url: new URL(getDiscoverySeedPath(seed), window.location.origin).toString(),
                  successMessage: "Link copied",
                  errorMessage: "We could not share this music. Try again.",
                });
              }}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-start text-sm hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <KocteauShareIcon className="size-4 text-muted-foreground" />
              Share {typeLabels[seed.type].toLowerCase()}
            </button>
          ) : null}
          {!seed ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onRestart();
                  setOpen(false);
                }}
                className="min-h-11 rounded-lg px-3 text-start text-sm hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                New canvas
              </button>
              <button
                type="button"
                onClick={() => {
                  onForget();
                  setOpen(false);
                }}
                className="min-h-11 rounded-lg px-3 text-start text-sm text-muted-foreground hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Clear discovery memory
              </button>
            </>
          ) : null}
        </div>
      </Content>
    </Root>
  );

  if (mobile) {
    return (
      <>
        {seed && href && headerTarget
          ? createPortal(
              <div className="relative h-11">
                <nav
                  aria-label="Selected music"
                  className={cn(
                    "relative grid h-11 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center",
                    mobileSelectedSearching && "hidden",
                  )}
                >
                  <button
                    type="button"
                    aria-label={canGoBack ? "Previous canvas" : "Back to all music"}
                    className={iconButton}
                    onClick={() => {
                      if (canGoBack) {
                        onBack();
                        return;
                      }
                      onRestart();
                      requestAnimationFrame(() =>
                        document
                          .querySelector<HTMLButtonElement>(
                            '[aria-label="Toggle navigation"]',
                          )
                          ?.focus(),
                      );
                    }}
                  >
                    <KocteauChevronLeftMediumIcon className="size-6" weight="bold" />
                  </button>
                  <PrefetchLink
                    href={href}
                    data-discovery-focus
                    aria-label={`Open ${typeLabels[seed.type].toLowerCase()}: ${seed.title}`}
                    className="mx-auto flex h-11 w-fit max-w-full min-w-0 items-center gap-2 rounded-full px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <EntityCoverImage
                      src={seed.cover_url}
                      alt=""
                      sizes="30px"
                      className={cn(
                        "size-[30px] shrink-0",
                        seed.type === "artist" ? "rounded-full" : "rounded-lg",
                      )}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-foreground">
                        {seed.title}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                        {seed.type === "artist"
                          ? "Artist"
                          : seed.artist_name || typeLabels[seed.type]}
                      </span>
                    </span>
                    <span role="status" className="sr-only">
                      {pending ? "Finding new paths…" : ""}
                    </span>
                  </PrefetchLink>
                  {options}
                </nav>
                <nav
                  aria-label="Search selected canvas"
                  className={cn(
                    "grid h-11 grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-2",
                    !mobileSelectedSearching && "hidden",
                  )}
                >
                  <button
                    type="button"
                    aria-label="Return to selected music"
                    className={iconButton}
                    onClick={() => onCloseMobileSearch()}
                  >
                    <KocteauChevronLeftMediumIcon className="size-6" weight="bold" />
                  </button>
                  <div id="mobile-selected-search-field" className="h-[45px] min-w-0 rounded-full bg-[var(--kocteau-surface-control)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring/70" />
                </nav>
              </div>,
              headerTarget,
            )
          : null}
        {seed && searchTriggerTarget
          ? createPortal(
              <>
                <span data-discovery-seed-dock hidden />
                {!mobileSelectedSearching ? (
                  <button
                    type="button"
                    aria-label="Search music"
                    data-global-search-trigger
                    className={mobileDockCircleClassName}
                    onClick={onOpenMobileSearch}
                  >
                    <KocteauSearchIcon className="size-[1.2rem]" weight="regular" />
                  </button>
                ) : null}
              </>,
              searchTriggerTarget,
            )
          : null}
        {filtersTarget
          ? createPortal(
              <nav
                aria-label="Search filters"
                className="flex min-w-0 items-center justify-between gap-2"
              >
                {scopeControls}
                {!seed ? (
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--kocteau-dock-surface)] shadow-[var(--kocteau-dock-selected-shadow)]">
                    {options}
                  </div>
                ) : null}
              </nav>,
              filtersTarget,
            )
          : null}
      </>
    );
  }

  return (
    <>
      {desktopIdentityTarget && (!seed || !searchActive)
        ? createPortal(
            <nav aria-label="Discovery navigation" className={seed ? "min-w-0" : "sr-only"}>
              {identity}
            </nav>,
            desktopIdentityTarget,
          )
        : null}
      {desktopFiltersTarget && (!seed || searchActive)
        ? createPortal(scopeControls, desktopFiltersTarget)
        : null}
      {desktopOptionsTarget ? createPortal(options, desktopOptionsTarget) : null}
    </>
  );
}
