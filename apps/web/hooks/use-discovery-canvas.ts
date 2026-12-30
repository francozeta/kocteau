"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  candidatesFromGroups,
  createCanvasFrame,
  expandCanvasFrame,
  fillEmptyStarterFrames,
  focusCanvasNode,
  recordDiscoveryVisit,
  PATH_LIMIT,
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
} from "@/lib/recommendations/track-recommendation-ranking";

import {
  createDiscoveryLanes,
  discoveryLaneStatus,
  pendingDiscoveryLanes,
  retryDiscoveryLanes,
  settleDiscoveryLane,
  type DiscoveryLanes,
  type LaneResult,
} from "@/lib/discovery/lane-state";

async function fetchCandidates(
  url: string,
  signal: AbortSignal,
) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Could not expand this branch.");
  return (await response.json()) as LaneResult;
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
  // Reconcile only empty root frames, including one restored while a
  // late gallery response and a native Back/Forward event race.
  const filledSession = fillEmptyStarterFrames(session, seeds);
  if (filledSession !== session) setSession(filledSession);
  const sessionRef = useRef(session);
  // A push or exact history restoration already persisted this immutable
  // session. Do not rewrite it from the passive persistence effect.
  const historySessionRef = useRef<CanvasSession | null>(null);
  const backPending = useRef(false);
  const [memory, setMemory] = useState<DiscoveryVisit[]>([]);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Keep completed lanes and usable partial pools across explicit retries and
  // same-session history. Query caching alone cannot represent frame readiness.
  const laneFrames = useRef(new Map<string, DiscoveryLanes>());
  const [load, setLoad] = useState<{
    key: string;
    pending: boolean;
    incomplete: boolean;
  }>({ key: "", pending: true, incomplete: false });
  const frame = session.frames[session.cursor];
  const { id: frameId, focus, resolved } = frame;
  const frameKey = `${scope}:${frameId}`;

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
        const historySession = parseCanvasSnapshot(historyEntry, Date.now(), scope);
        const stored =
          historySession ??
          readCanvasSession(
            sessionStorage.getItem(`${memoryKey}:session`),
            Date.now(),
            scope,
          );
        const matchingSession = matchDiscoverySessionToPath(
          stored,
          window.location.pathname,
        );
        if (matchingSession) {
          historySessionRef.current = matchingSession === historySession ? matchingSession : null;
          setSession(matchingSession);
        }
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
        historySessionRef.current = matchingSession === restored ? matchingSession : null;
        setSession(matchingSession);
      } else if (path === "/search") {
        historySessionRef.current = null;
        setSession({
          frames: [createCanvasFrame([], null, crypto.randomUUID())],
          cursor: 0,
        });
      } else {
        window.location.reload();
      }
    };
    restore();
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [memoryKey, scope]);

  useEffect(() => {
    if (!ready || !discoverySearchPath(window.location.pathname)) return;
    const entry = window.history.state?.discovery;
    const depth = entry?.scope === scope ? entry.historyDepth : 0;
    if (
      historySessionRef.current !== session ||
      entry?.scope !== scope ||
      entry.session?.frames?.[entry.session.cursor]?.id !== frameId
    ) {
      window.history.replaceState(
        {
          ...discoveryHistoryData(window.history.state),
          discovery: { scope, session, historyDepth: depth, savedAt: Date.now() },
        },
        "",
      );
      historySessionRef.current = session;
    }
    try {
      sessionStorage.setItem(
        `${memoryKey}:session`,
        JSON.stringify({ savedAt: Date.now(), scope, session }),
      );
    } catch {
      /* Continue in memory when browser storage is full or disabled. */
    }
  }, [frameId, memoryKey, ready, scope, session]);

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
    let lanes = laneFrames.current.get(frameKey) ?? createDiscoveryLanes();
    laneFrames.current.delete(frameKey);
    laneFrames.current.set(frameKey, lanes);
    if (laneFrames.current.size > PATH_LIMIT) {
      const oldest = laneFrames.current.keys().next().value;
      if (oldest !== undefined) laneFrames.current.delete(oldest);
    }
    const variation = frameVariation(frameId);
    const requests = pendingDiscoveryLanes(lanes).map((lane) => ({
      lane,
      ...discoveryCandidateRequest(focus, lane, variation),
    }));
    const updateLoad = () => {
      const status = discoveryLaneStatus(lanes);
      setLoad({ key: frameKey, ...status });
      if (status.resolved) {
        setSession((current) => {
          const frame = current.frames[current.cursor];
          return frame.id === frameId
            ? {
                ...current,
                frames: current.frames.with(current.cursor, { ...frame, resolved: true }),
              }
            : current;
        });
      }
    };
    updateLoad();
    requests.forEach(({ lane, queryKey, url }) => {
      void queryClient
        .fetchQuery({
          queryKey,
          queryFn: ({ signal }) => fetchCandidates(url, signal),
          // A degraded HTTP 200 is useful, not a fresh complete pool.
          staleTime: (query) => query.state.data?.partial ? 0 : (lane === "fast" ? 5 : 10) * 60 * 1000,
          gcTime: 15 * 60 * 1000,
          retry: 0,
        })
        .then((result) => {
          if (!active) return;
          lanes = settleDiscoveryLane(lanes, lane, result);
          laneFrames.current.set(frameKey, lanes);
          const candidates = candidatesFromGroups(
            mergeTrackRecommendationGroups(lanes.fast.groups, lanes.deep.groups),
          );
          setSession((current) =>
            expandCanvasFrame(current, frameId, candidates, memory, Date.now()),
          );
        })
        .catch(() => {
          if (!active) return;
          lanes = settleDiscoveryLane(lanes, lane, null);
          laneFrames.current.set(frameKey, lanes);
        })
        .finally(() => {
          if (active) updateLoad();
        });
    });
    return () => {
      active = false;
      requests.forEach(({ queryKey }) => {
        void queryClient.cancelQueries({ queryKey, exact: true });
      });
    };
  }, [attempt, focus, frameId, frameKey, memory, queryClient, ready, resolved]);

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
    historySessionRef.current = next;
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
      historySessionRef.current = next;
      sessionRef.current = next;
      setSession(next);
    }
  };

  const restart = () => {
    historySessionRef.current = null;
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
    ready,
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
        (load.key !== frameKey || load.pending),
    ),
    hasError: !resolved && load.key === frameKey && !load.pending && load.incomplete,
    retry: () => {
      const lanes = laneFrames.current.get(frameKey);
      if (!lanes || discoveryLaneStatus(lanes).pending || !discoveryLaneStatus(lanes).incomplete) return;
      laneFrames.current.set(frameKey, retryDiscoveryLanes(lanes));
      setLoad({ key: frameKey, pending: true, incomplete: false });
      setAttempt((value) => value + 1);
    },
  };
}
