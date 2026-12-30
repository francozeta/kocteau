"use client";

import { useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import DiscoveryOrbit, {
  type DiscoveryOrbitItem,
} from "@/components/discovery/discovery-orbit";
import DiscoverySearch from "@/components/discovery/discovery-search";
import DiscoveryEmptyState from "@/components/discovery/discovery-empty-state";
import DiscoveryNavigation from "@/components/discovery/discovery-navigation";
import DiscoveryActions from "@/components/discovery/discovery-actions";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { LoaderCircle } from "@/components/ui/icons";
import { OPEN_SEARCH_LAUNCHER_SHORTCUT_EVENT } from "@/hooks/use-global-shortcuts";
import { useDiscoverySearchState } from "@/hooks/use-discovery-search-state";
import { useDiscoveryCanvas } from "@/hooks/use-discovery-canvas";
import {
  useKocteauSearch,
  type KocteauSearchResult,
} from "@/hooks/use-kocteau-search";
import { getDiscoveryEntityPath } from "@/lib/discovery/navigation";
import { selectDiscoverySearchResults } from "@/lib/discovery/search-results";
import { seedKey } from "@/lib/discovery/canvas";
import type { DiscoverySeed } from "@/lib/discovery/seed";
import type { StarterTrack } from "@/lib/starter";

type DiscoveryMapProps = {
  seeds?: StarterTrack[];
  initialQuery?: string;
  initialSeed?: DiscoverySeed | null;
  viewerId?: string | null;
  onNeedStarters?: () => void;
};

function toOrbitItem(
  seed: DiscoverySeed,
  reason = "Explore from here",
): DiscoveryOrbitItem {
  return {
    id: seedKey(seed),
    title: seed.title,
    artistName: seed.artist_name,
    coverUrl: seed.cover_url,
    type: seed.type,
    providerId: seed.provider_id,
    entityId: seed.entityId,
    artistProviderId: seed.artist_provider_id,
    routeLabel: "Find similar music",
    reason,
    href: getDiscoveryEntityPath({
      entityId: seed.entityId,
      providerId: seed.provider_id,
      type: seed.type,
      title: seed.title,
      artistName: seed.artist_name,
    }),
  };
}

export default function DiscoveryMap({
  seeds = [],
  initialQuery = "",
  initialSeed = null,
  viewerId = null,
  onNeedStarters,
}: DiscoveryMapProps) {
  const starterSeeds = useMemo(
    () =>
      seeds.map(
        (track): DiscoverySeed => ({
          id: track.id,
          entityId: null,
          provider_id: track.provider_id,
          type: "track",
          title: track.title,
          artist_name: track.artist_name,
          artist_provider_id: null,
          cover_url: track.cover_url,
        }),
      ),
    [seeds],
  );
  const canvas = useDiscoveryCanvas(starterSeeds, initialSeed, viewerId);
  const selectedSeed = canvas.frame.focus;
  useEffect(() => {
    // A restored root can already own its starter pool. Wait for history
    // hydration before treating the initial empty placeholder as a new root.
    if (canvas.ready && !selectedSeed && !canvas.frame.nodes.length) onNeedStarters?.();
  }, [canvas.ready, selectedSeed, canvas.frame.nodes.length, onNeedStarters]);
  const searchState = useDiscoverySearchState(initialQuery, viewerId);
  const {
    query: seedQuery,
    scope: searchScope,
    setQuery: setSeedQuery,
    setScope: setSearchScope,
  } = searchState;
  const [desktopSearchActive, setDesktopSearchActive] = useState(false);
  const [mobileSearchActive, setMobileSearchActive] = useState(false);
  const mobileSelectedSearching = Boolean(selectedSeed && (mobileSearchActive || seedQuery.length > 0));
  useEffect(() => {
    const close = () => setMobileSearchActive(false);
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, []);

  const openMobileSearch = () => {
    flushSync(() => setMobileSearchActive(true));
    const input = document.getElementById("mobile-discovery-seed-search");
    if (input) input.focus({ preventScroll: true });
    else requestAnimationFrame(() => document.getElementById("mobile-discovery-seed-search")?.focus({ preventScroll: true }));
  };
  const closeMobileSearch = (restoreFocus = true) => {
    document.getElementById("mobile-discovery-seed-search")?.blur();
    setSeedQuery("");
    setMobileSearchActive(false);
    if (restoreFocus) {
      requestAnimationFrame(() =>
        document.querySelector<HTMLButtonElement>("[data-global-search-trigger]")?.focus({ preventScroll: true }),
      );
    }
  };
  const seedSearch = useKocteauSearch({
    query: seedQuery,
    type: searchScope,
    enabled: searchState.ready && seedQuery.trim().length >= 2,
  });
  const seedResults = seedSearch.isPlaceholderData
    ? []
    : selectDiscoverySearchResults(seedSearch.data ?? [], seedQuery, searchScope);
  const orbitItems = useMemo(
    () => canvas.frame.nodes.map((node) => toOrbitItem(node.seed, node.reason)),
    [canvas.frame.nodes],
  );
  const orbitSeed = useMemo(
    () => (selectedSeed ? toOrbitItem(selectedSeed) : null),
    [selectedSeed],
  );

  const showSelections = !selectedSeed && orbitItems.length > 0 && !seedQuery.trim() && !mobileSearchActive;

  const chooseResult = (result: KocteauSearchResult) => {
    const accepted = canvas.explore(
      {
        id: `${result.type}:${result.provider_id}`,
        entityId: result.entity_id ?? null,
        provider_id: result.provider_id,
        type: result.type,
        title: result.title,
        artist_name: result.artist_name,
        artist_provider_id: result.artist_provider_id ?? null,
        cover_url: result.cover_url,
      },
      true,
    );
    if (!accepted) return false;
    setDesktopSearchActive(false);
    setMobileSearchActive(false);
    setSeedQuery("");
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>("[data-discovery-focus]")
        ?.focus({ preventScroll: true }),
    );
    return true;
  };
  const chooseFirst = () => {
    if (!seedResults[0]) return false;
    return chooseResult(seedResults[0]);
  };
  const selectCover = (item: DiscoveryOrbitItem) => {
    setDesktopSearchActive(false);
    setMobileSearchActive(false);
    canvas.explore({
      id: item.id,
      entityId: item.entityId,
      provider_id: item.providerId,
      type: item.type,
      title: item.title,
      artist_name: item.artistName,
      artist_provider_id: item.artistProviderId,
      cover_url: item.coverUrl,
    });
  };

  return (
    <section
      className="relative flex h-svh min-h-0 flex-col overflow-hidden bg-transparent md:h-[calc(100dvh-7rem)] lg:h-[calc(100dvh-8.25rem)]"
      aria-labelledby="discovery-map-title"
      data-kocteau-full-width
      data-kocteau-search-surface
    >
      <h2 id="discovery-map-title" className="sr-only">
        Music discovery canvas
      </h2>
      <div className="relative z-30 shrink-0 space-y-1 px-3 pt-[calc(env(safe-area-inset-top)+4rem)] md:hidden sm:px-6">
        {!selectedSeed ? (
          <div id="mobile-search-field" className="mx-auto h-[49px] w-full max-w-2xl rounded-full bg-[var(--kocteau-surface-control)] p-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring/70" />
        ) : null}
        {!selectedSeed || mobileSelectedSearching ? (
          <div id="mobile-search-filters" className="mx-auto min-h-11 w-full max-w-2xl" />
        ) : null}
      </div>
      <div
        className="kocteau-discovery-dither pointer-events-none absolute inset-0 z-0"
        aria-hidden="true"
      />

      {[false, true].map((mobile) => (
        <DiscoverySearch
          key={`${mobile}:${orbitSeed?.id ?? "root"}`}
          mobile={mobile}
          mobileSelected={mobile && Boolean(selectedSeed)}
          mobileSelectedSearching={mobile && mobileSelectedSearching}
          onCloseMobileSearch={closeMobileSearch}
          scope={searchScope}
          query={seedQuery}
          results={seedResults}
          isSearching={seedSearch.isFetching}
          hasError={seedSearch.isError}
          onRetry={() => { void seedSearch.refetch(); }}
          onQueryChange={(query) => {
            if (mobile && selectedSeed) setMobileSearchActive(true);
            setSeedQuery(query);
          }}
          onSelect={chooseResult}
          onSubmit={chooseFirst}
          onFocusChange={mobile ? undefined : setDesktopSearchActive}
          actions={
            selectedSeed && orbitSeed ? (
              <DiscoveryActions
                key={`${viewerId}:${seedKey(selectedSeed)}`}
                seed={selectedSeed}
                href={orbitSeed.href}
                viewerId={viewerId}
                mobile={mobile}
              />
            ) : null
          }
        />
      ))}

      <DiscoveryNavigation
        scope={searchScope}
        onScopeChange={(scope) => {
          setSearchScope(scope);
          window.dispatchEvent(
            new CustomEvent(OPEN_SEARCH_LAUNCHER_SHORTCUT_EVENT),
          );
        }}
        seed={selectedSeed}
        href={orbitSeed?.href}
        pending={canvas.isExpanding}
        searchActive={desktopSearchActive || Boolean(seedQuery.trim())}
        mobileSelectedSearching={mobileSelectedSearching}
        onOpenMobileSearch={openMobileSearch}
        onCloseMobileSearch={closeMobileSearch}
        canGoBack={canvas.canGoBack}
        onBack={() => {
          setDesktopSearchActive(false);
          setMobileSearchActive(false);
          canvas.back();
        }}
        onRestart={() => {
          setDesktopSearchActive(false);
          setMobileSearchActive(false);
          setSeedQuery("");
          canvas.restart();
        }}
        onForget={() => {
          setDesktopSearchActive(false);
          setMobileSearchActive(false);
          setSeedQuery("");
          canvas.forget();
        }}
      />

      <div className="relative z-10 min-h-0 flex-1 overflow-hidden">
        <div
          data-kocteau-search-results-surface
          className="pointer-events-none absolute inset-0 z-30 [&>*]:pointer-events-auto"
        />
        <div
          className={showSelections ? "h-full pb-[calc(env(safe-area-inset-bottom)+2rem)] md:pb-0 md:[@media(max-height:740px)]:pb-12" : "h-full"}
          inert={seedQuery.trim().length >= 2}
        >
          <DiscoveryOrbit
            seed={orbitSeed}
            items={orbitItems}
            centerSeed={Boolean(orbitSeed)}
            onSelect={selectCover}
          />
        </div>
        {showSelections ? (
          <div className="pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] left-4 z-20 space-y-1 text-xs text-muted-foreground md:bottom-5 md:left-6">
            <p className="md:hidden">Swipe to browse · Tap to explore</p>
            <div className="hidden items-center gap-4 md:flex">
              <KbdGroup><Kbd>←</Kbd><Kbd>→</Kbd> Browse</KbdGroup>
              <KbdGroup><Kbd>Enter</Kbd> Explore</KbdGroup>
              <KbdGroup><Kbd>/</Kbd> Search</KbdGroup>
            </div>
          </div>
        ) : null}
        {!orbitItems.length && !selectedSeed && seedQuery.trim().length < 2 ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] flex items-center justify-center md:hidden">
            <DiscoveryEmptyState kind="idle" label="Search for music to start exploring." />
          </div>
        ) : null}
      </div>

      {selectedSeed && canvas.isExpanding && !mobileSelectedSearching && !desktopSearchActive && !seedQuery.trim() ? (
        <div
          data-discovery-pending
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+7.25rem)] left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-[var(--kocteau-surface-control)] px-3 py-2 text-xs text-muted-foreground shadow-[var(--kocteau-dock-shadow)] md:bottom-5"
        >
          <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" />
          Finding related music…
        </div>
      ) : null}
      {selectedSeed && canvas.frame.resolved && orbitItems.length === 0 && !seedQuery.trim() && !mobileSelectedSearching && !desktopSearchActive ? (
        <p role="status" className="pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+7.25rem)] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap text-xs text-muted-foreground md:bottom-5">
          No related music found.
        </p>
      ) : null}
      {canvas.hasError && !mobileSelectedSearching && !desktopSearchActive && !seedQuery.trim() ? (
        <button
          type="button"
          onClick={canvas.retry}
          className="absolute bottom-28 left-1/2 z-20 min-h-11 -translate-x-1/2 rounded-full bg-[var(--kocteau-surface-control)] px-4 text-xs text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:bottom-5"
        >
          Some paths couldn’t load. Retry
        </button>
      ) : null}
      {!orbitItems.length && !selectedSeed && seedQuery.trim().length < 2 ? (
        <p className="pointer-events-none absolute inset-x-6 top-1/2 hidden text-center text-sm text-muted-foreground md:block">
          Search for music to start exploring.
        </p>
      ) : null}
    </section>
  );
}
