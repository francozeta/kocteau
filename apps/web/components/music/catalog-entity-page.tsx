import AlbumHeaderBridge from "@/components/music/album-header-bridge";
import EntityCoverImage from "@/components/music/entity-cover-image";
import TrackTile from "@/components/music/track-tile";
import PrefetchLink from "@/components/shared/prefetch-link";
import { buildEntityCanonicalPath } from "@/lib/seo-routes";
import { cn } from "@/lib/utils";

export type CatalogShelfItem = {
  provider: "deezer";
  providerId: string;
  type: "track" | "album";
  title: string;
  artistName: string | null;
  coverUrl: string | null;
  entityId?: string | null;
};

type CatalogEntityPageProps = {
  kind: "Album" | "Artist";
  albumPath?: string;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  details?: Array<string | null | undefined>;
  context?: string | null;
  shelves: Array<{
    title: string;
    items: CatalogShelfItem[];
  }>;
};

function shelfItemPath(item: CatalogShelfItem) {
  return buildEntityCanonicalPath({
    id: item.entityId,
    provider: item.provider,
    provider_id: item.providerId,
    type: item.type,
    title: item.title,
    artist_name: item.artistName,
  });
}

function AlbumTrackList({
  items,
  albumArtist,
}: {
  items: CatalogShelfItem[];
  albumArtist?: string | null;
}) {
  return (
    <ol role="list">
      {items.map((item, index) => {
        const artist = item.artistName && item.artistName !== albumArtist
          ? item.artistName
          : null;

        return (
          <li
            key={`${item.type}:${item.providerId}`}
            className="relative after:pointer-events-none after:absolute after:right-0 after:left-9 after:bottom-0 after:h-px after:bg-foreground/[0.075] last:after:hidden"
          >
            <PrefetchLink
              href={shelfItemPath(item)}
              className="-mx-2 grid min-h-12 grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-3 rounded-md px-2 py-3 outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-accent/60 motion-safe:transition-colors motion-safe:duration-150"
            >
              <span aria-hidden="true" className="text-right text-xs tabular-nums text-muted-foreground">
                {index + 1}
              </span>
              <span className="min-w-0">
                <span className="block wrap-break-word text-[0.9375rem] font-medium leading-snug text-foreground">
                  {item.title}
                </span>
                {artist ? (
                  <span className="mt-0.5 block wrap-break-word text-xs text-muted-foreground">
                    {artist}
                  </span>
                ) : null}
              </span>
            </PrefetchLink>
          </li>
        );
      })}
    </ol>
  );
}

export default function CatalogEntityPage({
  kind,
  albumPath,
  title,
  subtitle,
  imageUrl,
  details = [],
  context,
  shelves,
}: CatalogEntityPageProps) {
  const visibleDetails = details.filter(Boolean);
  const isAlbum = kind === "Album";

  return (
    <section
      className={cn(
        "w-full pb-12",
        isAlbum ? "max-w-3xl space-y-8 pt-4 sm:space-y-10 sm:pt-5" : "max-w-6xl space-y-12 sm:space-y-14",
      )}
    >
      <header
        className={cn(
          "grid",
          isAlbum
            ? "relative justify-items-center gap-5 text-center sm:grid-cols-[14rem_minmax(0,1fr)] sm:justify-items-stretch sm:items-end sm:gap-7 sm:text-left"
            : "gap-6 border-b border-border/16 pb-8 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-end sm:gap-8",
        )}
      >
        <EntityCoverImage
          src={imageUrl}
          alt={title}
          sizes={isAlbum ? "(min-width: 640px) 224px, (min-width: 353px) 240px, 68vw" : "(min-width: 640px) 176px, 144px"}
          variant="hero"
          priority
          className={
            kind === "Artist"
              ? "aspect-square w-36 rounded-full border border-border/18 bg-muted/16 sm:w-44"
              : "aspect-square w-[min(68vw,15rem)] rounded-xl border border-border/18 bg-muted/16 sm:w-56"
          }
          iconClassName="size-8"
        />

        <div className={cn("min-w-0", isAlbum ? "w-full space-y-2 sm:space-y-3" : "space-y-3")}>
          <div className="space-y-1.5">
            <h1
              className={cn(
                "text-balance font-pixel font-medium tracking-[-0.035em] text-foreground",
                isAlbum ? "wrap-break-word text-[clamp(1.625rem,4.8vw,3rem)] leading-[1.08]" : "text-[clamp(1.9rem,5vw,3.6rem)] leading-[0.98]",
              )}
            >
              {title}
            </h1>
            {subtitle ? (
              <p className={cn("text-muted-foreground", isAlbum ? "wrap-break-word text-base" : "text-sm sm:text-base")}>
                {subtitle}
              </p>
            ) : null}
          </div>

          {visibleDetails.length > 0 ? (
            <p
              className={cn(
                "flex flex-wrap items-center gap-x-2 text-xs",
                isAlbum ? "justify-center gap-y-1 text-muted-foreground sm:justify-start" : "text-muted-foreground/72",
              )}
            >
              {visibleDetails.map((detail, index) => (
                <span key={`${detail}-${index}`} className={cn("inline-flex items-center gap-2", isAlbum && "min-w-0 wrap-break-word")}>
                  {index > 0 ? <span aria-hidden="true">·</span> : null}
                  {detail}
                </span>
              ))}
            </p>
          ) : null}

          {context ? (
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              {context}
            </p>
          ) : null}
        </div>
        {isAlbum && albumPath ? <AlbumHeaderBridge path={albumPath} title={title} /> : null}
      </header>

      {shelves.map((shelf) =>
        shelf.items.length > 0 ? (
          <section key={shelf.title} className={isAlbum ? "space-y-2" : "space-y-4"}>
            <h2 className={isAlbum ? "sr-only" : "font-pixel text-[1rem] font-semibold tracking-[-0.015em] text-foreground/92"}>
              {shelf.title}
            </h2>
            {isAlbum ? (
              <AlbumTrackList items={shelf.items} albumArtist={subtitle} />
            ) : (
              <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
                {shelf.items.map((item) => (
                  <TrackTile
                    key={`${item.type}:${item.providerId}`}
                    title={item.title}
                    artistName={item.artistName}
                    coverUrl={item.coverUrl}
                    href={shelfItemPath(item)}
                    sizes="(min-width: 1280px) 150px, (min-width: 640px) 24vw, 44vw"
                  />
                ))}
              </div>
            )}
          </section>
        ) : null,
      )}
    </section>
  );
}
