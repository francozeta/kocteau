"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { supabaseBrowser } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Keep /home static and indexable. Only the small CTA adapts after hydration. */
export default function LandingSessionAction() {
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let alive = true;
    const auth = supabaseBrowser().auth;
    let generation = 0;
    let checking = false;
    let reconnectRequested = false;
    function enterRecoveredRoot(hasSession: boolean) {
      if (alive && reconnectRequested && navigator.onLine && hasSession && window.location.pathname === "/") {
        reconnectRequested = false;
        window.location.reload();
      }
    }
    async function recoverSession() {
      if (checking) return;
      checking = true;
      const started = generation;
      try {
        const { data, error } = await auth.getSession();
        if (!alive || error || started !== generation) return;
        const hasSession = Boolean(data.session?.user);
        setAuthenticated(hasSession);
        // A root landing reached during an outage can re-enter the app once.
        // /home remains an explicit public alias, and the server verifies Auth.
        enterRecoveredRoot(hasSession);
      } catch {
        // Public landing remains available during a transport failure.
      } finally {
        checking = false;
      }
    }
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      generation += 1;
      if (alive && (session || navigator.onLine || event === "SIGNED_OUT")) {
        setAuthenticated(Boolean(session?.user));
        enterRecoveredRoot(Boolean(session?.user));
      }
    });
    const handleOnline = () => {
      reconnectRequested = true;
      void recoverSession();
    };
    window.addEventListener("online", handleOnline);
    void recoverSession();
    return () => {
      alive = false;
      window.removeEventListener("online", handleOnline);
      subscription.unsubscribe();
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
