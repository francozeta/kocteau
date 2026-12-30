import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env";
import { classifyAuthClaims } from "@/lib/auth/claims-policy";
import { measureSessionFetch } from "@/lib/runtime/catalog-measurement";
import { deniedPublicRead, isRetiredDocumentationPath } from "@/lib/publication/traffic-policy";

function isMetadataRequest(pathname: string) {
  return (
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname.includes("/opengraph-image") ||
    pathname.includes("/twitter-image")
  );
}

function canReceiveAuthCallback(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/home" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/onboarding" ||
    pathname.startsWith("/onboarding/")
  );
}

function copyResponseCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
}

function authUnavailableResponse(source: NextResponse) {
  // Verification can fail after the SDK has successfully rotated a token.
  // Preserve that complete cookie batch, but not a deletion-only batch on an
  // unclassified failure. No private content is rendered without verification.
  const unavailable = new NextResponse(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kocteau temporarily unavailable</title><body style="margin:0;background:#080808;color:#ededed;font:15px system-ui;display:grid;min-height:100svh;place-items:center"><main style="max-width:25rem;padding:1.5rem"><h1 style="font-size:1.2rem">Kocteau is temporarily unavailable</h1><p style="line-height:1.6;color:#aaa">We could not verify your session right now. Your account is still here.</p><a href="/" style="color:#ededed">Try again</a></main></body></html>`,
    {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Retry-After": "5",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
  if (source.cookies.getAll().some(({ name, value }) =>
    /-auth-token(?:\.\d+)?$/.test(name) && value.length > 0
  )) {
    copyResponseCookies(source, unavailable);
    for (const name of ["Expires", "Pragma"]) {
      const value = source.headers.get(name);
      if (value) unavailable.headers.set(name, value);
    }
  }
  return unavailable;
}

// Serve the same ISR-backed public landing at / without redirecting the browser.
// The rewrite never renders the authenticated (main) route and only exposes
// publicly cached /home data. A stale session remains non-cacheable.
function rewritePublicHome(request: NextRequest, response: NextResponse) {
  const target = request.nextUrl.clone();
  target.pathname = "/home";
  target.search = "";
  const rewritten = NextResponse.rewrite(target, {
    request: { headers: request.headers },
  });
  copyResponseCookies(response, rewritten);
  if (response.cookies.getAll().length || request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"))) {
    rewritten.headers.set("Cache-Control", "private, no-store");
  }
  return rewritten;
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const pathname = request.nextUrl.pathname;

  if (isMetadataRequest(pathname) && !isRetiredDocumentationPath(pathname)) {
    return response;
  }

  const denial = deniedPublicRead(request);
  if (denial) return new NextResponse(null, {
    status: denial,
    headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow, noarchive" },
  });

  // The static PWA manifest has no viewer data or session effects. Do not
  // refresh a session merely because the browser requests its metadata.
  if (pathname === "/manifest.webmanifest" && (request.method === "GET" || request.method === "HEAD")) return response;

  // Public document reads never resolve a viewer session.
  if (pathname.startsWith("/publication/reviews/") || pathname.startsWith("/publication-demo/")) return response;

  const hasSbCookie = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  // Canonical pages already own identity/visibility resolution. Do not make
  // a second PostgREST existence request simply because a visitor is a crawler.
  
  if (canReceiveAuthCallback(pathname) && request.nextUrl.searchParams.has("code")) {
    const callbackUrl = request.nextUrl.clone();
    callbackUrl.pathname = "/auth/callback";
    return NextResponse.redirect(callbackUrl);
  }

  // Keep historical Feed links working without a second app-facing route.
  if (pathname === "/feed") {
    const target = request.nextUrl.clone();
    target.pathname = "/";
    return NextResponse.redirect(target, 308);
  }

  if (!hasSbCookie) {
    if (pathname === "/") {
      return rewritePublicHome(request, response);
    }
    return response;
  }

  // The root cannot stream HTML until the audience is verified. The Auth SDK
  // retries transient refresh failures; its retry window is not a total deadline.
  // Limit the entire root verification, including an outstanding response body,
  // without changing Auth operations on other routes.
  const rootDeadline = pathname === "/" ? new AbortController() : null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = rootDeadline && new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      rootDeadline.abort(new DOMException("Session verification timed out", "TimeoutError"));
      resolve(null);
    }, 5_000);
  });
  const fetchSession: typeof fetch = rootDeadline
    ? (input, init) => {
        // Abort retry attempts before they can reach the origin. Keep the SDK's
        // own classification and refresh rotation on the healthy path.
        rootDeadline.signal.throwIfAborted();
        const previous = init?.signal ?? (input instanceof Request ? input.signal : undefined);
        const signal = previous
          ? AbortSignal.any([previous, rootDeadline.signal])
          : rootDeadline.signal;
        return measureSessionFetch(input, { ...init, signal });
      }
    : measureSessionFetch;

  const supabase = createServerClient(
    getSupabaseUrl(),
    getSupabasePublishableKey(),
    {
      global: { fetch: fetchSession },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          // Once the timeout selects its response, a late SDK completion must
          // not mutate the request or the already committed cookie batch.
          if (rootDeadline?.signal.aborted) return;
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          response = NextResponse.next({ request });
          // Supabase marks refresh responses private, including non-Feed routes.
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Only the root proxy decides which audience receives the landing.
  // A verification outage is not a confirmed anonymous session.
  const verification = supabase.auth.getClaims().catch((error: unknown) => {
    if (pathname !== "/") throw error;
    return null;
  });
  let claims;
  try {
    claims = expired ? await Promise.race([verification, expired]) : await verification;
  } finally {
    clearTimeout(timer);
  }

  if (pathname === "/") {
    const outcome = claims
      ? classifyAuthClaims(claims.data?.claims?.sub, claims.error)
      : "unavailable";
    if (outcome === "unavailable") return authUnavailableResponse(response);
    if (outcome === "anonymous") {
      return rewritePublicHome(request, response);
    }
    // The authenticated Feed must never be cached on a shared edge.
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, follow");
  }

  return response;
}

export const config = {
  matcher: [
    // Include root RSC prefetches: guests must not preload a private Feed
    // redirect that differs from the public document response.
    { source: "/" },
    { source: "/docs/:path*" },
    { source: "/tracks/:slug", has: [{ type: "query", key: "musicMap", value: "full" }] },
    {
      source:
        "/((?!api|monitoring|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|woff|woff2|ttf|otf)$|.*opengraph-image|.*twitter-image).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
