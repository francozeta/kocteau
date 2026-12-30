"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

export default function AppRouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div
      data-kocteau-route-transition
      className="relative min-h-full w-full overflow-x-clip"
    >
      {/* Keep route layers below the shell portals, as when the motion filter was active. */}
      <div
        data-kocteau-route-page={pathname}
        className="isolate min-h-full w-full"
      >
        {children}
      </div>
    </div>
  );
}
