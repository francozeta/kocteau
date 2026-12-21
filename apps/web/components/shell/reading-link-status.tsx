"use client";

import { useLinkStatus } from "next/link";

export default function ReadingLinkStatus({ destination }: { destination: string }) {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" className="sr-only">Loading {destination}</span> : null;
}
