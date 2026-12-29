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

The track hero leads directly to #reviews. Keep one provider action, the
review button and named library/share controls. Mirror the cover and title
grid in the [loading skeleton](../shell/route-loading-skeletons.tsx). Count and mean use the existing
public summary. No track recommendation fetch or map endpoint is active.
Old musicMap queries retain their indexing policy. The former ranking
experiment is documented in [the evaluation record](../../../../.plan/track-recommendation-deferral.md).

[Catalog page data](../../lib/catalog/page-data.ts) reuses the stored artist name
and picture for canonical pages. Missing artwork allows a provider lookup.
Album credits may fall back to the stored artist name. Only Deezer identities
enter Deezer shelves. A local artist UUID is never a provider artist ID.

Album pages use a centered cover and identity on mobile and side-by-side identity
on wider screens. The track list preserves provider order and existing links,
omits the visible Tracks heading, playback controls and duration, and shows
artist credit only when it differs from the album artist. The header bridge
observes the existing hero and portals a compact cover into the shell header
only once the hero is above it. It reuses the displayed image URL, reverses on
back-scrolling and relinquishes its slot on route change. Artist shelves remain
tiles.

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
