"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const desktopQuery = "(min-width: 1024px)";

function canScrollElement(element: HTMLElement, deltaY: number) {
  const style = window.getComputedStyle(element);
  const canOverflow =
    style.overflowY === "auto" ||
    style.overflowY === "scroll" ||
    style.overflowY === "overlay";

  if (!canOverflow || element.scrollHeight <= element.clientHeight + 1) {
    return false;
  }

  if (deltaY < 0) {
    return element.scrollTop > 0;
  }

  if (deltaY > 0) {
    return element.scrollTop + element.clientHeight < element.scrollHeight - 1;
  }

  return false;
}

function targetCanHandleScroll({
  boundary,
  deltaY,
  main,
  target,
}: {
  boundary: HTMLElement;
  deltaY: number;
  main: HTMLElement;
  target: EventTarget | null;
}) {
  if (!(target instanceof Node)) {
    return false;
  }

  if (main.contains(target)) {
    return true;
  }

  let current: Node | null = target;

  while (current && current !== boundary) {
    if (current instanceof HTMLElement && canScrollElement(current, deltaY)) {
      return true;
    }

    current = current.parentNode;
  }

  return false;
}

// The browser restores the mobile viewport, but desktop reads in a nested pane.
// Use entry keys so two visits to the same URL retain independent positions.
function useReadingPosition() {
  const pathname = usePathname();
  const pending = useRef<number | null>(null);

  useEffect(() => {
    const navigation = (window as Window & {
      navigation?: EventTarget & { currentEntry?: { key: string } };
    }).navigation;
    const main = document.querySelector<HTMLElement>("[data-kocteau-scroll-main]");
    if (!navigation || !main) return;

    const positions = new Map<string, number>();
    const desktop = window.matchMedia(desktopQuery);
    function remember(event: Event) {
      const { destination, navigationType } = event as Event & {
        destination: { key: string; url: string };
        navigationType: string;
      };
      pending.current = null;
      const key = navigation?.currentEntry?.key;
      if (!desktop.matches || !key || !main) return;
      const next = new URL(destination.url);
      if (next.origin !== location.origin || next.pathname === location.pathname) return;
      positions.set(key, main.scrollTop);
      if (positions.size > 32) positions.delete(positions.keys().next().value!);
      if (!next.hash) {
        pending.current = navigationType === "traverse" ? positions.get(destination.key) ?? 0 : 0;
      }
    }

    navigation.addEventListener("navigate", remember);
    return () => navigation.removeEventListener("navigate", remember);
  }, []);

  useLayoutEffect(() => {
    const entry = pending.current;
    pending.current = null;
    if (entry === null) return;
    const main = document.querySelector<HTMLElement>("[data-kocteau-scroll-main]");
    if (!main) return;
    main.scrollTop = entry;
    const content = main.firstElementChild;
    if (!content || main.scrollTop >= entry - 1) return;

    // The route can commit before its streamed list is tall enough.
    const observer = new ResizeObserver(() => {
      main.scrollTop = entry;
      if (main.scrollTop >= entry - 1) stop();
    });
    const timeout = window.setTimeout(stop, 2000);
    function stop() {
      observer.disconnect();
      window.clearTimeout(timeout);
      window.removeEventListener("wheel", stop, true);
      window.removeEventListener("pointerdown", stop, true);
      window.removeEventListener("keydown", stop, true);
    }
    observer.observe(content);
    window.addEventListener("wheel", stop, { capture: true, passive: true });
    window.addEventListener("pointerdown", stop, true);
    window.addEventListener("keydown", stop, true);
    return stop;
  }, [pathname]);
}

export default function DesktopScrollBridge() {
  useReadingPosition();
  useEffect(() => {
    const boundaryElement = document.querySelector<HTMLElement>("[data-kocteau-scroll-boundary]");
    const mainElement = document.querySelector<HTMLElement>("[data-kocteau-scroll-main]");

    if (!boundaryElement || !mainElement) {
      return undefined;
    }

    const boundary = boundaryElement;
    const main = mainElement;
    const media = window.matchMedia(desktopQuery);

    function handleWheel(event: WheelEvent) {
      if (
        !media.matches ||
        event.defaultPrevented ||
        event.ctrlKey ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX)
      ) {
        return;
      }

      if (
        targetCanHandleScroll({
          boundary,
          deltaY: event.deltaY,
          main,
          target: event.target,
        })
      ) {
        return;
      }

      const maxScrollTop = main.scrollHeight - main.clientHeight;

      if (maxScrollTop <= 0) {
        return;
      }

      const nextScrollTop = Math.min(
        maxScrollTop,
        Math.max(0, main.scrollTop + event.deltaY),
      );

      if (nextScrollTop === main.scrollTop) {
        return;
      }

      event.preventDefault();
      main.scrollTop = nextScrollTop;
    }

    boundary.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      boundary.removeEventListener("wheel", handleWheel);
    };
  }, []);

  return null;
}
