type DocumentCache = Pick<Cache, "match" | "put">;
type Lifetime = { waitUntil(promise: Promise<unknown>): void };

export function documentTypes(docs: readonly { href: string }[], help: readonly { href: string }[]) {
  const types = new Map([
    ["/docs", "text/html"], ["/help", "text/html"],
    ["/llms.txt", "text/plain"], ["/docs/llms.txt", "text/plain"],
  ]);
  for (const { href } of docs) {
    types.set(href, "text/html");
    types.set(href + "/raw", "text/markdown");
  }
  for (const { href } of help) types.set(href, "text/html");
  return types;
}

function canStore(response: Response, type: string) {
  const h = response.headers;
  return response.status === 200 && !h.has("set-cookie") &&
    h.get("content-type")?.split(";")[0] === type &&
    !/private|no-store|no-cache|(?:s-maxage|max-age)\s*=\s*0\b/i.test(h.get("cache-control") ?? "") &&
    !h.has("cdn-cache-control") && !h.has("cloudflare-cdn-cache-control") &&
    (h.get("vary") ?? "").split(",").every(key =>
      /^(?:accept-encoding|rsc|next-router-[a-z-]+)?$/i.test(key.trim()));
}

export async function serveDocument(
  request: Request, render: (request: Request) => Promise<Response>,
  types: ReadonlyMap<string, string>, version: string, cache?: DocumentCache, ctx?: Lifetime,
) {
  if (!cache || !ctx || !version || request.method !== "GET") return render(request);
  const url = new URL(request.url);
  const type = types.get(url.pathname);
  if (!type || url.origin !== "https://kocteau.com" || url.search ||
    [...request.headers.keys()].some(key =>
      /^(?:cookie$|authorization$|range$|if-|rsc$|next-|x-(?:middleware-|nextjs-|forwarded-host|original-url|http-method-override)|cache-control$|pragma$|upgrade$)/i.test(key))) {
    return render(request);
  }

  // Only the internal copy gets a TTL. A new build cannot reuse old HTML or scripts.
  url.searchParams.set("__document", version);
  const key = new Request(url);
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) {
    const headers = new Headers(hit.headers);
    headers.set("cache-control", "private, no-store");
    return new Response(hit.body, { headers });
  }

  // No viewer-supplied headers reach the shared render.
  const response = await render(new Request(request.url, { headers: { accept: type } }));
  if (canStore(response, type)) {
    const copy = response.clone();
    const headers = new Headers(copy.headers);
    headers.set("cache-control", "public, max-age=300");
    ctx.waitUntil(cache.put(key, new Response(copy.body, { headers })).catch(() => undefined));
  }
  return response;
}
