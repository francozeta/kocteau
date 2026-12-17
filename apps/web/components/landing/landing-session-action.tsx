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
    // The server-rendered login link is immediately usable. Auth hydration
    // need not block the public hero.
    const timer = setTimeout(() => {
      void import("@/lib/supabase/client").then(({ supabaseBrowser }) => {
        if (!alive) return;
        const auth = supabaseBrowser().auth;
        const { data: { subscription } } = auth.onAuthStateChange((_event, session) => {
          if (alive) setAuthenticated(Boolean(session?.user));
        });
        unsubscribe = () => subscription.unsubscribe();
        void auth.getSession().then(({ data }) => {
          if (alive) setAuthenticated(Boolean(data.session?.user));
        }).catch(() => {});
      }).catch(() => {});
    }, 1000);
    return () => {
      alive = false;
      clearTimeout(timer);
      unsubscribe?.();
    };
  }, []);

  return (
    <Link
      href={authenticated ? "/" : "/login"}
      className={cn(
        buttonVariants({ variant: "default", size: "sm" }),
        "h-8 rounded-full border-0 px-2.5 font-circular text-[12px] font-medium shadow-none sm:px-3 sm:text-[13px]",
      )}
    >
      {authenticated ? "Open app" : "Log in"}
    </Link>
  );
}
