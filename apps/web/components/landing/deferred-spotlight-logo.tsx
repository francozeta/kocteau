"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";

const SpotlightLogo = lazy(() => import("./spotlight-logo").then(m => ({ default: m.SpotlightLogo })));

export default function DeferredSpotlightLogo() {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      const id = setTimeout(() => setReady(true), 0);
      return () => clearTimeout(id);
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setReady(true);
        observer.disconnect();
      }
    }, { rootMargin: "240px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="aspect-[760/480] w-full" onPointerEnter={() => setReady(true)}>
      {ready ? <Suspense fallback={null}><SpotlightLogo /></Suspense> : null}
    </div>
  );
}
