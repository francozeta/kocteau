"use client";

import { useLinkStatus } from "next/link";

export default function ReadingLinkStatus({ destination }: { destination: string }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" className="pointer-events-none absolute inset-x-3 bottom-1 h-px bg-current motion-safe:animate-pulse">
      <span className="sr-only">Loading {destination}</span>
    </span>
  ) : null;
}
