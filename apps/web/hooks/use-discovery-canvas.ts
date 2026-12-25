"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  candidatesFromGroups,
  createCanvasFrame,
  expandCanvasFrame,
  focusCanvasNode,
  recordDiscoveryVisit,
  type CanvasSession,
  type DiscoveryVisit,
} from "@/lib/discovery/canvas";
import {
  discoveryCanvasScope,
  discoveryMemoryKey,
  parseCanvasSnapshot,
  readCanvasSession,
  readDiscoveryMemory,
} from "@/lib/discovery/memory";
import { getDiscoverySeedPath, type DiscoverySeed } from "@/lib/discovery/seed";
import { frameVariation } from "@/lib/discovery/variation";
import { discoveryCandidateRequest } from "@/lib/discovery/candidate-request";
import { discoveryHistoryData, discoverySearchPath, matchDiscoverySessionToPath } from "@/lib/discovery/navigation";
import { readDiscoverySearchState } from "@/lib/discovery/search-state";
import {
  mergeTrackRecommendationGroups,
  type TrackRecommendationGroup,
} from "@/lib/recommendations/track-recommendation-ranking";

async function fetchCandidates(
  url: string,
  signal: AbortSignal,
) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Could not expand this branch.");
  return (await response.json()) as { groups: TrackRecommendationGroup[] };
}

export function useDiscoveryCanvas(
  seeds: DiscoverySeed[],
  initialSeed: DiscoverySeed | null,
  viewerId: string | null,
) {
  const queryClient = useQueryClient();
  const memoryKey = discoveryMemoryKey(viewerId);
  const scope = discoveryCanvasScope(viewerId);
  const [session, setSession] = useState<CanvasSession>(() => ({
    frames: [createCanvasFrame(seeds, initialSeed, "origin")],
    cursor: 0,
  }));
  const sessionRef = useRef(session);
  const backPending = useRef(false);
  const [memory, setMemory] = useState<DiscoveryVisit[]>([]);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<{
    frameId: string;
    done: string[];
    errors: string[];
  }>({ frameId: "", done: [], errors: [] });
  const frame = session.frames[session.cursor];
  const { id: frameId, focus, resolved } = frame;

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    if (!ready) return;
    const query = new URLSearchParams(window.location.search).get("q")?.trim();
    document.title = focus
      ? `Discover from ${focus.title} | Kocteau`
      : `Search${query ? `: ${query}` : ""} | Kocteau`;
  }, [focus, ready]);

  useEffect(() => {
    // Hydrate only after mount; storage is optional and never blocks discovery.
    const restore = () => {
      try {
        const historyEntry = window.history.state?.discovery;
        const stored =
          parseCanvasSnapshot(historyEntry, Date.now(), scope) ??
          readCanvasSession(
            sessionStorage.getItem(`${memoryKey}:session`),
            Date.now(),
            scope,
          );
        const matchingSession = matchDiscoverySessionToPath(
          stored,
          window.location.pathname,
        );
        if (matchingSession) setSession(matchingSession);
        setMemory(
          readDiscoveryMemory(localStorage.getItem(memoryKey), Date.now()),
        );
      } catch {
        /* Storage can be unavailable in private browsing. */
      }
      setReady(true);
    };
    const onPopState = (event: PopStateEvent) => {
      backPending.current = false;
      const entry = event.state?.discovery;
      const restored = parseCanvasSnapshot(entry, Date.now(), scope);
      const path = window.location.pathname;
      // Other routes belong to the app router, never reload them from discovery.
      if (!discoverySearchPath(path)) return;
      const matchingSession =
        matchDiscoverySessionToPath(restored, path) ??
        matchDiscoverySessionToPath(sessionRef.current, path);
      if (matchingSession) {
        setSession(matchingSession);
      } else if (path === "/search") {
        setSession({
          frames: [createCanvasFrame(seeds, null, crypto.randomUUID())],
          cursor: 0,
        });
      } else {
        window.location.reload();
      }
    };
    restore();
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [memoryKey, scope, seeds]);

  useEffect(() => {
    if (!ready || !discoverySearchPath(window.location.pathname)) return;
    const depth =
      window.history.state?.discovery?.scope === scope
        ? window.history.state.discovery.historyDepth
        : 0;
    window.history.replaceState(
      {
        ...discoveryHistoryData(window.history.state),
        discovery: { scope, session, historyDepth: depth, savedAt: Date.now() },
      },
      "",
    );
    try {
      sessionStorage.setItem(
        `${memoryKey}:session`,
        JSON.stringify({ savedAt: Date.now(), scope, session }),
      );
    } catch {
      /* Continue in memory when browser storage is full or disabled. */
    }
  }, [memoryKey, ready, scope, session]);

  // Memory changes less often than canvas frames; serialize only on actual change.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(memoryKey, JSON.stringify({ version: 2, visits: memory }));
    } catch {
      /* Continue in memory when browser storage is full or disabled. */
    }
  }, [memory, memoryKey, ready]);

  useEffect(() => {
    if (!ready || !focus || resolved) return;
    let active = true;
    const groups: TrackRecommendationGroup[][] = [];
    const done: string[] = [];
    const errors: string[] = [];
    const lanes = ["fast", "deep"] as const;
    const variation = frameVariation(frameId);
    const requests = lanes.map((lane) => discoveryCandidateRequest(focus, lane, variation));
    lanes.forEach((lane, index) => {
      void queryClient
        .fetchQuery({
          queryKey: requests[index].queryKey,
          queryFn: ({ signal }) =>
            fetchCandidates(requests[index].url, signal),
          staleTime: (lane === "fast" ? 5 : 10) * 60 * 1000,
          gcTime: 15 * 60 * 1000,
          // A retry restarts the entire provider fan-out and deadline. Keep
          // recovery explicit instead of silently repeating a failed lane.
          retry: 0,
        })
        .then((result) => {
          if (!active) return;
          groups[index] = result.groups;
          const candidates = candidatesFromGroups(
            mergeTrackRecommendationGroups(...groups),
          );
          setSession((current) =>
            expandCanvasFrame(current, frameId, candidates, memory, Date.now()),
          );
        })
        .catch(() => {
          if (active) errors.push(lane);
        })
        .finally(() => {
          if (!active) return;
          done.push(lane);
          setLoad({ frameId, done: [...done], errors: [...errors] });
          if (done.length === 2 && errors.length === 0) {
            setSession((current) => {
              const frame = current.frames[current.cursor];
              return frame.id === frameId
                ? {
                    ...current,
                    frames: current.frames.with(current.cursor, {
                      ...frame,
                      resolved: true,
                    }),
                  }
                : current;
            });
          }
        });
    });
    return () => {
      active = false;
      requests.forEach(({ queryKey }) => {
        void queryClient.cancelQueries({ queryKey, exact: true });
      });
    };
  }, [attempt, focus, frameId, memory, queryClient, ready, resolved]);

  const explore = (seed: DiscoverySeed, restart = false) => {
    if (!ready) return false;
    const current = sessionRef.current;
    const next = focusCanvasNode(current, seed, crypto.randomUUID(), restart);
    if (next === current) return true;
    const historyDepth =
      (window.history.state?.discovery?.historyDepth ?? 0) + 1;
    const now = Date.now();
    const path = getDiscoverySeedPath(seed);
    const previousSearch = readDiscoverySearchState(
      window.history.state?.discoverySearch, now, memoryKey,
      window.location.pathname + window.location.search,
    );
    window.history.pushState(
      {
        discovery: { scope, session: next, historyDepth, savedAt: now },
        discoverySearch: {
          account: memoryKey, path, savedAt: now,
          search: { query: "", scope: previousSearch?.scope ?? "all" },
        },
      },
      "",
      path,
    );
    sessionRef.current = next;
    setSession(next);
    setMemory(recordDiscoveryVisit(memory, seed, Date.now()));
    return true;
  };

  const back = () => {
    if (backPending.current) return;
    if ((window.history.state?.discovery?.historyDepth ?? 0) > 0) {
      backPending.current = true;
      window.history.back();
    } else if (session.cursor > 0) {
      const next = { ...session, cursor: session.cursor - 1 };
      const previous = next.frames[next.cursor].focus;
      const path = previous ? getDiscoverySeedPath(previous) : "/search";
      window.history.replaceState(
        { discovery: { scope, session: next, historyDepth: 0, savedAt: Date.now() } },
        "", path,
      );
      sessionRef.current = next;
      setSession(next);
    }
  };

  const restart = () => {
    setSession({
      frames: [createCanvasFrame(seeds, null, crypto.randomUUID())],
      cursor: 0,
    });
    window.history.replaceState(
      { discovery: null },
      "",
      "/search",
    );
  };

  const forget = () => {
    restart();
    setMemory([]);
    try {
      localStorage.removeItem(memoryKey);
      sessionStorage.removeItem(`${memoryKey}:session`);
    } catch {
      /* Optional storage. */
    }
  };

  return {
    frame,
    explore,
    back,
    forget,
    restart,
    canGoBack: session.cursor > 0,
    isExpanding: Boolean(
      ready &&
        focus &&
        !resolved &&
        (load.frameId !== frameId || load.done.length < 2),
    ),
    hasError: load.frameId === frameId && load.errors.length > 0,
    retry: () => {
      setLoad({ frameId: "", done: [], errors: [] });
      setAttempt((value) => value + 1);
    },
  };
}
