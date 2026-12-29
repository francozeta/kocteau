# FIX — Kocteau infrastructure recovery

Date: 2026-12-15 (Lima). Baseline: `main` at `fa81fbb0a6a9ad6ad1019a293345fc73ffba504a`. Candidate: `perf/publication-recovery`.
Status: source candidate, not deployed. Review before opening a PR. No production, DNS, database schema or authentication changes.

## Incident and evidence

The public project was previously observed with live=false despite a READY production deployment. Billing history returned costs_not_found (404); the attempted historical observability query returned 400. Those failed API queries are superseded for team-level attribution by the maintainer-provided dashboard audit below; they still explain why this branch has no independent per-route historical measurements. No measurements of the new architecture are claimed.

### Measured incident — dashboard audit supplied 2026-12-15

Period: 2026-11-14 through 2026-12-14. [CPU usage by project](https://vercel.com/franco-zetas-projects/~/usage/vercel-functions-fluid-cpu-duration?from=1794715200000&to=1797307200000&view=Projects).

| Metric | Reported value |
|---|---:|
| Team active CPU | 4h 4s / 4h |
| Kocteau active CPU | 3h 31m (~88.1% as reported by dashboard audit) |
| SOMA staging CPU | 16m 9s |
| Portfolio CPU | 11m 3s |
| Kocteau ISR write units | 83,058 |
| Team ISR write units | 83,573 |
| Kocteau share of ISR writes | 99.38% (calculated) |

CPU times are reported at mixed rounding precision; do not infer exact attribution from the rounded subtotals. ISR write units are metered cache units, not a count of page regenerations. The incident establishes CPU exhaustion and concentration in Kocteau; it does NOT establish bot causation, CPU per path, or that ISR write allowance was exhausted. Historical visits were reportedly available but Hobby no longer retained route-level CPU for the affected period. The dashboard figures and recovery status are transcribed from the supplied audit summary; the full attachment was not accessible in this session.

Priority experiments (same fixed workload and fixture, instrument actual origin requests and CPU):
1. Like/unlike: compare broad feed/reviews invalidation against targeted dependency invalidation; verify aggregate consistency and all affected views.
2. Canonical anonymous crawler/HEAD reads: compare proxy existence request versus authoritative published route index; check hits, random misses, expired/incomplete manifests, redirects, privacy revocation and identical SEO.
3. Search: audit the reported local + remote request per term. Measure typing, cancellations, deduplication, repeated terms, local hits and explicit remote expansion. Preserve discovery quality; do not remove provider search blindly. Test debounce, normalized keys, bounded remote fallback and edge abuse limits.
4. Treat artist-cache changes as secondary to these three measured hypotheses. No aggressive bot blocking without evidence; never cache session-specific responses.

### Recovery status reported by maintainer

- Portfolio and both CV versions reportedly respond on Cloudflare: https://francozeta.francozeta.workers.dev/ ; https://francozeta.francozeta.workers.dev/cv-es.pdf ; https://francozeta.francozeta.workers.dev/cv-en.pdf . Verify actual document contents, headers, links and canonical production domain before DNS; portfolio recovery is no longer starting from scratch.
- Existing Kocteau test Worker reportedly returns 404 for root and sitemap. Diagnose routes, asset manifest and adapter entrypoint first; reuse the existing preview if feasible. A Worker responding is not a successful preview. Validate root, sitemap, public documents, auth and cross-user cache isolation before any cutover.
- No DNS/production changes or builds/Actions reported in the audit. This documentation update does not deploy or change configuration.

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

- First run focused tests: pnpm --filter web exec tsx --test lib/publication/route-index.test.ts lib/queries/music-io.test.ts; then lint, typecheck, one reviewed build; reuse CI only if necessary. The current environment has no installed repo dependencies/pnpm. Isolated prototype verified: copied the two committed files into a temporary environment and matched their Git blob SHA-1 hashes to the remote files (b7738e9 and c192d08). Node 22.16.0 with --experimental-strip-types passed all 6 tests, including 10,000 unknown route identities (28.7 ms in this local fixture; not production latency). No database or network dependency is used by the index. Direct repository download failed because the environment cannot resolve raw.githubusercontent.com; the hash-matched copies avoid claiming a checkout or full build. Artist cache tests are authored but not executed; full tests, browser and build remain unverified; historical project-level metrics are now reported above, but per-route attribution is unavailable.
- Reconcile older branches fix/public-read-cache-recovery and perf/public-read-reliability before integration; not inspected here.
- Preserve the supplied historical project CPU and ISR write-unit baseline; obtain remaining request counts, ISR read units, middleware/function invocation, transfer, image transforms, paths/statuses, bot classifications and deployment/build usage where retained. Compare user traffic with verified bots and unknowns, not inferred identities. If unavailable, reproduce old and candidate on same fixture and workload; do not stress production.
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
- Which workloads explain the measured CPU exhaustion and ISR write concentration? Do not equate READY with live, no logs with healthy, or architecture hypotheses with proven route-level billing attribution.


## Follow-up: cost-first delivery and community evidence

### Candidate change: narrow like invalidation (e7a5255)

The like route now marks the affected review UUID and canonical route identity stale instead of globally marking feed and reviews stale. RPC, rate limit, permissions, analytics and authoritative response are unchanged; useReviewLike already updates TanStack Query optimistically and reconciles the result. Public feed, profile and entity lists retain time-based refresh. This is an intentional candidate trade-off: another browser may see an older count or ordering until a list refreshes (feed TTL configurable 60–3600 seconds; stale-while-revalidate is not a hard freshness guarantee). Review creation/edit/deletion invalidation is unchanged. The eight-character canonical tag can include colliding prefixes. Revert this change if list freshness/ranking regressions outweigh saved CPU.

Verification gates: same fixture and mixed users; toggle a review, verify mutation response and optimistic rollback; count origin reads and cache writes for unrelated review A versus liked review B, across feed, author and entity lists. Test UUID, 8/12-character aliases, list convergence and auth. No integration or browser tests executed for this change; no measured saving claimed.

### Comparable developer reports (not causal evidence for Kocteau)

- https://github.com/vercel/next.js/discussions/81967 — developer attributed high CPU to automated scans; measure unique-path workloads rather than assuming bots.
- https://www.reddit.com/r/vercel/comments/1vjwzvg/vercel_free_tier_almost_maxed_out_because_of/ — report of user-specific bookmarks defeating public caching; audit cookies/viewer state at render boundaries.
- https://github.com/vercel/next.js/issues/93210 — report of router.refresh and viewport prefetch increasing ISR writes after a Next 16 upgrade. Kocteau uses router.refresh in retry, delete/create review and onboarding/profile flows, not in the inspected like hook. Test mutation and navigation network traces before removing required refreshes.
- https://vercel.com/academy/optimize-your-vercel-account/isr-writes — event-based invalidation rather than short timers.
- https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/ and https://github.com/cloudflare/vinext — vinext is the current recommended path; compatibility checks mandatory. Preserve Next source and lock versions; no speculative dependency upgrade.

### Search: preserve existing recovery work

Discovery uses default 300ms debounce, local and remote queries in parallel, stale-result hiding, AbortSignal, disabled automatic retries and fresh-only re-fetch on mount/reconnect. Existing server tests assert seven origin reads for uncached broad all-scope local query. Remote all-scope fans out to three provider search branches, with separate canonical entity-link lookup. Do not undo partial-results UX or shared lookup protection. Next experiment: compact public catalog index, followed by bounded provider search when local coverage is insufficient or user explicitly expands; compare rank/recall, time to first selection, stale/error states, per-keystroke requests and CPU. No search changes in this iteration.

### Cloudflare decision and deployment gates

Read-only inspection: kocteau-edge-probe exists, one listed version, no bindings or Node compatibility flags, with full log and trace sampling. Not evidence of a functioning app deployment; do not mistake a probe for the definitive Worker. Do not modify it or SOMA. Choose one isolated full-app preview after compatibility spike. Stable assets should bypass Worker code wherever safe (https://developers.cloudflare.com/workers/static-assets/). Workers Cache can avoid code execution on hits but charges standard Worker request rates when enabled, including normally free static asset requests (https://developers.cloudflare.com/workers/cache/). Avoid enabling it globally; isolate private state and measure total CPU, requests and storage. The publication pointer needs versioning, revocation and a complete authoritative index; offline prototype does not serve full public documents.

A full reproducible app build, compatibility check and browser verification require checkout and dependencies. No DNS, production or deployment changes made. No new full-app preview generated in this iteration.

## References

- https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/
- https://developers.cloudflare.com/workers/static-assets/
- https://developers.cloudflare.com/workers/static-assets/binding/
- https://vercel.com/docs/project-configuration/git-configuration

## Cloudflare preview preflight (2026-12-15 Lima)

Requested target: Worker named kocteau, in confirmed account subdomain francozeta.workers.dev. The intended URL is https://kocteau.francozeta.workers.dev/ (not yet deployed). Cloudflare's repository configuration autofill successfully read the recovery branch: pnpm, root build script turbo run build, no Worker configuration or deploy tool detected. The existing probe has no build triggers. Direct Git checkout in the current execution environment fails DNS resolution for github.com; pnpm is absent. Do not spend build minutes compiling the unadapted Next app. Next action: in a network-enabled checkout of the recovery branch, run vinext compatibility/migration in apps/web following https://developers.cloudflare.com/workers/static-assets/migration-guides/vercel-to-workers/nextjs/ ; review generated configuration, pin dependencies and lockfile, set Worker name kocteau and preview-only environment/bindings, check required public and private env separately, build once and deploy to workers.dev. Cloudflare Workers Builds is an alternative to GitHub Actions once the reviewed config and repository connection are ready. Do not run cron or production writes from preview; no DNS change. This preflight created no Worker, trigger, deployment or DNS record.

### Native Workers Builds attempt (2026-12-15, Lima)

Cloudflare repository connection created successfully and an empty, non-public Worker resource named `kocteau` reserved. No version is deployed and workers.dev is disabled. The legacy create-trigger API returned HTTP 400; the current Worker build-configuration API succeeded. Reused the existing generic Workers Builds credential reference, not the SOMA-specific token. Connected only `perf/publication-recovery`. Started a single manual compatibility build, ID `e0de6296-2c39-4a78-a378-2540b21acb67`. It runs pinned vinext 1.4.8 check and noninteractive init in apps/web, generates docs, and attempts build:vinext. It intentionally uses fixture-only public environment values, no prerender/cache/image service provisioning, and an echo-only deploy command. No real app or placeholder is published. This is a compatibility gate, not a candidate runtime configuration or performance test. Actual app requires reviewed generated configuration and lockfile, persistent cache decision, public build values, isolated staging environment and runtime bindings; no Kocteau staging Supabase project was found in either connected account. Production DB remains unchanged. Trigger path narrowed to .cloudflare/manual-build after queuing to avoid normal commits causing builds. Inspect build logs and review compatibility before starting another build or enabling workers.dev. No Vercel deployment, GitHub Actions, production DNS or SOMA changes.


## Ordered delivery — 2026-12-16

### Stage A (active): stabilize Cloudflare, preserve product

The first native build failed on pnpm's intentional dependency-script protection, not on a demonstrated application compile error. The vinext check reported 95% compatibility (28 supported, 3 partial, 0 unsupported), 11/11 import families, 37 pages, 6 layouts, 49 handlers and proxy.ts. Partial: images without an optimizer, Turbopack loader rules, Sentry build integrations. This is a static compatibility scan, not proof of runtime parity. The initializer upgraded React/ReactDOM 19.2.7 to 19.3.1 and resolved vinext ^1.4.9, @vinext/cloudflare ^1.5.1 and other packages despite the initializer being invoked at 1.4.8. The changes occurred in an ephemeral build checkout, not in the repository. Documentation generation checked 34 pages and 183 links. pnpm rejected workerd@1.20261208.1's install script. Candidate commit b172e8c adds only workerd to allowBuilds; all existing package-script restrictions remain. Review the final resolved version, postinstall provenance and lockfile before integration; do not broadly approve scripts or disable security policies.

One manual compatibility build 9bde2c02-947e-4311-8d36-6b60d8c6907c was queued at that exact commit. No deployment command executes; fixture-only variables and existing path filter remain. Do not confuse a successful compatibility build with a usable preview. Capture results before another attempt; generate and review adapter config and lockfile once in a network-enabled checkout, pin versions, commit those changes and make routine builds frozen and non-mutating. No new product features until build and runtime parity.

Environment: use the existing environment contract (docs/security/environment.md). Public URL and publishable key are needed at build time and as applicable at runtime. Use the staging project's own values, not production credentials, for write/auth tests. The connected accounts contain the existing healthy Kocteau production database but no dedicated staging Kocteau project; do not provision a paid project without owner approval. A read-only public preview against production requires explicitly enforced read-only behavior, no privileged secret, no auth mutations or cron; it is not a substitute for staging verification. The fixture build does not need real credentials. For a full isolated runtime, configure NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and only where the verified feature requires it, server-only SUPABASE_SECRET_KEY (or legacy SERVICE_ROLE_KEY). Store secrets in the Worker dashboard's encrypted secret fields; never commit or paste into a chat or build log. Keep cron disabled, Studio proposal generation disabled and optional telemetry off until validated; configure dedicated preview callback/RP origin settings only after reviewing existing auth policies. Verify the full preview on workers.dev, auth/OTP/passkeys, canonical SEO, RLS, cache isolation, provider search, assets and mobile navigation before production approval. No DNS changes in this stage without explicit approval.

### Stage B (next, deferred): publication-first, agent-friendly Kocteau

Preserve a human-led music review/discovery product. Separate transaction source (Supabase), publication model and delivery. One explicitly authorized, versioned public projection generates equivalent HTML, Markdown, JSON and link metadata; use direct Static Assets for stable documents and consider incremental object storage only when publication volume warrants it. No additional DB, queue, KV or service by default. Prefer small linked documents over a huge dump. Candidate routes: existing /llms.txt, /robots.txt and /sitemap.xml, /catalog/index.json, /tracks/{canonical-slug}.md, /artists/{canonical-slug}.md and /reviews/{canonical-slug}.md; JSON equivalents only where useful. /openapi.json only if an actual public API is intentionally introduced. Treat llms.txt as discovery guidance, not guaranteed visibility. Preserve current crawler policy, canonicals, attribution, provider licensing, user consent and deletion/privacy revocation. Markdown must not reveal extra fields, private data or hidden instructions. No content invention. Use a single publisher with idempotency, bounded work, complete-index verification, atomic activation and revocation-aware rollback.

Proposed acceptance budgets: zero DB/provider reads for published anonymous documents and authoritative misses; zero Worker execution for eligible direct static assets; zero origin reads for local published search; no crawler-triggered regeneration; no shared cache of session/private content; one review mutation affects only its actual dependencies. Track CPU/request, total CPU, subrequests, cache writes, egress, publication cost, time-to-visible-update, and p95/p99 on matched fixture workloads. Measure search quality before replacing the current provider phases. Treat these as goals, not achieved metrics. Keep tests and architecture contracts near existing docs rather than creating duplicate instruction files. Stabilize Stage A before implementing Stage B.

References: https://vinext.dev/docs/getting-started/migrating ; https://vinext.dev/docs/deploying/cloudflare ; https://pnpm.io/11.x/cli/approve-builds ; https://developers.cloudflare.com/workers/static-assets/ ; https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/


### Cost boundary and second compatibility result — 2026-12-16

Owner decision: Cloudflare-first, Supabase Free only. No additional paid Supabase project; preserve the existing Kocteau and SOMA databases, Auth, RLS and migrations. For isolated auth/write testing use local Supabase with synthetic fixtures, not a new cloud subscription. Use Cloudflare Static Assets for eligible public content and consider R2/D1/KV only if a measured need justifies them; do not migrate PostgreSQL or authentication during recovery. No paid product provisioning or account-wide changes. A public read-only preview against real data still requires an explicit read-only boundary and no privileged credentials; full production cutover requires separate validation.

Build 9bde2c02 stopped with failure after workerd postinstall succeeded, docs generation passed (34 pages, 183 links), and Vite transformed 1,288 modules. The new blocking error is 20 MDX module errors from vinext:mdx: no MDX plugin configured. The existing Next config uses @next/mdx, which is insufficient for Vite here. Official vinext and MDX docs recommend @mdx-js/rollup. Patched only the dedicated Cloudflare compatibility trigger to install exact @mdx-js/rollup@3.1.1 after init; this is an ephemeral diagnostic, not a durable lockfile change. Started one manual fixture build c6961c70-f91f-4b30-b45a-067689a8f86a at 98bc8d10dc8aad90524af6de2dd2910df72c401b. Deployment remains echo-only; path filter remains .cloudflare/manual-build; no production credentials, DNS, GitHub Actions, Vercel or SOMA changes. Do not run another blind retry; inspect its result and persist reviewed dependency/config/lockfile before deployment. References: https://github.com/cloudflare/vinext ; https://mdxjs.com/packages/rollup/ .


### Architecture challenge and validation — 2026-12-16

Stage A update: Cloudflare build c6961c70-f91f-4b30-b45a-067689a8f86a reports stopped/success. Logs show generated .cloudflare/output/v1 Worker bundles and the deploying phase completed. Deploy command was echo-only, so this proves a compatibility compilation with fixture values, not a real deployed version, functional auth, SEO parity, cache safety or CPU reduction. The ephemeral init and MDX install have not been persisted as reviewed config and lockfile. No new build or deployment in this review.

Stage B design review (deferred): approve publication-first and selective client interactivity; reject raw MDX as a public delivery format or a replacement for canonical routes. Trusted repository-authored MDX can remain; sanitize user-authored Markdown as data, never evaluate it as MDX/JS. Generate HTML, text/markdown and optional JSON from a single visibility-filtered projection. Keep HTML as primary canonical and avoid duplicate-indexing formats; Markdown discovery is not an SEO guarantee. Start with a stable anonymous document cohort and compare against existing runtime. Do not force a framework rewrite or PostgreSQL-to-D1 migration.

Code evidence and release blockers:
- proxy.ts currently rewrites guest root to /home, handles Supabase cookies, and serves authenticated root Feed private/no-store. A direct static root would bypass this behavior; keep the root Worker-managed until a separately validated public/private navigation contract exists. Same caution for auth callbacks, RSC, and legacy aliases.
- apps/web/app/(main)/reviews/[reviewId]/page.tsx combines public review data with getCurrentUserId, getCurrentViewerProfile, getReviewViewerState, viewer flags, canManage and editSeed. Never export the existing rendered authenticated tree as a public asset. Build a deliberately public DTO and separate client interaction state; keep write authorization on API/RPC/RLS. Avoid N+1 island requests; batch viewer state for visible reviews, fetch comments only on appropriate intent/visibility, preserve UX and accessibility. Keep public counts as timestamped snapshots with authoritative mutation reconciliation and bounded freshness, not a guarantee of real-time counters.
- Existing llms.txt already declares public canonical targets and excludes private/write surfaces. Extend links only after documents exist and have parity. No agent-only fabricated content or private metadata. Preserve provider redistribution constraints.
- The route-index prototype is offline only, handles a narrow grammar, rejects expired indexes, and does not authorize reads. Do not assume its misses imply a real 404 until completeness, visibility and alias coverage are proven. Preserve 308 redirects; an unknown ID cannot become an unbounded origin fallback. Avoid serving an SPA 200 for missing pages.
- Direct asset hits can bypass Worker execution only if routing permits; asset-first also bypasses auth/logging/rewrites. Use direct assets exclusively for intentionally public content with appropriate version/cache controls, not the whole app. Static Assets are version/deployment bound; avoid rebuilding for every like. Mutable public documents may need an incremental publisher and object storage, but price and operational complexity must be measured first. R2 CDN cache may retain deleted objects and negative responses; purge HTML, Markdown, JSON, OG and alias variants; never expose historical versions that resurrect withdrawn content. Immediate revocation requirements may require a Worker check for mutable user content rather than zero-CPU asset delivery. Do not promise both strict instantaneous revocation and unconditionally direct static assets.
- Measure total cost (reads, CPU, invocation count, storage ops, publication writes, transfer, build minutes) per 1,000 matched visits and per 100 mutations, cold/warm, guests and authenticated, normal/unique unknown paths. Illustrative test: 1,000 reads at four DB reads each = 4,000 origin calls baseline; published asset hits can target zero, not observed yet. Compare page payload, LCP/INP, client request count, correctness, publication lag, cache isolation, deletion race and failure rollback. Use fixtures, not production stress. No target percentages represented as measurements.

References: https://developers.cloudflare.com/workers/static-assets/routing/worker-script/ ; https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/ ; https://developers.cloudflare.com/r2/reference/consistency/ ; https://docs.astro.build/en/concepts/islands/ ; https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics .

### Reproducible configuration capture (2026-12-16)

The successful fixture build did not persist its generated configuration. Local Git checkout still fails DNS; Cloudflare can clone and install. Added `apps/web/scripts/capture-cloudflare-config.mjs` (0e7b8ed) to pin changed direct dependencies to their installed versions, regenerate the lockfile and emit a compressed, checksummed allowlist of generated config files for review. It refuses non-fixture Supabase URLs and does not export environment files. The long inline build command was rejected (HTTP 400); the short script-based trigger update succeeded. One manual capture build `0b185d1a-d4c2-4fe7-ae26-3c9dc80594b4` is queued. This is configuration preparation, not full compilation or publication; deploy is echo-only. Inspect complete capture, verify hashes and review dependency/config diffs before committing generated files. Then change normal build to frozen-lockfile install plus build, and verify an isolated preview. No additional paid Supabase project, no secrets needed for this step, no Vercel or GitHub Actions, no DNS or SOMA changes.


### Local migration candidate and traffic policy — 2026-12-16

Capture build 0b185d1a stopped/success. Retrieved all 114 chunks (204352 base64 bytes), decompressed and verified all eight SHA-256 hashes against its manifest. Commit 313e6c7 persists the generated package.json, vite.config.ts, cloudflare.config.ts, web .gitignore and 536945-byte pnpm-lock.yaml (SHA-256 2c256f75a0e2d8203e00fbdffb336bcafb3ba0b0502aec43b6c7837df3208bbf). Direct adapter dependencies pinned, including vinext 1.4.9, @vinext/cloudflare 1.5.1, React 19.3.1, Vite 8.3.0 and @mdx-js/rollup 3.1.1. The previous fixture compile succeeded before this capture; frozen install and runtime parity of the committed candidate still require validation. Keep existing Next scripts as a rollback option. No full cloud build or deployment triggered by this step. The capture command remains manual and echo-only; after local validation replace it with a reproducible build/deploy command before publication.

Local test on a network-enabled checkout:
```sh
git fetch origin
git switch perf/publication-recovery
git pull --ff-only
corepack enable
pnpm install --frozen-lockfile
pnpm docs:check
# With Docker running:
pnpm supabase:start
pnpm supabase:status
# Create apps/web/.env.local from .env.example without overwriting existing env;
# set local URL and publishable key from supabase status, site localhost:3001.
# Disable optional Sentry and Studio; leave privileged production secrets out.
pnpm --filter web dev:vinext
```
Open http://localhost:3001. Use separate local data for write/auth tests; a production public key is not a read-only sandbox. Do not use production service-role credentials, deploy commands, linked database commands or reset existing databases during local verification. Public variables are inlined at build time. Server-only variables need explicit Worker binding declarations and runtime secret configuration when required; not all local .env values become runtime bindings. No production secrets in logs or Git. Test local build and preview with docs generated. Verify cookie isolation, routes/SEO, media, Search/Discovery, OTP/passkeys on test origins, errors, mobile navigation, and measure cold/warm request fan-out. Production canonical metadata intentionally remains kocteau.com. Preview should be access-restricted or noindex before external exposure.

Traffic and analytics: preserve legitimate search crawlers and user-directed agents; block/throttle abusive patterns, not all bots or all AI user-agent strings. robots.txt is discovery policy, not a security boundary. Start with request/security metrics, verified-bot categories where available and an independent browser Web Analytics beacon for the final domain; neither edge requests nor JS beacons establish unique humans. Browser automation can execute JavaScript. No custom per-hit database inserts, no analytics beacon in local/preview, no double tracking or fabricated human counts. Gate old Vercel layout beacons to Vercel production; do not yet remove packages or other tracked events until usage is audited. Cloudflare zone WAF and bot features depend on zone plan, not Workers Paid; review permissions, verified bots, IP/rate limit availability and preview hostname coverage before activation. Do not turn on blanket challenge or account-level spending kill switches that affect SOMA. Prioritize expensive anonymous search/provider endpoints, malformed identifiers and auth abuse; design per-route limits from measured legitimate traffic, safe 429 behavior and cache-aware request handling. Test SEO, OTP, accessibility and real browsers before enforcing. Preserve private/no-store content. For future publication, serve immutable public assets without Worker execution, validate revocation on mutable content, and bound expensive origin calls. No bot rules or analytics site activated yet. References: https://developers.cloudflare.com/web-analytics/faq/ ; https://developers.cloudflare.com/use-cases/solutions/stop-malicious-bots/ ; https://developers.cloudflare.com/bots/concepts/bot/verified-bots/ ; https://vinext.dev/docs/deploying/cloudflare .

### Owner laptop verification — 2026-12-16

Owner's Windows terminal confirms frozen pnpm 11.21.0 install passed supply-chain policy (1413 entries), 1178 packages installed, docs 34 pages/183 links, local Vite development and production build/preview served. Screenshot confirms authenticated feed and covers render at localhost:4173. Preview logs: guest root 424 ms, authenticated root request 1076 ms, public starter/review reads 1641/1656 ms, authenticated feed task 1101 ms; search/reviews/profile/canonical track responses 200, but some may be prefetches and these are not cloud metrics or complete journeys. No production passkey or mutation validation. Logs show POST /api/analytics/events 200 (1282 ms) and 15 Vercel URL warnings. Code confirms the endpoint authenticates and schedules analytics_events inserts, with server Vercel forwarding; HTTP 200 alone does not prove insert success. Added explicit opt-in NEXT_PUBLIC_KOCTEAU_ANALYTICS_ENABLED=1 for client enqueue, API and shared server writer; default off. Non-Vercel production does not forward events to Vercel. New flag must be explicitly enabled only after production metrics policy is reviewed; do not enable on local/preview. No deletion of historical events. Rebuild/retest necessary; no new cloud deployment, DNS or database changes.

### Public traffic protection candidate — 2026-12-16

Owner requested performance/abuse controls before DNS cutover. Added a Cloudflare-only Worker entry that delegates unchanged to vinext, with native approximate per-location rate limits by CF ingress IP and route class (180 document reads/minute, 120 expensive reads/minute, separate namespaces). These are initial unmeasured thresholds, not global hard caps; NAT/shared IP and distributed abuse remain tradeoffs. Returns retryable no-store 429 on limit and 503 if binding fails; no new Supabase RPC per request. Static chunks still bypass Worker when eligible. Malformed provider/discovery IDs receive cheap 404; valid canonical and legacy routes remain intact. Existing crawler-specific track resolver rejection is now private/no-store to avoid cache poisoning; no blanket block of agents. robots disallows noncanonical /search/ discovery paths while keeping /search and canonical public documents. For anonymous crawler/HEAD existence lookups, replace persistent revalidation of attacker-controlled IDs with bounded 512-entry isolate-local identity hints (positive 5 min, negative 15 s, no failed lookup caching). The page still owns correctness/auth; this is not an authoritative index. Authenticated requests skip anonymous existence preflight. No cross-request promise sharing added. Unit tests cover classification, valid/malformed provider IDs and expiry/eviction; full local build/runtime and actual binding behaviour still need verification. Cloudflare zone query for kocteau.com returned no visible zones; no WAF, DNS, production or SOMA changes. Before custom domain cutover, add scoped zone-level rate limiting ahead of Worker execution for nonverified expensive traffic; preserve verified search crawlers and test humans/agents/SEO. Cloudflare native bindings are approximate per location and do not avoid Worker invocation; zone WAF is a separate layer. No claim of measured cost savings. References: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ ; https://developers.cloudflare.com/cf/projects/config-explorer/ ; https://vinext.dev/docs/guides/tracing ; https://developers.cloudflare.com/waf/rate-limiting-rules/ .


## Simplification and crawler admission — 2026-12-16 (Lima)

The following supersedes earlier candidate status, not the incident evidence above. Source commits `c154f0a` and `7188099` on `perf/first-paint`. Remote build `d8207874-1778-436a-9bdc-ada2695ab583` requested against `7188099`; validation pending as of this entry. Previous protected previews remain at invariants and first-paint; the last verified first-paint build was `a611910` (343 tests, lint, types, build). No production deployment or DNS delegation.

| Recovery item | Status / evidence |
|---|---|
| Narrow like invalidation | Implemented in apps/web/app/api/reviews/[reviewId]/like/route.ts; per-review and canonical tags only. Cross-view freshness is intentionally bounded by existing TTL; no measured ISR savings yet. |
| Crawler existence preflight | Removed publicRouteExists and its isolate-local hint cache from proxy. Route pages already resolve canonical identity. Malformed compact/legacy/profile and provider IDs rejected without origin access. Valid-looking random IDs may still reach canonical resolution; no zero-read claim for those. |
| Crawler interactive reads | Shared deniedPublicRead gate rejects declared crawler GET/HEAD search, provider resolvers, live search APIs and discovery map before limiter/origin. UA is not authentication or a rate-limit exemption. Canonical content, robots, sitemap, docs and OG remain reachable. robots disallows /search; training bot policy retained. |
| Native edge limits | Existing 180 document and 120 expensive reads/minute/IP, per location and approximate. No global hard budget or measured production bot attribution. |
| Zone WAF | Created and enabled custom rule 93890b0ac7e941838ac53bb0ae408e09 in ruleset 1dba8e266f664250a7c4adfc580817c1, scoped to kocteau.com and verified bots, GET/HEAD interactive search/provider paths. Canonical public content excluded. Zone 3dbe79aaec4ba68eea2e1477f13f82e2 pending; no live protection until delegation and proxy activation. No account-wide Bot Fight Mode or blanket agent block. |
| Static assets | Known public logo/background/marks/testimonials/sprite/static OG assets excluded from runWorkerFirst; no mutable user content excluded. |
| Client simplification | Native router.prefetch only for /home, /reviews, /search, /docs, /help on hover/focus. No custom timer/cache. Sentry SDK dynamically imported only when enabled; global error handler uses shared conditional loader. Early telemetry capture and actual chunk reduction still need validation. |
| Publication index | Prototype only. Do not use incomplete sitemap as an authoritative absence list. Complete projection, publication/revocation and zero-origin docs remain open. |
| Search | Earlier normalized/debounced parallel local/provider lanes preserved; no index rewrite or measured query-fanout reduction here. |
| Dependency separation | First-paint work deferred landing auth, footer animation, notification list and editor. Full guest shell/auth separation, Studio isolation and CSS-only motion conversion not done; preserve UX until measured. |

No new paid service, schema mutation, extra KV namespace, DNS change or GitHub Actions requested for this iteration. Build checks are docs, unit suite, ESLint, TypeScript, then production-mode preview deploy. Recheck public route status/canonical SEO, review availability, authenticated flows, real hover, LCP and initial JS. Do not promote until verified. References: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ ; https://developers.cloudflare.com/waf/troubleshooting/faq/ .

### Validation follow-up

Build `d8207874` caught one regression (342/343 tests): metadata image suffix was mistaken for a legacy entity ID. Commit `fcc4330` validates the parent document identity instead, with an additional regression test covering social images. Replacement build `0fc1287e-b8c5-45a5-92ca-667097f38fbb` passed 344/344 tests, zero skipped; docs check passed (34 pages, 187 links), lint/type gate completed and production-mode compilation started. Actual new preview deployment and browser acceptance remain unverified at this checkpoint. WAF rule re-read: enabled, zone pending. Prior preview remains the fallback until successful deployment.
