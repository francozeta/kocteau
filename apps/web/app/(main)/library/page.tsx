import Link from "next/link";
import { redirect } from "next/navigation";
import {
  KocteauAlbumIcon,
  KocteauArtistIcon,
  KocteauBookmarkIcon,
  KocteauSongIcon,
} from "@/components/icons/kocteau-icons";
import ReadingLinkStatus from "@/components/shell/reading-link-status";
import { getCurrentUserId } from "@/lib/auth/server";
import { createPageMetadata } from "@/lib/metadata";

export const metadata = createPageMetadata({
  title: "Library",
  description: "Your private music library on Kocteau.",
  path: "/library",
  noIndex: true,
});

export default async function LibraryPage() {
  const userId = await getCurrentUserId();

  if (!userId) {
    redirect("/login?next=%2Flibrary");
  }

  const destinations = [
    {
      href: "/library/songs",
      label: "Songs",
      icon: KocteauSongIcon,
    },
    {
      href: "/library/albums",
      label: "Albums",
      icon: KocteauAlbumIcon,
    },
    {
      href: "/library/artists",
      label: "Artists",
      icon: KocteauArtistIcon,
    },
    {
      href: "/library/bookmarked",
      label: "Bookmarked",
      icon: KocteauBookmarkIcon,
    },
  ];

  return (
    <section className="w-full max-w-3xl space-y-7 sm:space-y-8">
      <h1 className="font-heading text-[2rem] font-medium tracking-tight text-foreground sm:text-[2.35rem]">
        Library
      </h1>

      <nav aria-label="Library categories" className="grid gap-3 sm:grid-cols-2">
        {destinations.map((destination) => {
          const Icon = destination.icon;

          return (
            <Link
              key={destination.href}
              href={destination.href}
              prefetch={false}
              className="relative flex min-h-16 items-center gap-3 rounded-full bg-white/[0.08] p-2 pe-4 transition-[transform,background-color] duration-150 hover:bg-white/[0.12] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/[0.14] text-foreground">
                <Icon className="size-5" weight="fill" />
              </span>
              <span className="text-sm font-medium text-foreground">{destination.label}</span>
              <ReadingLinkStatus label={`Loading ${destination.label}`} />
            </Link>
          );
        })}
      </nav>
    </section>
  );
}
