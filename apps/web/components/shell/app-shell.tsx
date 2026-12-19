import { redirect } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import ReactQueryProvider from "@/app/providers/react-query-provider";
import AppRouteTransition from "@/components/shell/app-route-transition";
import AppSidebar from "@/components/shell/app-sidebar";
import DeferredToaster from "@/components/shell/deferred-toaster";
import DesktopScrollBridge from "@/components/shell/desktop-scroll-bridge";
import GlobalShortcuts from "@/components/shell/global-shortcuts";
import Header from "@/components/shell/header";
import MobileBottomBar from "@/components/shell/mobile-bottom-bar";
import { RouteHeaderProvider } from "@/components/shell/route-header-context";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import {
  getCurrentOnboardingState,
  getCurrentUserId,
  getCurrentViewerProfile,
} from "@/lib/auth/server";
import {
  getKocteauAdminAccess,
  getStarterCuratorAccess,
} from "@/lib/queries/curation";
import { cn } from "@/lib/utils";

type AppShellVariant = "feed" | "studio";

type AppShellProps = {
  children: ReactNode;
  variant?: AppShellVariant;
};

export default async function AppShell({
  children,
  variant = "feed",
}: AppShellProps) {
  const userIdPromise = getCurrentUserId();
  const curationAccessPromise: Promise<[boolean, boolean]> = userIdPromise.then(
    async (userId) => {
      if (!userId) {
        return [false, false];
      }

      return Promise.all([
        getStarterCuratorAccess().catch(() => false),
        getKocteauAdminAccess().catch(() => false),
      ]);
    },
  );
  const [userId, safeProfile, onboardingState] = await Promise.all([
    userIdPromise,
    getCurrentViewerProfile(),
    getCurrentOnboardingState(),
  ]);
  const initialUnreadCount = 0;

  if (userId && onboardingState && !onboardingState.profileOnboarded) {
    redirect("/onboarding");
  }

  if (userId && onboardingState && !onboardingState.tasteOnboarded) {
    redirect("/onboarding/taste");
  }

  const isAuthenticated = Boolean(userId);
  const isStudio = variant === "studio";

  const content = (
    <>
      <GlobalShortcuts isAuthenticated={isAuthenticated} />
      <div
        data-kocteau-scroll-boundary
        className="kocteau-app-frame flex min-h-svh flex-1 flex-col lg:min-h-0 lg:h-full lg:overflow-hidden lg:rounded-[0.8rem]"
      >
        <Header isAuthenticated={isAuthenticated} />
        <DesktopScrollBridge />
        <div className="kocteau-content-frame mx-auto flex min-h-0 w-full max-w-[82rem] flex-1 flex-col px-3.5 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+6.5rem)] has-[[data-kocteau-search-surface]]:!max-w-none has-[[data-kocteau-search-surface]]:!p-0 sm:px-6 sm:pt-[calc(env(safe-area-inset-top)+4.75rem)] sm:pb-28 lg:max-w-none lg:overflow-hidden lg:px-7 lg:py-0 xl:px-8">
          {isStudio ? (
            <div className="mx-auto flex min-h-0 w-full max-w-none flex-1 lg:h-full">
              <main
                data-kocteau-scroll-main
                className="no-scrollbar w-full min-w-0 lg:min-h-0 lg:scroll-fade-y lg:overflow-x-hidden lg:overflow-y-auto lg:[--scroll-fade-reveal:4rem] lg:[--scroll-fade-size:1.5rem]"
              >
                {children}
              </main>
            </div>
          ) : (
            <div
              className={cn(
                "kocteau-main-grid mx-auto grid min-h-0 w-full flex-1 gap-5 lg:h-full lg:items-stretch lg:justify-center lg:grid-cols-[minmax(0,1fr)] lg:has-[[data-kocteau-full-width]]:!max-w-none xl:gap-6",
                isAuthenticated
                  ? "lg:max-w-[64rem]"
                  : "lg:max-w-none lg:grid-cols-[minmax(0,1fr)]",
              )}
            >
              <main
                data-kocteau-scroll-main
                className="no-scrollbar min-w-0 lg:min-h-0 lg:scroll-fade-y lg:overflow-x-hidden lg:overflow-y-auto lg:[--scroll-fade-reveal:4rem] lg:[--scroll-fade-size:1.5rem]"
              >
                <AppRouteTransition>{children}</AppRouteTransition>
              </main>
            </div>
          )}
        </div>
      </div>
      <MobileBottomBar isAuthenticated={isAuthenticated} profile={safeProfile} />
      <DeferredToaster />
    </>
  );

  return (
    <ReactQueryProvider accountId={userId}>
      <SidebarProvider
        defaultOpen={true}
        className="bg-[var(--kocteau-canvas)]"
        style={
          {
            "--sidebar-width": "15.25rem",
            "--sidebar-width-icon": "3.1rem",
          } as CSSProperties
        }
      >
        <AppSidebar
          profile={safeProfile}
          unreadCount={initialUnreadCount}
          isAuthenticated={isAuthenticated}
          curationAccess={curationAccessPromise}
        />
        <SidebarInset
          data-kocteau-document-canvas={isAuthenticated ? "app" : "shell"}
          className={cn(
            "kocteau-sidebar-inset min-h-svh overflow-x-clip lg:h-dvh lg:overflow-hidden lg:p-2.5",
            isAuthenticated
              ? "bg-[var(--kocteau-canvas)]"
              : "bg-[var(--kocteau-shell)] lg:bg-[var(--kocteau-canvas)]",
          )}
        >
          <RouteHeaderProvider>{content}</RouteHeaderProvider>
        </SidebarInset>
      </SidebarProvider>
    </ReactQueryProvider>
  );
}
