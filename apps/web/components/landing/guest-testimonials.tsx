"use client";

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";

const Grainient = lazy(() => import("@/components/landing/Grainient"));

const testimonials = [
  {
    quote: "thanks for sharing, looks pretty good! saw it on Discord before :)",
    author: "OrcDev",
    handle: "@orcdev",
    avatarUrl: "/testimonials/orcdev.jpg",
    href: "https://x.com/orcdev/status/2062535164652113952",
  },
  {
    quote: "This is awesome, I am gonna use this for discovering music",
    author: "Aditya",
    handle: "@adityaseeks",
    avatarUrl: "/testimonials/adityaseeks.jpg",
    href: "https://x.com/adityaseeks/status/2060944077357822007",
  },
  {
    quote: "Esto me gusta, se ve super util",
    author: "precis0x",
    handle: "@precisox",
    avatarUrl: "/testimonials/precisox.jpg",
    href: "https://x.com/precisox/status/2059816726468960761",
  },
  {
    quote: "Great concept, clean UI, keep going!",
    author: "Ken",
    handle: "@kenrt_",
    avatarUrl: "/testimonials/kenrt.jpg",
    href: "https://x.com/kenrt_/status/2058325023824523704",
  },
  {
    quote:
      "A social app focused on music discovery and reviews sounds interesting, especially since people usually trust other listeners more than algorithms.",
    author: "Nez",
    handle: "@nezbuilds",
    avatarUrl: "/testimonials/nezbuilds.jpg",
    href: "https://x.com/nezbuilds/status/2058067723578421606",
  },
  {
    quote:
      "A modern social platform for music discovery feels super fresh. Let’s follow each other",
    author: "Sourov Das",
    handle: "@Sourov099",
    avatarUrl: "/testimonials/sourov099.jpg",
    href: "https://x.com/Sourov099/status/2056969461853462739",
  },
] as const;

type TransitionPhase = "shown" | "hiding" | "preparing";

export default function GuestTestimonials() {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<TransitionPhase>("shown");
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isShaderReady, setIsShaderReady] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioning = phase !== "shown";
  const testimonial = testimonials[activeIndex];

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

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setIsShaderReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "420px 0px" },
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isShaderReady) return;
    testimonials.forEach(({ avatarUrl }) => {
      const image = new window.Image();
      image.src = avatarUrl;
    });
  }, [isShaderReady]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const showTestimonial = useCallback(
    (nextIndex: number) => {
      if (nextIndex === activeIndex || isTransitioning) return;

      if (prefersReducedMotion) {
        setActiveIndex(nextIndex);
        return;
      }

      setPhase("hiding");
      timeoutRef.current = setTimeout(() => {
        setActiveIndex(nextIndex);
        setPhase("preparing");

        requestAnimationFrame(() => {
          requestAnimationFrame(() => setPhase("shown"));
        });
      }, 200);
    },
    [activeIndex, isTransitioning, prefersReducedMotion],
  );

  useEffect(() => {
    if (!isShaderReady || isPaused || isTransitioning || prefersReducedMotion) return;

    const interval = window.setInterval(() => {
      showTestimonial((activeIndex + 1) % testimonials.length);
    }, 6_500);

    return () => window.clearInterval(interval);
  }, [activeIndex, isPaused, isTransitioning, prefersReducedMotion, showTestimonial, isShaderReady]);

  const initials = testimonial.author
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2);

  return (
    <section
      ref={sectionRef}
      aria-label="What listeners are saying about Kocteau"
      className="w-full"
    >
      <a
        href={testimonial.href}
        target="_blank"
        rel="noreferrer"
        aria-label={`Read ${testimonial.author}'s post about Kocteau on X`}
        className="relative isolate block min-h-[28rem] w-full cursor-pointer overflow-hidden bg-[var(--kocteau-landing-canvas)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/55 sm:min-h-[30rem]"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={() => setIsPaused(false)}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_112%,rgba(184,184,190,0.34),transparent_62%),var(--kocteau-landing-canvas)] opacity-80 [mask-image:linear-gradient(to_bottom,transparent_0%,black_24%,black_76%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_24%,black_76%,transparent_100%)]">
          {isShaderReady ? (
            <Suspense fallback={null}>
              <Grainient
                timeSpeed={prefersReducedMotion ? 0 : 0.08}
                colorBalance={-0.08}
                warpStrength={0.62}
                warpFrequency={3.4}
                warpSpeed={0.42}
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
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,var(--kocteau-landing-canvas)_0%,rgba(7,7,8,0.82)_16%,rgba(7,7,8,0.28)_34%,transparent_52%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,var(--kocteau-landing-canvas)_0%,rgba(7,7,8,0.82)_15%,rgba(7,7,8,0.25)_32%,transparent_50%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0,rgba(4,4,5,0.1)_64%,rgba(4,4,5,0.38)_100%)]" />

        <div className="pointer-events-none relative z-10 mx-auto flex min-h-[28rem] w-full max-w-[80rem] flex-col items-center justify-center px-6 py-20 text-center sm:min-h-[30rem] sm:px-12 lg:px-10">
          <div
            className={`t-stagger max-w-[40rem] ${phase === "shown" ? "is-shown" : ""} ${phase === "hiding" ? "is-hiding" : ""}`}
          >
            <blockquote className="t-stagger-line t-stagger-line--1 text-balance font-serif text-[clamp(1.35rem,3.1vw,2rem)] font-semibold leading-[1.15] tracking-[-0.025em] text-white/92">
              “{testimonial.quote}”
            </blockquote>
            <span className="t-stagger-line t-stagger-line--2 mx-auto mt-8 w-fit">
              <span className="flex items-center gap-2.5 text-start">
                <Avatar className="size-9 bg-white/[0.11] shadow-[0_0_0_1px_oklch(1_0_0/0.12)]">
                  {testimonial.avatarUrl ? (
                    <AvatarImage
                      src={testimonial.avatarUrl}
                      alt={testimonial.author}
                    />
                  ) : null}
                  <AvatarFallback className="bg-white/[0.08] text-[10px] font-semibold text-white/82">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span>
                  <span className="block font-circular text-[12px] font-medium text-white/92">
                    {testimonial.author}
                  </span>
                  <span className="mt-0.5 block font-circular text-[11px] font-medium text-white/52">
                    {testimonial.handle} · X
                  </span>
                </span>
              </span>
            </span>
          </div>
        </div>
      </a>
    </section>
  );
}
