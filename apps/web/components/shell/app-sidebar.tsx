"use client";

import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import BrandLogo from "@/components/brand/brand-logo";
import { setAppRouteTransitionDirection } from "@/components/shell/app-route-transition";
import {
  KocteauChevronLeftSmallIcon,
  KocteauHomeIcon,
  KocteauLibraryIcon,
  KocteauMusicLinksIcon,
  KocteauProfileIcon,
  KocteauReviewsIcon,
  KocteauSearchIcon,
  ReviewGlyphIcon,
} from "@/components/icons/kocteau-icons";
import PrefetchLink from "@/components/shared/prefetch-link";
import { NavMain } from "@/components/shell/nav-main";
import { Kbd } from "@/components/ui/kbd";
import { NavUser } from "@/components/shell/nav-user";
import { OPEN_NEW_REVIEW_SHORTCUT_EVENT } from "@/hooks/use-global-shortcuts";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { sidebarPrimaryNavButtonClassName } from "@/components/shell/sidebar-nav-styles";

type AppSidebarProfile = {
  id: string;
  username: string;
  avatar_url: string | null;
  display_name: string | null;
  bio: string | null;
  spotify_url: string | null;
  apple_music_url: string | null;
  deezer_url: string | null;
};

type AppSidebarProps = React.ComponentProps<typeof Sidebar> & {
  profile: AppSidebarProfile | null;
  isAuthenticated: boolean;
};

function SidebarHeaderAction({
  label,
  shortcut,
  emphasis = false,
  onClick,
  onIntent,
  children,
}: {
  label: string;
  shortcut: string;
  onClick?: () => void;
  onIntent?: () => void;
  children: ReactNode;
}) {
  const { isMobile, state } = useSidebar();
  const tooltipSide = state === "collapsed" && !isMobile ? "right" : "bottom";
  const actionClassName = cn(
    "relative inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sidebar-foreground outline-hidden transition-[background-color,border-color,color] duration-[180ms] ease-[var(--kocteau-ease)] after:absolute after:-inset-1 focus-visible:ring-2 focus-visible:ring-[var(--kocteau-focus-ring)]",
    "border border-sidebar-border/58 bg-sidebar-accent/78 text-sidebar-foreground hover:border-sidebar-border/78 hover:bg-sidebar-accent",
  );
  const action = (
    <button
      type="button"
      aria-label={`${label} (${shortcut})`}
      onClick={onClick}
      onMouseEnter={onIntent}
      onFocus={onIntent}
      className={actionClassName}
    >
      {children}
    </button>
  );

  // Touch users already see the button labels in the open sidebar.
  // Do not mount a tooltip trigger on mobile: long taps could leave
  // floating desktop shortcuts visible over the drawer.
  if (isMobile) return action;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{action}</TooltipTrigger>
      <TooltipContent
        side={tooltipSide}
        align="center"
        sideOffset={tooltipSide === "right" ? 8 : 7}
      >
        <span className="inline-flex items-center gap-2.5">
          <span>{label}</span>
          <Kbd className="grid size-5 min-w-5 place-items-center rounded-full border-0 !bg-foreground/[0.12] p-0 text-center text-[0.62rem] font-semibold leading-none tabular-nums !text-foreground/90 shadow-none in-data-[slot=tooltip-content]:!bg-foreground/[0.12] in-data-[slot=tooltip-content]:!text-foreground/90">
            <span className="block translate-y-px leading-none">{shortcut}</span>
          </Kbd>
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

export default function AppSidebar({
  profile,
  isAuthenticated,
  ...props
}: AppSidebarProps) {
  const pathname = usePathname();
  const isSettingsRoute = pathname.startsWith("/settings");
  const { isMobile, openMobile, setOpenMobile } = useSidebar();
  const previousPathnameRef = useRef(pathname);

  const closeMobileSidebar = useCallback(() => {
    if (isMobile) {
      setOpenMobile(false);
    }
  }, [isMobile, setOpenMobile]);

  const openNewReview = useCallback(() => {
    window.dispatchEvent(new CustomEvent(OPEN_NEW_REVIEW_SHORTCUT_EVENT));
    closeMobileSidebar();
  }, [closeMobileSidebar]);

  useEffect(() => {
    if (!isMobile) {
      previousPathnameRef.current = pathname;
      return;
    }

    const previousPathname = previousPathnameRef.current;

    if (openMobile && previousPathname !== pathname) {
      setOpenMobile(false);
    }

    previousPathnameRef.current = pathname;
  }, [isMobile, openMobile, pathname, setOpenMobile]);

  const mainItems = [
    {
      title: "Feed",
      url: isAuthenticated ? "/" : "/home",
      icon: KocteauHomeIcon,
      isActive: isAuthenticated ? pathname === "/" : pathname === "/home",
    },
    {
      title: "Search",
      url: "/search",
      icon: KocteauSearchIcon,
      isActive: pathname.startsWith("/search") || pathname.startsWith("/track"),
    },
    {
      title: "Reviews",
      url: "/reviews",
      icon: KocteauReviewsIcon,
      isActive: pathname.startsWith("/reviews") || pathname.startsWith("/review/"),
    },
  ];

  if (isAuthenticated) {
    mainItems.push({
      title: "Library",
      url: "/library",
      icon: KocteauLibraryIcon,
      isActive: pathname.startsWith("/library") || pathname.startsWith("/saved"),
    });
  }

  const settingsItems = [
    {
      title: "Profile",
      url: "/settings/profile",
      icon: KocteauProfileIcon,
      isActive: pathname === "/settings/profile",
      onClick: () => {
        setAppRouteTransitionDirection(
          pathname === "/settings/music-links" ? -1 : 1,
        );
      },
    },
    {
      title: "Music links",
      url: "/settings/music-links",
      icon: KocteauMusicLinksIcon,
      isActive: pathname === "/settings/music-links",
      onClick: () => setAppRouteTransitionDirection(1),
    },
  ];

  return (
    <TooltipProvider delayDuration={80}>
      <Sidebar
        variant="sidebar"
        collapsible="icon"
        className="group-data-[collapsible=icon]:border-none"
        {...props}
      >
        <SidebarHeader className="min-w-0 max-w-full gap-2 p-2.5 group-data-[collapsible=icon]:gap-1.5 group-data-[collapsible=icon]:px-0.5 group-data-[collapsible=icon]:py-1.5">
          {isSettingsRoute ? (
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  tooltip="Back to app"
                  size="lg"
                  className={sidebarPrimaryNavButtonClassName}
                >
                  <PrefetchLink
                    href="/"
                    onClick={() => {
                      setAppRouteTransitionDirection(-1);
                      closeMobileSidebar();
                    }}
                  >
                    <KocteauChevronLeftSmallIcon />
                    <span className="kocteau-sidebar-label">Back to app</span>
                  </PrefetchLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          ) : (
            <div className="flex min-h-10 items-center justify-between gap-2 px-1.5 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-1.5 group-data-[collapsible=icon]:px-0">
              <PrefetchLink
                href={isAuthenticated ? "/" : "/home"}
                onClick={closeMobileSidebar}
                queryWarmup={{ kind: "feed" }}
                aria-label="Kocteau home"
                className="flex size-9 shrink-0 items-center justify-start rounded-full transition-transform duration-[180ms] ease-[var(--kocteau-ease)] active:scale-[0.96] group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:justify-center"
              >
                <BrandLogo priority iconClassName="h-5 w-5" />
              </PrefetchLink>

              <SidebarHeaderAction
                label="Create new review"
                shortcut="N"
                onClick={openNewReview}
                onIntent={() => { void import("@/components/reviews/new-review-dialog").catch(() => {}); }}
              >
                <ReviewGlyphIcon className="size-4" />
              </SidebarHeaderAction>
            </div>
          )}
        </SidebarHeader>

        <SidebarContent className="min-w-0 max-w-full gap-1.5 px-1 pb-2.5 group-data-[collapsible=icon]:px-0.5 group-data-[collapsible=icon]:pb-1.5">
          <NavMain
            items={isSettingsRoute ? settingsItems : mainItems}
            label={isSettingsRoute ? "Settings" : undefined}
            onNavigate={closeMobileSidebar}
          />
        </SidebarContent>

        {profile ? (
          <SidebarFooter className="min-w-0 max-w-full px-1 pb-2.5 pt-2 group-data-[collapsible=icon]:px-0.5 group-data-[collapsible=icon]:py-1.5">
            <NavUser
              profile={profile}
              onNavigate={closeMobileSidebar}
            />
          </SidebarFooter>
        ) : null}
        <SidebarRail />
      </Sidebar>
    </TooltipProvider>
  );
}
