"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { EditReviewDialogSeed } from "@/components/reviews/edit-review-dialog";

export type DetailReviewActions = {
  reviewTitle: string | null;
  entityTitle: string | null;
  entityId: string | null;
  entityPath: string | null;
  canManage: boolean;
  editSeed: EditReviewDialogSeed | null;
  initialBookmarked: boolean;
  isAuthenticated: boolean;
};

export type DetailHeaderState = {
  kind: "track" | "profile" | "review";
  title: string;
  shareLabel: string;
  sharePath: string;
  reviewId?: string;
  commentsCount?: number;
  reviewActions?: DetailReviewActions;
  externalLinks: Array<{
    label: string;
    url: string;
  }>;
} | null;

type RouteHeaderContextValue = {
  feedSlot: HTMLDivElement | null;
  setFeedSlot: (slot: HTMLDivElement | null) => void;
  albumSlot: HTMLDivElement | null;
  setAlbumSlot: (slot: HTMLDivElement | null) => void;
  detailHeader: DetailHeaderState;
  setDetailHeader: Dispatch<SetStateAction<DetailHeaderState>>;
};

const RouteHeaderContext = createContext<RouteHeaderContextValue | null>(null);

export function RouteHeaderProvider({ children }: { children: ReactNode }) {
  const [feedSlot, setFeedSlot] = useState<HTMLDivElement | null>(null);
  const [albumSlot, setAlbumSlot] = useState<HTMLDivElement | null>(null);
  const [detailHeader, setDetailHeader] = useState<DetailHeaderState>(null);

  const value = useMemo(
    () => ({
      feedSlot,
      setFeedSlot,
      albumSlot,
      setAlbumSlot,
      detailHeader,
      setDetailHeader,
    }),
    [albumSlot, detailHeader, feedSlot],
  );

  return (
    <RouteHeaderContext.Provider value={value}>
      {children}
    </RouteHeaderContext.Provider>
  );
}

export function useRouteHeader() {
  const context = useContext(RouteHeaderContext);

  if (!context) {
    throw new Error("useRouteHeader must be used within RouteHeaderProvider.");
  }

  return context;
}
