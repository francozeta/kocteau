"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { KocteauSongIcon } from "@/components/icons/kocteau-icons";
import { useRouteHeader } from "@/components/shell/route-header-context";
import { cn } from "@/lib/utils";

export default function AlbumHeaderBridge({ path, title }: { path: string; title: string }) {
  const pathname = usePathname();
  const { albumSlot } = useRouteHeader();
  const markerRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [cover, setCover] = useState<string | null>(null);

  useEffect(() => {
    const hero = markerRef.current?.parentElement;
    const header = albumSlot?.closest("header");
    if (!hero || !header || pathname !== path) return;

    let observer: IntersectionObserver | null = null;
    function observe() {
      observer?.disconnect();
      const boundary = Math.max(0, Math.ceil(header!.getBoundingClientRect().bottom));
      observer = new IntersectionObserver(([entry]) => {
        if (!entry) return;
        // Being below the viewport is not the collapsed state. Only reveal
        // once the full hero is above the persistent header.
        const collapsed = !entry.isIntersecting && entry.boundingClientRect.bottom <= boundary;
        if (collapsed) {
          const image = hero!.querySelector("img");
          setCover(image?.currentSrc || image?.src || null);
        }
        setVisible(collapsed);
      }, { rootMargin: `-${boundary}px 0px 0px 0px` });
      observer.observe(hero!);
    }
    observe();
    const resize = new ResizeObserver(observe);
    resize.observe(header);
    window.addEventListener("resize", observe, { passive: true });
    return () => {
      observer?.disconnect();
      resize.disconnect();
      window.removeEventListener("resize", observe);
    };
  }, [albumSlot, path, pathname]);

  return (
    <>
      <span ref={markerRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
      {albumSlot && pathname === path ? createPortal(
        <div
          data-kocteau-album-header-cover
          aria-hidden={!visible}
          role="img"
          aria-label={title}
          className={cn(
            "flex size-9 items-center justify-center overflow-hidden rounded-[0.48rem] bg-muted/30 bg-cover bg-center ring-1 ring-white/8 motion-safe:transition-[opacity,transform] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.2,0,0,1)]",
            visible ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
          )}
          style={cover ? { backgroundImage: `url(${JSON.stringify(cover)})` } : undefined}
        >
          {!cover ? <KocteauSongIcon className="size-4 text-muted-foreground" /> : null}
        </div>,
        albumSlot,
      ) : null}
    </>
  );
}
