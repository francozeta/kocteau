# Landing

## Entry Points

- Public home: `guest-home.tsx`; navigation: `guest-header.tsx`, `guest-footer.tsx`.
- Supporting visuals and the editorial interlude stay in this directory.
- Public landing is canonical at `/` for guests: `proxy.ts` rewrites anonymous root requests internally to the same ISR-backed `/home` HTML without changing the browser URL. `/home` stays accessible to everyone, but points to `/` via canonical metadata. A valid session receives the private, noindex/no-store Feed at `/`; expired sessions get the public rewrite without caching private responses. The header CTA shows **Open app** after a browser session is detected.

## Preserve

The page introduces music reviews and links into public browsing. Keep the
deferred visual imports and reduced-motion behavior. Editorial direction lives
in [DESIGN.md](../../../../DESIGN.md).

## Landing Motion

The public `/home` entrance uses a scoped editorial choreography:
navigation, word-staggered H1, description and CTA, then one blur-to-focus
reveal of the stable mini UI interior. The frame retains its final layout;
there is no viewport trigger, per-widget stagger or added demo content.
Reduced-motion visitors see unanimated content.

See the canonical [Landing Entrance Motion guide](../../../../docs/landing-motion.md)
for exact timing, the streamed Starter picks boundary, stable frame sizing,
Safari reload protection, discarded alternatives, and regression checklist.
The overarching motion contract remains [DESIGN.md](../../../../DESIGN.md).

## Check

Run lint and the web build. Check `/home` for both auth states, anonymous root 200 + canonical, signed-in `/` Feed with noindex/private cache, mobile
overflow, keyboard focus, reduced motion, and the documentation footer link.

## Returning listeners

A session cookie name, including chunked names, starts the browser listener
immediately. It never authenticates a visitor. Only the SDK event changes the
CTA. Guests still get a working server-rendered login link and defer the SDK.
Do not add a second initial session read or personalize the cached document.

## Data Boundaries

The introduction renders independently of public review and starter reads.
Preview artwork and product examples share one starter promise. The mini feed
uses a separate nested Suspense slot for the first eligible public review from
the same recent-review promise as the review list and its structured data. No
fictional writer roster or hard-coded testimonial is shown. The original desktop-
style illustration is retained (including the factual editorial picks rail); it
is an illustrative composition rather than the current authenticated layout.
Only its static navigation, header and action chrome disable text selection;
review copy and the actual public landing heading remain selectable. Keep the page's 300-second ISR policy.
The optional catch-all route returns no build-time static params, then generates
only `/home` on its first request. Suffixes are rejected before public reads. This
keeps public origin availability out of the build while retaining cached server
HTML; the first request may still wait or fail if the origin is unavailable.
Do not replace this with request-time connection/session reads or client-only
content, which would change caching or public HTML. This separation does not
itself prove a lower production TTFB for cached HTML.

The [primary-render record](../../../../.plan/primary-render.md) explains the
isolated browser comparison and the remaining production measurement.
