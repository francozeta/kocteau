"use client";

import { useRef } from "react";
import { toastActionError, toastAuthRequired } from "@/lib/feedback";

export function useReviewAction(
  action: "like" | "bookmark",
  isAuthenticated: boolean,
  toggle: () => Promise<unknown>,
) {
  const running = useRef(false);

  return async function handleClick() {
    if (!isAuthenticated) {
      toastAuthRequired(action);
      return;
    }

    // A second activation can precede the mutation's first pending render.
    if (running.current) return;
    running.current = true;
    try {
      await toggle();
    } catch (error) {
      toastActionError(error, action === "like"
        ? "We couldn't update your like right now."
        : "We couldn't update your saved reviews right now.");
    } finally {
      running.current = false;
    }
  };
}
