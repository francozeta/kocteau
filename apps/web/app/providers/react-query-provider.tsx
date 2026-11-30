"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { QueryClientProvider } from "@tanstack/react-query";
import { createAccountQueryCache, makeQueryClient } from "@/lib/react-query/account-cache";
import { accountTransitionPath } from "@/lib/react-query/account-navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

const ReactQueryDevtools = dynamic(
  () =>
    import("@tanstack/react-query-devtools").then(
      (mod) => mod.ReactQueryDevtools,
    ),
  { ssr: false },
);

const browserQueryCache = createAccountQueryCache();

function getQueryClient(accountId: string | null) {
  if (typeof window === "undefined") {
    // SSR: new per request (safe)
    return makeQueryClient();
  }
  return browserQueryCache.get(accountId);
}

export default function Providers({ children, accountId }: {
  children: React.ReactNode;
  accountId: string | null;
}) {
  const queryClient = getQueryClient(accountId);
  const shouldRenderDevtools = process.env.NODE_ENV === "development";

  React.useEffect(() => {
    let navigating = false;
    let disposed = false;
    let reconciling = false;
    let authGeneration = 0;
    const auth = supabaseBrowser().auth;
    function reconcile(event: string, browserAccountId: string | null) {
        if (disposed || navigating) return;
        // A missing initial session while disconnected is not an explicit logout.
        // Actual sign-out and account changes must still clear private caches.
        if (!navigator.onLine && !browserAccountId && event !== "SIGNED_OUT") return;
        let storage: Storage | null = null;
        try { storage = window.sessionStorage; } catch {}
        const path = accountTransitionPath({
          serverAccountId: accountId,
          browserAccountId,
          event,
          currentPath: window.location.href,
          storage,
        });
        if (!path) return;
        navigating = true;
        browserQueryCache.clear();
        // Server-rendered viewer props must change with the cookie, too.
        if (path === window.location.href) window.location.reload();
        else window.location.replace(path);
    }
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      authGeneration += 1;
      reconcile(event, session?.user.id ?? null);
    });
    async function recoverSession() {
      if (disposed || navigating || reconciling) return;
      reconciling = true;
      const generation = authGeneration;
      try {
        const { data, error } = await auth.getSession();
        if (!error && !disposed && generation === authGeneration && navigator.onLine) {
          reconcile("INITIAL_SESSION", data.session?.user.id ?? null);
        }
      } catch {
        // An unavailable network is not an account transition.
      } finally {
        reconciling = false;
      }
    }
    window.addEventListener("online", recoverSession);
    return () => {
      disposed = true;
      window.removeEventListener("online", recoverSession);
      subscription.unsubscribe();
    };
  }, [accountId]);

  return (
    <QueryClientProvider key={accountId ?? "guest"} client={queryClient}>
      {children}
      {shouldRenderDevtools ? <ReactQueryDevtools initialIsOpen={false} /> : null}
    </QueryClientProvider>
  );
}
