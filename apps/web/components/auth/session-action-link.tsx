import Link from "@/components/shared/prefetch-link";
import { circular } from "@/app/session-action-font";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function SessionActionLink({
  authenticated = false,
  className,
}: {
  authenticated?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={authenticated ? "/" : "/login"}
      className={cn(
        buttonVariants({ variant: "default", size: "sm" }),
        circular.variable,
        "h-8 min-w-[5rem] rounded-full border-0 px-2.5 font-circular [font-synthesis:none] text-[12px] font-medium shadow-none sm:px-3 sm:text-[13px]",
        className,
      )}
    >
      {authenticated ? "Open app" : "Log in"}
    </Link>
  );
}
