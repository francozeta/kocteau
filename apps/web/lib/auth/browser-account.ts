import { supabaseBrowser } from "@/lib/supabase/client";

// Identity hints for navigation only. The server still verifies every viewer.
export function observeBrowserAccount(notify: (id: string | null, event: string) => void) {
  const auth = supabaseBrowser().auth;
  let revision = 0;
  let initialized = false;
  const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
    revision++;
    // Recovery can emit SIGNED_IN or TOKEN_REFRESHED before INITIAL_SESSION.
    // Treat all bootstrap notifications as one bounded reconciliation.
    if (event === "INITIAL_SESSION") initialized = true;
    notify(session?.user?.id ?? null, initialized ? event : "INITIAL_SESSION");
  });

  // A frozen document can miss a sign-out or account switch in another tab.
  // Normal page loads and focus changes already belong to the SDK.
  function restore(event: PageTransitionEvent) {
    if (!event.persisted) return;
    const read = ++revision;
    void auth.getSession().then(({ data, error }) => {
      if (read !== revision || error) return;
      notify(data.session?.user?.id ?? null, "INITIAL_SESSION");
    }).catch(() => {
      // A transport failure is not a sign-out.
    });
  }
  window.addEventListener("pageshow", restore);
  return () => {
    revision++;
    window.removeEventListener("pageshow", restore);
    subscription.unsubscribe();
  };
}
