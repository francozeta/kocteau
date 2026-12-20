import { Suspense, type ReactNode } from "react";
import FeedLoadingSkeleton from "@/components/feed/feed-loading-skeletons";
import AppShell from "@/components/shell/app-shell";
import { getAppViewport } from "@/lib/document-viewport";

export async function generateViewport() {
  return getAppViewport();
}

export default function MainLayout({ children }: { children: ReactNode }) {
  // A shared boundary keeps the last committed list readable during navigation.
  return (
    <AppShell variant="feed">
      <Suspense fallback={<FeedLoadingSkeleton />}>{children}</Suspense>
    </AppShell>
  );
}
