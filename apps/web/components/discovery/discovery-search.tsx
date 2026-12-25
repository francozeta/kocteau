"use client";
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useIsPresent } from "motion/react";
import EntityCoverImage from "@/components/music/entity-cover-image";
import DiscoveryEmptyState from "@/components/discovery/discovery-empty-state";
import { KocteauSearchIcon } from "@/components/icons/kocteau-icons";
import { Input } from "@/components/ui/input";
import { XIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import type { KocteauSearchResult } from "@/hooks/use-kocteau-search";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePortalTarget } from "@/hooks/use-portal-target";
import { cn } from "@/lib/utils";
import type { SearchScope } from "@/lib/search-types";
import { getDiscoverySearchResultLabels } from "@/lib/discovery/search-results";

type DiscoverySearchProps = {
  actions?: ReactNode;
  scope: SearchScope;
  query: string;
  results: KocteauSearchResult[];
  isSearching: boolean;
  onQueryChange: (query: string) => void;
  onSubmit: () => boolean;
  onSelect: (result: KocteauSearchResult) => boolean;
  onRetry: () => void;
  onFocusChange?: (focused: boolean) => void;
  hasError: boolean;
  mobile?: boolean;
  mobileSelected: boolean;
  mobileSelectedSearching: boolean;
  onCloseMobileSearch: (restoreFocus?: boolean) => void;
};

export default function DiscoverySearch({
  actions,
  scope,
  query,
  results,
  isSearching,
  onQueryChange,
  onSubmit,
  onSelect,
  onRetry,
  onFocusChange,
  hasError,
  mobile = false,
  mobileSelected,
  mobileSelectedSearching,
  onCloseMobileSearch,
}: DiscoverySearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const searchLabel =
    scope === "all"
      ? "Search a song, album, or artist"
      : `Search ${scope === "track" ? "songs" : `${scope}s`}`;
  const [isFocused, setIsFocused] = useState(Boolean(query));
  const isMobileViewport = useIsMobile();
  const present = useIsPresent();
  const filterPortalTarget = usePortalTarget("#mobile-search-filters");
  const inputPortalTarget = usePortalTarget(
    mobile ? mobileSelected ? "#mobile-selected-search-field" : "#mobile-search-field" : "[data-kocteau-search-header-slot]",
  );
  const resultsPortalTarget = usePortalTarget(
    "[data-kocteau-search-results-surface]",
  );
  const mobileActionsTarget = usePortalTarget("#mobile-search-dock");
  const desktopActionsTarget = usePortalTarget(
    "[data-kocteau-search-desktop-actions-slot]",
  );
  const hasQuery = query.trim().length >= 2;
  const isActiveViewport = mobile === isMobileViewport;
  const showResults = isActiveViewport && hasQuery;
  const showClose = mobile ? query.length > 0 : isFocused || query.length > 0;
  const resultListId = mobile
    ? "mobile-discovery-seed-results"
    : "discovery-seed-results";
  const inputId = mobile
    ? "mobile-discovery-seed-search"
    : "discovery-seed-search";

  useEffect(() => () => onFocusChange?.(false), [onFocusChange]);
  if (!present) return null;

  const closeSearch = (restoreFocus = true) => {
    onQueryChange("");
    inputRef.current?.blur();
    setIsFocused(false);
    onFocusChange?.(false);
    if (mobileSelected) {
      onCloseMobileSearch(restoreFocus);
      return;
    }
    if (restoreFocus) {
      requestAnimationFrame(() =>
        (mobile
          ? inputRef.current
          : document.querySelector<HTMLElement>("[data-discovery-focus]"))?.focus({ preventScroll: true }),
      );
    }
  };

  const submitSearch = () => {
    if (!onSubmit()) {
      return;
    }

    inputRef.current?.blur();
    setIsFocused(false);
    onFocusChange?.(false);
  };

  const resultList = showResults ? (
    <div
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          closeSearch();
        }
      }}
      className={cn(
        "absolute inset-0 z-40 overflow-y-auto overscroll-contain",
        mobile
          ? "bg-[var(--kocteau-shell)] px-3 pb-[calc(env(safe-area-inset-bottom)+4.75rem)] pt-1 sm:px-6"
          : "bg-[var(--kocteau-shell)] px-28 pb-8 pt-1 md:max-lg:pl-6",
      )}
    >
      <div
        id={resultListId}
        className={cn(
          "mx-auto w-full max-w-2xl",
          mobile && !isSearching && results.length === 0 && "flex min-h-full flex-col justify-center",
        )}
      >
        {!hasQuery ? null : isSearching && results.length === 0 ? (
          <div
            aria-busy="true"
            aria-label="Searching the catalog"
            className="grid gap-1"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="grid min-h-16 grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-3 px-2 py-1.5"
              >
                <Skeleton className="size-[3.25rem] rounded-[0.45rem] bg-muted-foreground/[0.1]" />
                <div className="space-y-2">
                  <Skeleton className="h-3 w-[min(14rem,62%)] rounded-full bg-muted-foreground/[0.12]" />
                  <Skeleton className="h-2.5 w-[min(9rem,42%)] rounded-full bg-muted-foreground/[0.08]" />
                </div>
              </div>
            ))}
          </div>
        ) : results.length > 0 ? (
          <div className="grid gap-1">
            {results.map((result) => {
              const labels = getDiscoverySearchResultLabels(result);

              return (
                <button
                  type="button"
                  key={`${result.provider}:${result.type}:${result.provider_id}`}
                  aria-label={labels.accessibleName}
                  onClick={() => {
                    if (onSelect(result)) closeSearch(false);
                  }}
                  className="grid min-h-16 min-w-0 grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-3 rounded-[0.75rem] px-2 py-1.5 text-left outline-none transition-colors duration-150 hover:bg-foreground/[0.055] focus-visible:ring-2 focus-visible:ring-ring/55"
                >
                  <EntityCoverImage
                    src={result.cover_url}
                    alt=""
                    sizes="52px"
                    quality={70}
                    variant="thumbnail"
                    className={cn(
                      "size-[3.25rem] bg-[var(--kocteau-surface-control)]",
                      result.type === "artist"
                        ? "rounded-full"
                        : "rounded-[0.45rem]",
                    )}
                    iconClassName="size-3.5"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-pixel text-[13px] font-medium text-foreground/92">
                      {result.title}
                    </span>
                    <span className="mt-1 block truncate text-[12px] text-muted-foreground/70">
                      {labels.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : mobile ? (
          <DiscoveryEmptyState
            kind={hasError ? "error" : "no-results"}
            label={hasError ? "Search couldn’t load." : "No matches. Try another name."}
            labelId={`${resultListId}-error`}
          >
            {hasError ? (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-11 rounded-full bg-[var(--kocteau-surface-control)] px-4 text-foreground hover:bg-[var(--kocteau-surface-control-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Retry search
              </button>
            ) : null}
          </DiscoveryEmptyState>
        ) : (
          <div className="px-3 py-4 text-xs text-muted-foreground">
            <p id={`${resultListId}-error`}>
              {hasError
                ? "Search couldn’t load. Your canvas is still here."
                : "No matches. Try another name."}
            </p>
            {hasError ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-2 min-h-11 rounded-lg px-3 text-foreground hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Retry search
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  ) : null;
  const portaledResultList =
    resultList && resultsPortalTarget
      ? createPortal(resultList, resultsPortalTarget)
      : null;

  if (!isActiveViewport || !inputPortalTarget) {
    return portaledResultList;
  }

  const searchForm = (
    <form
      className={cn(
        "grid h-full w-full min-w-0 items-center transition-[grid-template-columns,gap] duration-200 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
        showClose
          ? mobile
            ? "grid-cols-[minmax(0,1fr)_2.75rem] gap-0"
            : "grid-cols-[minmax(0,1fr)_2.5rem] gap-0"
          : "grid-cols-[minmax(0,1fr)_0fr] gap-0",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        submitSearch();
      }}
      role="search"
    >
      <div className={cn("relative min-w-0", mobile && "group/search-field")}>
        <label htmlFor={inputId} className="sr-only">
          {searchLabel}
        </label>
        <KocteauSearchIcon className={cn(
          "pointer-events-none absolute left-3.5 top-1/2 z-10 size-[1.05rem] -translate-y-1/2 text-muted-foreground/62",
          mobile && "left-[1.15rem] size-5 text-foreground/75 transition-colors group-focus-within/search-field:text-foreground",
        )} />
        <Input
          ref={inputRef}
          id={inputId}
          name="q"
          data-global-search-input={mobileSelected && !mobileSelectedSearching ? undefined : "true"}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onFocus={() => {
            setIsFocused(true);
            onFocusChange?.(true);
          }}
          onBlur={() => {
            if (mobile && !query) setIsFocused(false);
          }}
          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key === "ArrowDown" && showResults) {
              event.preventDefault();
              document
                .getElementById(resultListId)
                ?.querySelector<HTMLButtonElement>("button")
                ?.focus();
              return;
            }
            if (event.key !== "Escape") return;

            event.preventDefault();
            closeSearch();
          }}
          placeholder={scope === "all" ? "Search music…" : `${searchLabel}…`}
          autoComplete="off"
          maxLength={80}
          aria-describedby={hasError ? `${resultListId}-error` : undefined}
          aria-expanded={showResults}
          aria-controls={resultListId}
          className={cn(
            "h-11 rounded-full border-0 bg-transparent pl-10 pr-4 text-base shadow-none placeholder:text-muted-foreground/58 focus-visible:border-transparent focus-visible:ring-0 md:h-10 md:text-[14px]",
            mobile && "h-[45px] border-0 bg-transparent pl-[2.9rem] pr-3 text-[16px] font-medium text-foreground shadow-none placeholder:text-muted-foreground/75 focus-visible:ring-0 focus-visible:border-transparent",
          )}
        />
        <span className="sr-only" role="status" aria-live="polite">
          {hasError
            ? "Search couldn’t load. Retry search to try again."
            : hasQuery && (!isSearching || results.length > 0)
              ? `${results.length} search results available.`
              : ""}
        </span>
      </div>

      <div className="overflow-hidden">
        <button
          type="button"
          aria-label={mobile ? "Clear search" : "Close search"}
          aria-hidden={!showClose}
          tabIndex={showClose ? 0 : -1}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => {
            if (mobile) {
              onQueryChange("");
              inputRef.current?.focus();
            } else {
              closeSearch();
            }
          }}
          className={cn(
            "group flex size-11 items-center justify-center rounded-full text-foreground transition-[opacity,scale] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 md:size-10",
            showClose
              ? "scale-100 opacity-100"
              : "pointer-events-none scale-95 opacity-0",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "flex size-7 items-center justify-center rounded-full bg-[var(--kocteau-surface-control)] transition-colors duration-150 group-hover:bg-[var(--kocteau-surface-control-hover)]",
              mobile && "size-8 bg-[var(--kocteau-dock-tab-active)] group-hover:bg-[var(--kocteau-dock-tab-hover)]",
            )}
          >
            <XIcon className="size-4" />
          </span>
        </button>
      </div>
    </form>
  );

  const showActions = Boolean(actions) && !query && (mobile ? !mobileSelectedSearching : !isFocused);

  return (
    <>
      {createPortal(searchForm, inputPortalTarget)}
      {mobile && filterPortalTarget
        ? createPortal(<div data-discovery-mobile-filters />, filterPortalTarget)
        : null}
      {mobile && showActions && mobileActionsTarget
        ? createPortal(actions, mobileActionsTarget)
        : null}
      {portaledResultList}
      {!mobile && showActions && desktopActionsTarget
        ? createPortal(actions, desktopActionsTarget)
        : null}
    </>
  );
}
