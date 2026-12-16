# FIX — Kocteau infrastructure recovery

Date: 2026-12-15 (Lima). Baseline: `main` at `fa81fbb0a6a9ad6ad1019a293345fc73ffba504a`. Candidate: `perf/publication-recovery`.
Status: source candidate, not deployed. Review before opening a PR. No production, DNS, database schema or authentication changes.

## Incident and evidence

The public project was previously observed with live=false despite a READY production deployment. Billing history returned costs_not_found (404); the attempted historical observability query returned 400. These do not establish which resource exhausted its allowance or what proportion came from bots. Preserve the usage dashboard screenshots and export available metrics before changing providers. No measurements of the new architecture are claimed.

| Evidence at baseline | Hypothesis / remediation |
|---|---|
| [proxy.ts](apps/web/proxy.ts): crawler/HEAD requests can call publicRouteExists via PostgREST; unknown/error paths can proceed to rendering | Unique route IDs can defeat cache reuse; replace existence checks with a complete published manifest only after parity tests. Never trust User-Agent as identity. |
| [entities.ts](apps/web/lib/queries/entities.ts): route, review and summary caches have 60s TTL; track bundle fans out | Traffic can drive regeneration even with unchanged data; project public documents once per publication. |
| [artists.ts](apps/web/lib/queries/artists.ts): short route identity used React.cache without persistent Next cache | Implemented candidate: normalized persistent 60s lookup, existing artists tag, errors thrown rather than cached as 404. |
| [track page](apps/web/app/(main)/tracks/%5Bslug%5D/page.tsx): metadata, cookies, public bundle, artist/album and recommendations | Split public document from authenticated viewer state; preserve editor and navigation behavior. |
| [catalog page data](apps/web/lib/catalog/page-data.ts): live Deezer reads | Decouple provider enrichment from visits; verify provider storage/redistribution terms before exporting metadata or artwork. |
| [sitemap](apps/web/app/sitemap.ts): dynamic route; four origin reads behind one-hour cache | Generate XML from the same complete published route set; preserve reviewed-track indexing policy and canonical redirects. |
| [like handler](apps/web/app/api/reviews/%5BreviewId%5D/like/route.ts): broad feed/reviews tag invalidation | Measure and narrow dependency fanout; do not replace correct invalidation blindly. |
| [rate limit](apps/web/lib/rate-limit.ts): DB RPC and fail-open behavior | Apply edge abuse controls before origin, retain app authorization and per-user write limits. |
| [next config](apps/web/next.config.ts): 14 small sizes, 11 quality values, AVIF/WebP, remote providers | Measure used image variants before reducing configuration; precompute OG images where rights allow. |
| [public fetch](apps/web/lib/supabase/public-fetch.ts): 3s budget, 8 concurrent reads, 32 queued | Keep bounded failures; limits are per process, not global. |

Existing positives: explicit public client, retry disabled, bounded public I/O, canonical IDs, SEO and crawler policies, existing llms.txt, query cache and integration tests. Do not rewrite the product, recommendation engine or Supabase schema simply to change hosts.

## Changes in this candidate

- Persistent artist route identity cache (narrow interim fix; not zero database reads). Short IDs are normalized, legacy 8-char prefix behavior and ambiguous/missing results preserved; origin errors still throw. Negative/ambiguous cache lifetime is up to 60 seconds; test newly published artists and invalidation.
- Added dependency-free publication route-index prototype and fixtures. Only compact canonical music/review paths and public profile paths are supported. Known alternate slugs resolve by type + ID, random IDs miss without I/O, invalid/expired index cannot assert absence. It is deliberately NOT wired into the proxy or built from production data. Legacy aliases, case variants, trailing slash normalization, query-bearing URLs, and content revocation need separate routing work. It is not an authorization check.
- Added regression tests for artist cache key normalization and origin failure recovery.
- Branch-only auto-deploy suppression in root vercel.json; no direct deployment call. Keep existing cron and region. Confirm effective project root/integration before opening PR; remove obsolete deployment config at cutover. No PR opened to avoid CI. Commit uses skip ci.

## Target architecture

Keep Supabase as transactional source of truth. Use a public publication model separate from private application reads. Start with a single publisher and a versioned manifest, not new services by default.

1. Export only explicitly public/indexable documents from a reviewed projection; derive canonical identity, HTML, metadata, sitemap, JSON and optional Markdown from the same version. Do not export raw DB records, private profile data, likes/bookmarks, drafts, tokens, or unpublished reviews. JSON/Markdown must not disclose more than HTML.
2. Publish immutable assets and a small current-version pointer. Build against a stable publication version; validate counts, visibility, collisions, checksums and cross-links before activation. Failed/incomplete publication leaves prior valid version; never conflate missing with unavailable. Initial release can use a manually generated snapshot; no runtime database fallback for crawler reads once the authoritative index is complete.
3. For frequently changing content, assess versioned R2 objects with CDN cache, bounded incremental writes and pointer switching; for stable assets use Workers Static Assets without run_worker_first where safe. Do not deploy full app on every review. Maintain idempotency, out-of-order event rejection and retry budget. Cache keys exclude irrelevant tracking parameters; separately handle RSC, cookies, authenticated requests and allowed pagination parameters. Do not cache Set-Cookie or viewer state.
4. Privacy revocation is a release blocker: on deletion/visibility change remove documents, tombstone IDs and purge every HTML/JSON/OG/CDN variant and historical public versions. Define maximum revocation latency; do not serve stale copies of withdrawn content. Use a conservative failure policy and test races across PoPs. No service-role credentials in public runtime.
5. Preserve Supabase OTP/passkeys, original RP ID/origin, callbacks, RLS and write authorization. Private Feed and search remain dynamic when needed. Keep public browsing useful without triggering writes or provider enrichment. Rate limit unbounded anonymous search/provider resolution at edge; allow verified search crawlers according to policy. robots.txt is guidance, not enforcement.
6. Cloudflare: evaluate vinext for existing Next 16.3 app; official current docs recommend it and list proxy support, while OpenNext documentation lists Node middleware unsupported. Neither is proven compatible here. Keep Next development path, verify Sentry, images, server actions, RSC, cache semantics, Node APIs and cron replacement. No framework rewrite until compatibility spike proves need. Set per-Worker CPU bounds and targeted traffic limits; avoid account-wide shutdown that impacts SOMA.

## Verification and release gates

- First run focused tests: pnpm --filter web exec tsx --test lib/publication/route-index.test.ts lib/queries/music-io.test.ts; then lint, typecheck, one reviewed build; reuse CI only if necessary. The current environment has no installed repo dependencies/pnpm. Isolated prototype verified: copied the two committed files into a temporary environment and matched their Git blob SHA-1 hashes to the remote files (b7738e9 and c192d08). Node 22.16.0 with --experimental-strip-types passed all 6 tests, including 10,000 unknown route identities (28.7 ms in this local fixture; not production latency). No database or network dependency is used by the index. Direct repository download failed because the environment cannot resolve raw.githubusercontent.com; the hash-matched copies avoid claiming a checkout or full build. Artist cache tests are authored but not executed; full tests, browser, build, deployment and historical metrics remain unverified.
- Reconcile older branches fix/public-read-cache-recovery and perf/public-read-reliability before integration; not inspected here.
- Obtain historical request counts, ISR read/write units, middleware/function invocation and active CPU, transfer, image transforms, paths/statuses, bot classifications and deployment/build usage. Compare user traffic with verified bots and unknowns, not inferred identities. If unavailable, reproduce old and candidate on same fixture and workload; do not stress production.
- Fixture crawler: 10k random valid IDs, known IDs, HEAD, repeat hits, old aliases, malformed URLs, tracking params, private paths, paginated reviews, multiple cache locations, expired/incomplete manifest, delete/privacy revocation. Instrument origin attempts and enforce zero Supabase/Deezer calls for published anonymous documents and authoritative misses. Record request counts, cache hit ratio, CPU, bytes, P50/P95/P99, error counts and publication cost. The zero-read requirement applies to public documents, not legitimate private actions or live search.
- Compare public HTML/metadata/canonical/robots/sitemap and status codes to baseline; verify unauthenticated/authorized/expired cookies, passkeys, OTP, profile and review publishing, edit/delete, recommendations, mobile Safari and RSC. Test stale content and recovery.
- Restore francozeta.com independently first; no portfolio changes in this branch. Use a separate Cloudflare preview and validate before DNS. Kocteau preview must not alter production; keep SOMA isolated. No Vercel builds or production changes requested.
- Review checkpoints: data projection and visibility contract; publication invalidation/revocation; adapter compatibility; edge traffic cost; one preview; explicit maintainer approval before DNS or production. Roll back the app or pointer only if it does not resurrect removed content.

## Open questions for next reviewer

- Is the extra artist cache useful versus simply deleting that runtime route read once publication lands? Is the 60s negative cache acceptable and are existing artist writes invalidating the tag?
- Can existing sitemap filtering be reused as the publication source without making indexability equivalent to authorization? Which public profile/review rules need explicit SQL/RLS tests?
- Can the root remain both anonymous landing and authenticated Feed without cache ambiguity, or should routing use a distinct private target while preserving product URLs?
- Can a single object publication workflow cover our small catalogue without R2/Queues, and what change volume makes incremental delivery necessary?
- Which older branch fixes overlap? Which current data/API reads can be deleted rather than layered over?
- What actually exhausted the provider allowance? Do not equate READY with live, no logs with healthy, or architecture hypotheses with proven billing attribution.

## References

- https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/
- https://developers.cloudflare.com/workers/static-assets/
- https://developers.cloudflare.com/workers/static-assets/binding/
- https://vercel.com/docs/project-configuration/git-configuration
