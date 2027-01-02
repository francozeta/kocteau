"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";

const Grainient = lazy(() => import("@/components/landing/Grainient"));

export default function GuestEditorialInterlude() {
  const sectionRef = useRef<HTMLElement>(null);
  const [isShaderReady, setIsShaderReady] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setIsShaderReady(true);
        observer.disconnect();
      }
    }, { rootMargin: "420px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} aria-label="Kocteau editorial note" className="w-full">
      <div className="relative isolate overflow-hidden bg-[var(--kocteau-landing-canvas)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_112%,rgba(184,184,190,0.34),transparent_62%),var(--kocteau-landing-canvas)] opacity-80 [mask-image:linear-gradient(to_bottom,transparent_0%,black_24%,black_76%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_24%,black_76%,transparent_100%)]">
          {isShaderReady ? (
            <Suspense fallback={null}>
              <Grainient
                timeSpeed={prefersReducedMotion ? 0 : 0.08}
                colorBalance={-0.08}
                warpStrength={0.62}
                warpFrequency={3.4}
                warpAmplitude={82}
                blendAngle={-10}
                blendSoftness={0.38}
                rotationAmount={135}
                noiseScale={2.4}
                grainAmount={0.19}
                grainScale={2.1}
                grainAnimated={!prefersReducedMotion}
                contrast={1.18}
                gamma={1.05}
                saturation={0}
                centerY={0.14}
                zoom={0.86}
                color1="#d6d6d9"
                color2="#48484c"
                color3="#070708"
                paused={prefersReducedMotion}
              />
            </Suspense>
          ) : null}
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,var(--kocteau-landing-canvas)_0%,rgba(7,7,8,0.82)_16%,rgba(7,7,8,0.28)_34%,transparent_52%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,var(--kocteau-landing-canvas)_0%,rgba(7,7,8,0.82)_15%,rgba(7,7,8,0.25)_32%,transparent_50%)]" />
        <div className="relative z-10 mx-auto flex min-h-[28rem] w-full max-w-[80rem] items-center justify-center px-6 py-20 text-center sm:min-h-[30rem] sm:px-12 lg:px-10">
          <h2 className="max-w-[40rem] text-balance font-serif text-[clamp(1.35rem,3.1vw,2rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-white/92">
            Keep what the music left behind.
          </h2>
        </div>
      </div>
    </section>
  );
}
