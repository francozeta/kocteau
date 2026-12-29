import { classifyPublicRead, deniedPublicRead } from "./traffic-policy";

type Limiter = { limit(input: { key: string }): Promise<{ success: boolean }> };
export type EdgeReadLimiters = {
  KOCTEAU_DOCUMENT_LIMIT: Limiter;
  KOCTEAU_RESOLVER_LIMIT: Limiter;
  KOCTEAU_EXPENSIVE_LIMIT: Limiter;
};

/** Return a cheap denial before calling the application or any provider. */
export async function enforceEdgeReadPolicy(request: Request, env: EdgeReadLimiters): Promise<Response | null> {
  const url = new URL(request.url);
  const kind = classifyPublicRead(request.method, url.pathname);
  if (!kind) return null;
  if (kind === "missing" || deniedPublicRead(request)) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  }

  // Cloudflare inserts this header on direct ingress; never read X-Forwarded-For.
  // Local preview without the header skips the edge-only limit.
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip) return null;
  const limiter = {
    resolver: env.KOCTEAU_RESOLVER_LIMIT,
    expensive: env.KOCTEAU_EXPENSIVE_LIMIT,
    documents: env.KOCTEAU_DOCUMENT_LIMIT,
  }[kind];
  try {
    const result = await limiter.limit({ key: "kocteau:" + kind + ":" + ip });
    if (result.success) return null;
    return new Response(request.method === "HEAD" ? null : "Too many requests. Try again shortly.", {
      status: 429,
      headers: { "Retry-After": "60", "Cache-Control": "no-store" },
    });
  } catch {
    return new Response(null, { status: 503, headers: { "Retry-After": "10", "Cache-Control": "no-store" } });
  }
}
