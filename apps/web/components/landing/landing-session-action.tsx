"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/prefetch-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Keep /home static and indexable. Only the small CTA adapts after hydration. */
export default function LandingSessionAction() {
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let alive = true;
    let unsubscribe: (() => void) | undefined;
    function connect() {
      void import("@/lib/auth/browser-account").then(({ observeBrowserAccount }) => {
        if (alive) unsubscribe = observeBrowserAccount((id) => setAuthenticated(Boolean(id)));
      }).catch(() => {});
    }
    // A cookie only schedules hydration. Never infer an account from its value.
    let timer: number | undefined;
    try {
      if (/(?:^|;\s*)sb-[^=;]+-auth-token(?:\.\d+)?=/.test(document.cookie)) connect();
      else timer = window.setTimeout(connect, 1000);
    } catch {
      connect();
    }
    return () => {
      alive = false;
      window.clearTimeout(timer);
      unsubscribe?.();
    };
  }, []);

  return (
    <Link
      href={authenticated ? "/" : "/login"}
      className={cn(
        buttonVariants({ variant: "default", size: "sm" }),
        "h-8 min-w-[5rem] rounded-full border-0 px-2.5 font-circular text-[12px] font-medium shadow-none sm:px-3 sm:text-[13px]",
      )}
    >
      {authenticated ? "Open app" : "Log in"}
    </Link>
  );
}
