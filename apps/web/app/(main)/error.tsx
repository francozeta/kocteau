"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

// Keep the app shell and navigation usable when a private feed read fails.
export default function MainRouteError({ reset }: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  useEffect(() => {
    function recover() {
      startTransition(() => {
        router.refresh();
        reset();
      });
    }
    window.addEventListener("online", recover);
    return () => window.removeEventListener("online", recover);
  }, [router, reset]);

  return (
    <section
      role="alert"
      className="mx-auto flex min-h-[40vh] max-w-lg flex-col items-start justify-center gap-3 px-5 py-12"
    >
      <h1 className="text-lg font-medium text-foreground">Music is temporarily unavailable</h1>
      <p className="max-w-sm text-sm leading-6 text-muted-foreground">
        We could not load this page. Your reviews and account are still here.
      </p>
      <Button type="button" variant="outline" disabled={isPending} onClick={() => startTransition(() => { router.refresh(); reset(); })}>
        {isPending ? "Retrying…" : "Try again"}
      </Button>
    </section>
  );
}
