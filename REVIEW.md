# Repository review — 2026-12-16

Scope: experimental branch `perf/invariants`, starting at `d348ef62`; recovery branch and main unchanged. Complete recursive inventory (1,362 paths including directories); targeted reads across repository contracts, build/runtime, proxy, public data, SQL history, Search/Discovery, starter picks, profile, reviews, analytics, API routes and existing tests. Not a line-by-line audit of all files, dependencies, migration bodies or browser journeys.

## Changes implemented

| Priority | Finding / evidence | Change and remaining gate |
| --- | --- | --- |
| High | `lib/queries/starter.ts:getPublicStarterTracks`: rotation seed/context was in the cache key despite identical SQL pool. Arbitrary rail contexts can cause repeated DB reads and cache writes. | Cache the same ordered public rows by lookup limit (9 possible positive integer pool limits for ordinary requests), then apply identical rotation and requested slice outside the cache. Existing tag and 15-min TTL retained. New 100-context fixture asserts one sequential warm-cache read and exact selection order. This does not guarantee shared cache behavior on Cloudflare or concurrent cold-fill coalescing. |
| High | `app/api/profile/route.ts`: type assertion on untrusted JSON; numeric/object usernames throw at trim; arbitrary path syntax could enter invalidation. | Parse shape and normalized username syntax before path/tag construction; failed DB read returns retryable 503. Valid but unrelated usernames can still be submitted, and global invalidations remain; see review below. |
| High | Several user-dependent API responses lacked explicit private/no-store policy (starter rail, active profiles, review bundle, notifications, viewer state/saved reviews). | Explicit private/no-store on successes; no shared CDN cache rule should override it. Verify two users and a guest before edge deployment. |
| Medium | OG profile/track routes accept invalid identities before DB and can confuse temporary lookup failures with absence. | Validate username/full UUID, return uncached 404 for invalid/absent, 503 for thrown lookup failures; track endpoint rejects non-track entities. |
| Medium | New hard deadline in experimental Search branch could throw through Promise.all and discard completed local results. | Convert only remote TimeoutError to degraded source result; abort and unexpected failures propagate. |
| Medium | Direct public API paths omitted by edge traffic classifier. | Include feed, starter rail, active profiles, recent tracks and review bundle/comments in document limit; no writes affected. Thresholds remain unmeasured. |
| Low | New Worker/build config files not included in lint command; analytics flag undocumented; product root redirect description stale. | Extend lint scope, document explicit opt-in and internal rewrite; update current candidate status. Local lint still pending. |

Code commits: `f925c066` and `db48aafe`.

## Review required before launch

| Priority | Evidence / decision |
| --- | --- |
| P0 | `lib/search/public-lookup.ts` shares in-flight promises globally; `lib/supabase/public.ts` singleton transport has a global waiter queue. Verify Worker request-context isolation; Node test coalescing is not evidence that request-scoped I/O can be shared in Workers. Compare request-local transport vs completed-value cache and platform caching. Do not blindly port the existing promises. |
| P0 | Current worker configuration and local preview do not establish actual Cloudflare rate limiter or WAF behavior. Verify 429/503, malformed requests, direct ingress IP, static routing, distributed clients, and custom-domain zone configuration. |
| P0 | Preview uses the live database at maintainer direction for visual reads; production public key is not read-only. Require protected/noindex preview, no real write/load testing, distinct auth origin and safe secrets. Verify passkey RP and callback rules before DNS. |
| P0 | Public caching, revocation and account isolation. Verify response headers and data for guest and two accounts; never use a global cache-everything rule. |
| P1 | `app/api/profile/route.ts` invalidates global profiles/reviews/feed and accepts caller-supplied valid old/new usernames. Decide ownership/rename-history strategy and narrow invalidation to real changed identities; do not remove old profile invalidation until rename behavior is proven. |
| P1 | `lib/queries/entities.ts` and `artists.ts` provider lookups catch errors and return null; remote fallback can mask failure and amplify Deezer work. Separate true misses from temporary unavailability and verify all call sites before changing contracts. |
| P1 | `lib/search/catalog.ts` cold all-scope local search does seven RPCs; local/remote requests are split by design for progressive UI. Compare visibility-filtered local index or consolidated ranked RPC; do not change ordering without fixture parity. |
| P1 | `app/api/discovery/map/route.ts` permits legacy display metadata that does not affect result; query variants may fragment caching; cold provider fan-out and provider limits still need measurement. Normalize cache identity without removing compatibility parameters. |
| P1 | `app/sitemap.ts` curated subset, capped queries. Not a complete authoritative route index. Build a separate publication snapshot with full identities, public visibility, aliases and expiry. |
| P1 | Current 12-character short-ID uniqueness for entities/reviews is explicitly enforced by checked-in `20260609002038_add_public_short_ids.sql` and `20260609010500_widen_public_short_ids.sql`. The universal UUID collision counterexample remains valid but DB constraints prevent coexistence if applied. Check artist schema and deployed constraints read-only; no need to redesign current URLs just on this finding. |
| P1 | `app/(main)/tracks/[slug]/page.tsx` metadata accepts any entity type while page rejects non-track; album route metadata rejects non-album but page redirects to canonical type. Decide and enforce one cross-kind behavior with redirect tests. |
| P1 | `lib/queries/starter.ts:isMissingSurfaceRpc` considers broad error messages as missing RPC; may trigger fallback during outages. Review explicit missing-function contract and fixture coverage. |
| P1 | `lib/queries/cache-loader.ts` scans TTL entries and sorts access times at capacity on every miss. Small bounded maps; benchmark before changing abstraction. |
| P1 | Default Sentry config when unset, Vercel server telemetry imports, Next/Vercel cron, and Turbo remote cache still exist. Remove after production migration/rollback decision; current dual adapters intentionally retained. |
| P2 | `package.json` root dev/build/check still target Next, `apps/web/package.json` exposes separate vinext scripts. Make Cloudflare primary only after CI and rollback requirements are settled. |
| P2 | Generated DB types, large Studio forms, dual icon systems, route aliases, old adapter configs, experimental labs and legacy docs are deletion candidates only after usage/ownership and reachability analysis; no proof they are unused yet. |
| P2 | `CURRENT.md` retains historical content; current candidate state updated. Broader doc cleanup after launch. |
| P2 | `scripts/capture-cloudflare-config.mjs` was a one-off recovery tool; retain evidence, then remove after build trigger no longer invokes it. |
| P2 | Review hard-coded local dev LAN origin, image optimizer parity, OG renderer and large shared CSS using real bundle and browser measurements. No visual design changes in this branch. |

## Verification and release status

3,487 isolated assertions passed against fetched, manually type-erased pure helper bodies and a fixed-row rotation model (256 valid username variants, malformed input cases, 3,200 rotation comparisons over 32 limits and 100 contexts, nine pool sizes, and API method/path classification). This checks deterministic selection equivalence, not actual framework caching. Added focused regression tests for normalized invalidation inputs and starter rotation/cache identity; traffic classifier fixtures updated. Full test suite, lint, TypeScript, build, SQL and Cloudflare checks have not been run for these edits; sandbox cannot resolve github.com and pnpm is unavailable. No production database mutation, deployment, domain change, new service or remote CI run initiated. Do not publish without validation. The inventory does not prove every file was read or every bug found.

Recommended targeted commands from checkout: `pnpm --filter web exec tsx --test lib/profile-revalidation.test.ts lib/queries/starter-cache.test.ts lib/publication/traffic-policy.test.ts lib/publication/invariants.test.ts`; then `pnpm --filter web test`, `pnpm --filter web lint` and a single vinext build once the candidate is selected.
