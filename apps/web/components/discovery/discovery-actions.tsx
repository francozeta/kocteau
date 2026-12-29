"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KocteauBookmarkIcon, ReviewGlyphIcon } from "@/components/icons/kocteau-icons";
import PrefetchLink from "@/components/shared/prefetch-link";
import { Spinner } from "@/components/ui/spinner";
import { openTrackReviewComposer } from "@/hooks/use-global-shortcuts";
import type { DiscoverySeed } from "@/lib/discovery/seed";
import {
  toastActionError,
  toastActionSuccess,
  toastAuthRequired,
} from "@/lib/feedback";
import {
  entityLibraryKeys,
  mutateEntityLibraryItem,
  setEntityLibraryState,
} from "@/queries/entity-library";
import type { EntityLibraryState } from "@/lib/library/entity-library";
import { fetchJson } from "@/queries/http";
import { cn } from "@/lib/utils";

const primaryActionClassName =
  "group flex h-10 min-w-20 items-center justify-center rounded-full text-xs font-medium text-background transition-transform duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-black";

const mobileActionClassName =
  "group flex min-h-11 min-w-0 flex-1 items-center rounded-full text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default";
const mobileActionSurfaceClassName =
  "block min-h-9 min-w-0 w-full truncate rounded-full px-2 py-2 text-center leading-5 transition-colors duration-150 max-[350px]:px-1.5";

export default function DiscoveryActions({
  seed,
  href,
  viewerId,
  mobile = false,
}: {
  seed: DiscoverySeed;
  href: string;
  viewerId: string | null;
  mobile?: boolean;
}) {
  const queryClient = useQueryClient();
  const savedKey = ["discovery-library", viewerId, seed.provider_id] as const;
  const savedState = useQuery({
    queryKey: savedKey,
    queryFn: () =>
      fetchJson<{ saved: boolean }>(
        `/api/entities/library?providerId=${encodeURIComponent(seed.provider_id)}`,
      ),
    enabled: Boolean(viewerId) && seed.type === "track",
    staleTime: 60_000,
  });
  const save = useMutation({
    mutationFn: mutateEntityLibraryItem,
    onSuccess: (result) => {
      queryClient.setQueryData(savedKey, { saved: true });
      setEntityLibraryState(
        queryClient,
        result.entityId,
        result.itemType,
        result.active,
      );
      toastActionSuccess("Added to library");
    },
    onError: (error) =>
      toastActionError(error, "We could not save this song. Try again."),
  });
  const cachedState = seed.entityId
    ? queryClient.getQueryData<EntityLibraryState>(
        entityLibraryKeys.state(seed.entityId),
      )?.library
    : false;
  const saved = save.isSuccess || (savedState.data?.saved ?? cachedState);
  const checkingSavedState = Boolean(viewerId) && savedState.isPending;
  const selection = {
    provider: "deezer" as const,
    provider_id: seed.provider_id,
    type: "track" as const,
    title: seed.title,
    artist_name: seed.artist_name,
    cover_url: seed.cover_url,
    deezer_url: `https://www.deezer.com/track/${seed.provider_id}`,
    entity_id: seed.entityId,
  };
  const saveSong = () => {
    if (!viewerId) {
      toastAuthRequired("library");
      return;
    }
    save.mutate({
      entity: { ...selection, id: seed.entityId },
      itemType: "library",
      active: true,
      source: "search:canvas",
    });
  };

  if (seed.type === "track") {
    const saveLabel = save.isPending
      ? "Saving to library"
      : checkingSavedState
        ? "Checking library"
        : saved
          ? "Saved to library"
          : "Save to library";
    const iconAction = cn(
      "flex h-11 min-w-11 items-center justify-center rounded-full transition-[background-color,color,transform] duration-150 motion-reduce:transition-none active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
      mobile ? "flex-1" : "w-11",
    );
    return (
      <div
        role="group"
        aria-label={`Actions for ${seed.title}`}
        className={cn(
          "flex min-w-0 items-center gap-1",
          mobile
            ? "flex-1"
            : "gap-0.5 rounded-full bg-[var(--kocteau-surface-control)] p-0.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.045)]",
        )}
      >
        <button
          type="button"
          aria-label="Review"
          title="Write a review"
          onClick={() => openTrackReviewComposer(selection)}
          className={cn(iconAction, "group")}
        >
          <span className="flex h-9 w-full items-center justify-center rounded-full bg-foreground text-background transition-colors group-hover:bg-foreground/90">
            <ReviewGlyphIcon className="size-[1.3rem]" weight="regular" />
          </span>
        </button>
        <button
          type="button"
          aria-label={saveLabel}
          title={saveLabel}
          aria-busy={save.isPending || checkingSavedState}
          disabled={save.isPending || checkingSavedState || Boolean(saved)}
          onClick={saveSong}
          className={cn(
            iconAction,
            "text-foreground/75 hover:bg-[var(--kocteau-dock-tab-hover)] hover:text-foreground disabled:cursor-default",
            saved && "text-foreground",
          )}
        >
          {save.isPending || checkingSavedState ? (
            <Spinner className="size-[1.15rem]" />
          ) : (
            <KocteauBookmarkIcon
              className="size-[1.2rem]"
              weight={saved ? "fill" : "regular"}
            />
          )}
        </button>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={`Actions for ${seed.title}`}
      className={mobile ? "flex min-w-0 flex-1 items-center gap-1.5" : "flex min-w-0 items-center gap-2"}
    >
      <PrefetchLink href={href} className={mobile ? mobileActionClassName : primaryActionClassName}>
        <span
          className={mobile
            ? `${mobileActionSurfaceClassName} bg-foreground text-background`
            : "flex h-8 min-w-20 items-center justify-center rounded-full bg-foreground px-3 transition-colors duration-150 group-hover:bg-foreground/90"}
        >
          Open {seed.type}
        </span>
      </PrefetchLink>
    </div>
  );
}
