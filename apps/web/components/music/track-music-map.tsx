"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import TrackMoreToHear from "./track-more-to-hear";
import type { getTrackMusicMap, TrackRecommendationGroup } from "@/lib/queries/track-recommendations";

export default function TrackMusicMap({ initialGroups, path, canExpand }: {
  initialGroups: TrackRecommendationGroup[];
  path: string;
  canExpand: boolean;
}) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof getTrackMusicMap>>>();
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!canExpand) return;
    const restore = (event: PopStateEvent) => {
      setExpanded(event.state?.kocteauMusicMap === path);
      setFailed(false);
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [canExpand, path]);

  async function expand() {
    const currentUrl = window.location.href;
    setPending(true);
    try {
      const response = await fetch("/api" + path + "/music-map", {
        headers: { "X-Kocteau-Music-Map": "1" },
      });
      if (!response.ok) throw new Error("Music map request failed");

      const next: Awaited<ReturnType<typeof getTrackMusicMap>> = await response.json();
      if (window.location.href !== currentUrl) return;
      if (!expanded) {
        const url = new URL(window.location.href);
        url.searchParams.set("musicMap", "full");
        url.hash = "music-map";
        window.history.pushState({ kocteauMusicMap: path }, "", url);
        document.getElementById("music-map")?.focus();
      }
      setResult(next);
      setExpanded(true);
      setFailed(false);
    } catch {
      if (window.location.href === currentUrl) setFailed(true);
    } finally {
      setPending(false);
    }
  }

  const current = expanded ? result : undefined;
  const retry = failed || current?.providerFailed;

  return (
    <>
      <TrackMoreToHear groups={current?.groups ?? initialGroups} />
      {canExpand && (!current || retry) ? (
        <Button type="button" variant="ghost" className="min-h-10" onClick={expand} disabled={pending}>
          {pending ? "Loading recommendations…" : retry ? "Retry recommendations" : "Explore more tracks"}
        </Button>
      ) : current?.groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">No more tracks found.</p>
      ) : null}
    </>
  );
}
