import type { ReactNode } from "react";
import { KocteauSearchIcon } from "@/components/icons/kocteau-icons";

export default function DiscoveryEmptyState({
  label,
  labelId,
  kind,
  children,
}: {
  label: string;
  labelId?: string;
  kind: "idle" | "no-results" | "error";
  children?: ReactNode;
}) {
  return (
    <div
      data-discovery-empty-state={kind}
      className="flex flex-col items-center gap-3 px-5 py-6 text-center text-[13px] text-muted-foreground/80"
    >
      <KocteauSearchIcon aria-hidden="true" className="size-7 text-muted-foreground/55" />
      <p id={labelId}>{label}</p>
      {children}
    </div>
  );
}
