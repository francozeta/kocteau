# Music

## Entry Points

- Catalog pages: `catalog-entity-page.tsx`, `track-page-hero.tsx`.
- Reused across Feed/Profile: `track-tile.tsx`, `track-carousel.tsx`, `starter-route-card.tsx`.
- Covers/actions: `entity-cover-image.tsx`, `entity-library-actions.tsx`.
- Identity and canonical routes: `lib/catalog`, `lib/seo-routes.ts`.

Canonical music URLs use `/tracks/{slug}-{id}`, `/albums/{slug}-{id}` and
`/artists/{slug}-{id}`. The final twelve-character ID resolves identity.
Former split slug/ID routes retain permanent redirects to the current canonical;
review pagination and editing parameters survive. Search seed routes keep their
existing discovery context. See the [migration gates](../../../../.plan/architecture-simplification.md).

The exact former `/track` directory redirects permanently to `/reviews`; provider
resolvers under `/track/deezer/*` and ID aliases stay separate. Sitemap, public
manifest and structured breadcrumbs advertise current canonical music pages.

## Preserve

Use `(provider, provider_id, type)` for provider identity and Kocteau IDs for
product identity. Track bundles accept the already resolved public entity so the
route and metadata do not repeat its database lookup. ID-only image/bundle callers
still resolve it internally. Viewer state stays outside public caches.

Provider identity lookups also share metadata/page work through React cache,
using primitive provider/type/id arguments. This lasts for one server render;
the existing tagged cache remains responsible for reuse across requests.
Public-read AbortSignal deadlines remain in place. A failed lookup does not
persist its null fallback, so another render can recover. The isolated
[provider verifier](../../tests/load/verify-provider-cache.mjs) checks cold/warm
reads, distinct identities, successful absence and failure recovery.

Recommendation sources run in independent local/catalog lanes and join before the
existing ranking and canonical-link resolution. Passing `tags: []` means tags were
already resolved; omit `tags` to request a lookup. Source failures keep the existing
partial fallback behavior.

Canonical track HTML streams local recommendations. The “Explore more tracks”
button requests the public Music map from `/api/tracks/{slug}/music-map` with
an explicit intent header. The endpoint uses the expensive-read limit and
the same tagged public identity, artist and taste-tag entries as the page.
It ranks local, related and deep-cut candidates together on the server.
Link lookup covers only visible remote winners. The optional request reads
no viewer state and leaves the track and reviews mounted.

The browser records `?musicMap=full#music-map` in history after a response.
Back hides the result and Forward restores it within the mounted page.
Opening that URL directly serves the local map and a noindex document.
Provider failures retain completed artists and albums. Explicit retry reuses
upstream successes and leaves the current page in place.

See [the evaluation record](../../../../.plan/track-recommendation-deferral.md)
for the fixture counts and outstanding preview acceptance gates.

Known cover dimensions keep layout stable. Catalog decisions
live in [catalog research](../../../../docs/knowledge-layer.md).

## Track Discussion Reads

Track discussions render 12 reviews per page, with one lookahead row. The
`reviewsAfter` URL cursor includes the full timestamp and UUID; queries use
`created_at DESC, id DESC` with the existing entity/date/id index. Invalid
cursors are rejected. Older/latest links keep the canonical track route and
`#reviews` anchor; automatic prefetch is disabled for these links.

`get_entity_review_summary` computes the full count and average in Postgres using
the caller's permissions and existing RLS. Public pages and summaries share the
60-second review cache tags. Query failures propagate rather than being cached as empty pages.

On the first track page, metadata and JSON-LD share the same public discussion
reader. A complete page supplies the count and average. A lookahead row or a
cursor retains the summary RPC. Sharing images read only the entity identity and cover;
they do not request review bodies, summaries, or taste tags. JSON-LD keeps bounded review excerpts while
its count and average describe the full discussion.

The viewer's own review is resolved privately when absent from the current page.
Editing therefore remains available for older reviews without adding viewer state
to public caches. Migration delivery follows the [Supabase workflow](../../../../docs/maintainers/supabase-workflow.md).

## Check

Run catalog tests, lint, and the web build. Check canonical links, unresolved
provider routes, missing covers, long titles, rating-only discussion, and mobile tiles.
Check older/latest navigation, equal timestamps, invalid cursors, empty pages,
full-discussion aggregates, and an authenticated viewer whose review is off-page.


Public database reads use the bounded transport described in the
[Discovery guide](../discovery/README.md). Taste-tag lookup failures return their
empty optional fallback outside the tagged cache, so recovery can populate the
same key immediately instead of persisting a false empty result.

Canonical track, album and artist reads propagate failures to a catalog Retry
boundary. Optional relationship lookups keep their nullable fallback. See
[canonical recovery](../../../../.plan/canonical-read-recovery.md) for the shared policy and verification.


Canonical track/album short-ID entity reads reuse confirmed public rows for
60 seconds. Their full requested IDs remain separate cache keys; mutation tags
cover 8/12-ID aliases. Creation of a review expires the updated entity's UUID and
route reads. Artist reads keep their existing policy. See
[navigation reads](../../../../.plan/canonical-navigation.md) for scope and checks.
