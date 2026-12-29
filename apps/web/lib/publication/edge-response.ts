import { isExpandedTrack } from "./traffic-policy";

/** Defense in depth: do not cache sessions or index noncanonical Worker hosts. */
export function applyEdgeResponsePolicy(request: Request, response: Response): Response {
  const url = new URL(request.url);
  const preview = url.hostname !== "kocteau.com";
  const personalized = request.headers.has("cookie") ||
    request.headers.has("authorization") ||
    response.headers.has("set-cookie") ||
    request.headers.has("rsc") ||
    request.headers.has("next-router-state-tree") ||
    /^\/(?:auth|login|signup|onboarding|settings|library|saved|notifications|activity|studio)(?:\/|$)/.test(url.pathname) ||
    /^\/api\/(?:viewer|notifications|profile|starter\/rail|profiles\/active|feed)(?:\/|$)/.test(url.pathname) ||
    url.searchParams.has("code") || isExpandedTrack(url);
  const unsafeMethod = request.method !== "GET" && request.method !== "HEAD";
  if (!preview && !personalized && !unsafeMethod && response.status < 400) return response;

  // Clone headers, not the body or its stream. Preserve existing Set-Cookie values.
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  if (preview) headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
