"use client";

import { useEffect, useState } from "react";
import SessionActionLink from "@/components/auth/session-action-link";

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

  return <SessionActionLink authenticated={authenticated} />;
}
