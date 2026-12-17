import handler from "vinext/server/fetch-handler";
import { classifyPublicRead, malformedProviderPath } from "../lib/publication/traffic-policy";
import { runWithWorkerRequest } from "../lib/runtime/request-scope";
import { applyEdgeResponsePolicy } from "../lib/publication/edge-response";

type Limiter = { limit(input: { key: string }): Promise<{ success: boolean }> };
type RuntimeEnv = NonNullable<Parameters<typeof handler.fetch>[1]> & {
  KOCTEAU_DOCUMENT_LIMIT: Limiter;
  KOCTEAU_EXPENSIVE_LIMIT: Limiter;
};

export default {
  async fetch(request: Request, env: RuntimeEnv, ctx: Parameters<typeof handler.fetch>[2]) {
    return runWithWorkerRequest(async () => {
      const respond = (response: Response) => applyEdgeResponsePolicy(request, response);
      const path = new URL(request.url).pathname;
      const kind = classifyPublicRead(request.method, path);
      if (kind && malformedProviderPath(path)) {
        return respond(new Response(null, {
          status: 404,
          headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
        }));
      }
      // CF injects this on direct ingress. Do not trust X-Forwarded-For or query parameters.
      // Local preview without a Cloudflare client IP skips this edge-only control.
      const ip = request.headers.get("CF-Connecting-IP");
      if (kind && ip) {
        const limiter = kind === "expensive" ? env.KOCTEAU_EXPENSIVE_LIMIT : env.KOCTEAU_DOCUMENT_LIMIT;
        try {
          const result = await limiter.limit({ key: "kocteau:" + kind + ":" + ip });
          if (!result.success) {
            return respond(new Response(request.method === "HEAD" ? null : "Too many requests. Try again shortly.", {
              status: 429,
              headers: { "Retry-After": "60", "Cache-Control": "no-store" },
            }));
          }
        } catch {
          // A binding failure must not unleash provider fan-out. Use retryable 503,
          // never a permanent 404 and never a cached error.
          return respond(new Response(null, { status: 503, headers: { "Retry-After": "10", "Cache-Control": "no-store" } }));
        }
      }
      return respond(await handler.fetch(request, env, ctx));
    });
  },
};
