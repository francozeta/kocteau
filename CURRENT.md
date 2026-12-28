# Current Project State

## Stabilization — December 27, 2026 to January 26, 2027

Freeze new features. Improve reliability (45%), UX (30%), measured performance
(20%) and SEO/maintenance (5%) as planning targets, not quotas or measured work.
Use one functional PR at a time; require an isolated stress test and protected
preview before requesting production approval. Keep the UI, native navigation,
canonical URLs, identities and existing authorization intact. No synthetic
production load, new services, dependencies or unnecessary abstractions.

1. P0 — validate deployed #350, old iOS sessions, telemetry classification and release
   continuity ([#349](https://github.com/francozeta/kocteau/pull/349)).
   Stop on reproducible critical regressions or permission violations.
2. P1 — [#345](https://github.com/francozeta/kocteau/pull/345), preserve available
   Discovery results when a provider lane fails; retry only incomplete work.
3. P2 — Library represents explicitly added and reviewed music (deduplicate by
   canonical UUID); Saved represents bookmarked reviews. Publishing includes
   music automatically; deleting a review preserves an explicit Library
   association. No folders, collections or playlists.
4. P3 — measured performance only; P4 — review the unused renderer
   [#346](https://github.com/francozeta/kocteau/pull/346) last.
5. [#344](https://github.com/francozeta/kocteau/pull/344) remains blocked until a
   supported cache-admission solution or measured production harm justifies it.

Reuse local Supabase CLI and the existing CI/browser fixtures for intermittent
networks, provider outage, session expiry, cross-tab review mutations and
repeat Search/Library/Activity/profile navigation. Compare p50/p95, CPU per
request, database/provider reads, subrequests, cache and errors on equivalent
workloads; report gaps rather than inventing production results. Physical iOS
remains a separate acceptance check. Review the actual outcomes after 30 days.

## Search presentation candidate

Search uses the existing combined catalog response: up to twelve ranked rows,
with matching songs leading artist-name queries and artist/album context
remaining selectable. The [Discovery guide](./apps/web/components/discovery/README.md)
owns the responsive search rail, compact result metadata and empty/retry states.
Local: eighteen focused tests, lint, typecheck and isolated Chromium checks at
390/768/1280/1440px, including keyboard selection, Back, scopes and starter
restoration. No new catalog calls. The selected mobile canvas now uses one
identity/back/options row and a Home/actions/Search dock. Track actions use the
existing review and bookmark icons; artist/album retain Open, and Share sits
only in options. The original review composer is unchanged. Local fixture
checks at 320/390/768/1280px verify icon targets, focus/back/scopes and guest
auth gating; V8.1 hosted preview was deployed and reviewed. The next
candidate explores recommendations on a single activation and restores resolved
frames through native history. Isolated vinext browser checks at 390/1280px:
six redundant RSC requests became zero on the tested history sequence, with
six map lane requests unchanged. Query/scope, drag and shared seed URLs were
verified; 37 focused tests pass. The history preview was reviewed.
The next candidate fixes child pointer-capture cancellation during touch
browsing, supports two-axis swipes without entering a song, and adds a
truthful pending/empty state without changing the two recommendation lanes.
Trusted touch/mouse checks at 320/390/1280px keep URLs and map calls unchanged
during browsing, preserve search result scroll and show partial/failing/empty
fixtures correctly. Physical iOS and signed-in checks remain pending.

## Album editorial candidate

Local candidate `fix/album-editorial-layout` gives the album cover priority, keeps
the identity centered on phones, and replaces repeated track tiles with an
ordered list without a visible Tracks label, durations or playback controls.
Once the album identity scrolls behind the persistent header, its existing cover
appears at the center. The observer has no data requests and reverses on scroll.
Artist shelves and catalog reads are unchanged. Focused lint and TypeScript
pass; local guest scroll checks cover 320/390/768/1440px, missing artwork,
reversible scroll, track navigation and Back. Hosted preview and authenticated checks are still pending.

## Combined release

PR #336 includes #337. Keep the existing reading layout and test Back from
profiles, Search and Reviews. Track reviews retain their anchor and structured
ratings without a visible summary. Guest replies load automatically after hydration. Production received `aa6dc07`. The [deployment identity](docs/maintainers/release.md#deployment-identity)
returned 404. Use Workers CI metadata and route the file directly to static assets.
Check that the suffix matches the deployed commit and that the endpoint bypasses the app.

## Public indexability

Retire the public contributor documentation surface by product decision (December 23).
Keep repository Markdown, product Help/legal pages and changelog. The candidate removes
all docs routes, footer, sitemap and text-index references; the Worker rejects the
retired path before application reads. Local: 27 focused tests and 34 repository
Markdown sources checked, without generated output. Verify preview before promotion.

[Brand identity candidate](.plan/brand-identity-indexability.md): link the
existing portfolio Person and case study to Kocteau's site graph; brand-first
landing title, no hero or canonical changes. Live sitemap: 119 unique URLs;
Memory review 200/self-canonical. Unknown compact review 200/noindex remains
a separate streamed not-found investigation. Search Console selected
canonical and coverage remain unverified; 20 focused source tests passed.
Do not claim indexed or promote until preview verification.

The [www redirect](docs/maintainers/edge-security.md) is live. Guest replies and
sitemap changes ship alongside a build-scoped [document cache](docs/maintainers/edge-security.md#public-documents). Verify [reply links](apps/web/components/reviews/README.md)
at mobile and desktop widths before promotion. After deployment, inspect the
Memory review again in Search Console. The cause of its soft 404 remains unconfirmed.

## Session recovery preview

PR #336 now checks the browser account on history restoration, without a
polling timer. See [session recovery](apps/web/components/shell/README.md#session-recovery).
Verify actual sign-in on the same preview hostname. Production and preview
do not share a session.

## Reading layout preview

PR #336 shares [reading geometry](apps/web/components/reviews/README.md#layout-stability)
across Feed, Reviews and profiles. Profiles show each review once, pinned first.
Check long usernames, review expansion, Back and owner actions on a phone.

## Review action preview

The editorial cards and loading changes shipped in [#335](https://github.com/francozeta/kocteau/pull/335)
at `444f62d`. The current candidate keeps focus while saving and replaces
timer-driven pulses with press feedback. See [interaction checks](apps/web/components/reviews/README.md#action-feedback).
The [mobile dock](apps/web/components/shell/README.md#mobile-sidebar-overlay) keeps both surfaces fixed through navigation, Search and scrolling.
The sidebar and mobile dock now share destination labels and route matching.
Check physical iOS input and account changes with a real session before promotion.

## Released navigation and review cards

See [inline reading](apps/web/components/reviews/README.md#inline-reading),
[review geometry](apps/web/components/reviews/README.md#layout-stability) and
[shell fallbacks](apps/web/components/shell/README.md#loading-geometry).
Chromium measurements use synthetic data. Live provider timing remains unmeasured.

## Library and Search

Stacked on profile navigation at `550e974`. The [Library hub](apps/web/components/library/README.md#navigation)
now checks identity without loading collections. [Search](apps/web/components/discovery/README.md#search-navigation)
shares seed reads within one render. Check signed-in back navigation and
Search on mobile data. Production savings remain unmeasured.

## Profile navigation

[Profile navigation](apps/web/components/profile/README.md#profile-navigation)
uses one public read for identity, badge and reviews. With mocked 180 ms
transport and ten rows, cold public reads fell from three to one, warm from
one to zero. The anonymous live query returned ten reviews for Kocteau.
Check end-to-end latency on mobile data and signed-in actions in preview.

## Reviews-only feed

The authenticated feed removes starter reads and uses a centered view menu.
Verified identity controls signed-in navigation independently of profile availability.
[PR #332](https://github.com/francozeta/kocteau/pull/332) keeps Studio checks
on protected routes. The shared profile read omits roles. Verify outside taps
dismiss the feed menu without opening the review underneath on iPhone.
Check drawer reversal on iPhone and [notification recovery](apps/web/components/notifications/README.md#delivery) with an actual session.
Verify [Feed to Reviews](apps/web/components/reviews/README.md#list-navigation) and Back on mobile data.
Check first load, a missing profile, account switching, menu history, and retry on
a slow connection . Real login and latency
remain unverified. See [Feed](apps/web/components/feed/README.md).

## Feed recovery — production

K1 and KV binding hotfix #348 are deployed; the documentation-only #349 remains
independent of functional work. #350 merged and deployed at 100% on December 27
18:51 Lima (commit `57c88a7`). A transient authenticated feed failure was reproduced in isolated
Vinext/workerd and mobile WebKit: the server rendered a manual retry state,
which remained paused after origin recovery. An open-tab transition from
`fba08ac` to `2f41fc2` navigated successfully; physical Brave/iOS suspension
and the first white frame are not reproduced. This separate candidate permits
one automatic recovery only for classified transient initial For You failures,
with no retry chain, polling, permission change or public cache admission.
428 unit tests, typecheck and focused lint pass. Seven mobile WebKit journeys
on isolated Vinext/workerd confirm the read budget and manual recovery; a
denied refresh retains cards in the real QueryClient test. The final
refetch-on-remount guard passed the exact PR and main CI; the catalog integration
matrix also passed both Next/Chromium and Vinext/WebKit on the accepted PR.
Organic telemetry through 21:15 Lima (2h24m): 81 Worker invocations, zero execution
errors, 482 external HTTP requests, zero external 5xx, 36/36 root HTTP 200; no
/api/feed samples. All five apparent Help 504s were internal Cache API misses,
not visitor HTTP errors (24-hour external 5xx: only the earlier feed 503).
See [edge telemetry](docs/maintainers/edge-security.md#resource-and-release-gates).
No matching permission, JWT or rate-limit errors in available Supabase logs. CPU p50/p95 for successful
invocations were 83.7/367.6 ms versus 48.0/315.9 ms in the preceding equal
window; traffic and cache mix differ, so this is not a performance regression
or savings attribution. Fresh isolated WebKit account fixture passed 12 checks:
token refresh, cross-tab sign-out, account switch, pending-read cancellation,
restored identity, stale restore response and draft retention. It simulates
auth and restoration events; physical Brave/iOS suspension, signed-in production
recovery and user-level latency remain unverified. See the [Feed recovery contract](apps/web/components/feed/README.md#integration-recovery-and-measurement).

## Public catalog stabilization — 2026-12-19

[Track reviews first](./.plan/track-reviews-first.md) shipped in [#328](https://github.com/francozeta/kocteau/pull/328).
[Resolver budgets](https://github.com/francozeta/kocteau/pull/329) shipped in `6bf31be`.
In the three hours from 15:55 UTC the Worker recorded zero errors and 97 subrequests
over 175 invocations, up from 64 over 156 in the three hours to 15:45 UTC.
The traffic mix changed. No overall savings established.

The Worker returns an empty 404 before rendering for GET/HEAD requests to root PHP
filenames and the three unserved WordPress directories. Local replay matched 102 of
114 distinct 404 paths from 19:00–20:00 UTC. The invocation still counts. Compare CPU
on similar bursts before claiming savings. The WAF is unchanged.

The [static review pilot](./.plan/publication-pilot.md) now targets a clean core preview build
with synthetic content only. Verify deployed asset headers, removal and Worker bypass before
considering live rows. Canonical HTML stays private. Signed-in latency is unverified.

## Historical production consolidation — 2026-12-17

Cloudflare production on December 17 used the publication-index version built from `023c9a8`. The engineering and edge-security contracts are consolidated with that source, preserving all publication and Search changes. Production workers.dev is disabled, protected preview URLs remain enabled, and existing WAF and catalog rate limits remain active. See [ENGINEERING.md](./ENGINEERING.md) and [edge security](./docs/maintainers/edge-security.md) for desired state, provisional budgets and evidence. The live edge settings do not require a new application build. Cloudflare production builds now follow `main` and retain the explicit `.cloudflare/manual-build` path trigger; routine documentation commits do not request deployment. The prior core and engineering branches remain available as history. Source config validation and independent authenticated preview smoke remain outstanding; the publication pilot remains preview-only. Do not promote experimental changes solely to consolidate documentation.

## Publication index — 2026-12-17

Markdown-only preview now admits identities from a bounded build-time anonymous review short-ID snapshot, complete according to exact count and capped at 500. No request-triggered index fills or KV writes. Unknown IDs return an uncached snapshot miss without origin; known IDs still require fresh visibility/content checks. Missing, invalid or expired snapshot closes only the Markdown pilot with retryable 503. Snapshot lifetime 24h; new reviews require a refreshed publication, not a crawler-triggered fetch. This is an admission index, not a static content publication or a guarantee of canonical HTML origin avoidance.

## Publication pilot — 2026-12-17

Preview-only public review projection, Markdown with canonical links and fresh anonymous reads; no real listener content is persisted in assets or shared caches. Synthetic HTML/Markdown fixture tests asset-first delivery. Existing app HTML/auth unchanged. No new resources, database writes, production publication or DNS changes. Validate preview HTTP and asset invocation metrics; real static publication needs a complete authoritative index and revocation protocol first.

## Search comparison candidate — 2026-12-17

Based on Core Integrity `04dc04a`: retain the consolidated local RPC and Deezer adapter; request one ranked catalog payload per settled query rather than two client phases. No new provider, schema, canonical identity, UI or DNS changes. Existing phased endpoints remain for comparison. Verify full tests, typecheck, build and Cloudflare preview; measure first selectable result, final results, recovery and CPU against the prior phased deployment before production. The combined response may wait longer on slow external searches.

## Active candidates — 2026-12-16

- Protected Cloudflare preview `perf/invariants` at `5815291` is deployed and Access reached; prior claims that Worker access was unavailable are historical. `perf/first-paint` at `a611910` was deployed and measured (343 tests; [FIRST_PAINT.md](./FIRST_PAINT.md)); Home initial JS 442.40 → 271.93 kB gzip, remaining variability and guest review transient failure documented.
- Simplification candidate `7188099`: removed crawler preflight, narrowed route warming, conditional telemetry, asset-first static resources. Initial build caught a social-image regression. Corrected in `fcc4330`; replacement build `0fc1287e-b8c5-45a5-92ca-667097f38fbb` passed 344 tests and entered production-mode compilation. Deployment/browser acceptance not yet verified. Verified-bot WAF rule staged on pending zone. See latest [FIX.md](./FIX.md) section for scope, remaining gates and decision. No DNS change, production deployment or Supabase writes.

Earlier source candidate notes (historical):

- Recovery: `perf/publication-recovery` at `b4f9eb5`. Frozen install, docs, local production build and preview were exercised. Preview product analytics disabled; native traffic controls implemented but Cloudflare bindings and real edge performance still unverified. [FIX.md](./FIX.md) owns recovery evidence.
- Experimental: `perf/invariants`. Request-local Worker I/O, private response guard and edge admission tests added; 10 isolated tests pass, full suite/build and actual Worker runtime pending. [INVARIANTS.md](./INVARIANTS.md) and [REVIEW.md](./REVIEW.md) own evidence. Cloudflare connection currently cannot access the intended Worker; no merge or rollout.
- Next: complete local regression checks and protected Cloudflare preview before changing DNS. Supabase Free remains the constraint; no production database modifications.

The November notes below are historical baseline.

Last checked: 2026-11-17. Compact-route SEO is integrated; public Home build
reliability is the current stage. Contracts: [AGENTS](./AGENTS.md),
[Product](./PRODUCT.md), [Design](./DESIGN.md),
[architecture](./docs/core-architecture.md).

## Active Work

[PR #312](https://github.com/francozeta/kocteau/pull/312) is integrated in main at
`1c115b4`; #306/#307 were closed as replaced. Vercel reports the production
commit READY. Independent bounded HTTP checks confirm `/track` returns exact
308 to `/reviews`, `/home` serves its canonical and public music links, and the
sitemap excludes the retired index. Earlier architecture, retrieval and private
MMR lab stages are integrated through #309/#311/#310; the lab remains preview
and curator gated, and its musical quality is still unevaluated.

Work on `fix/home-build-reliability` addresses the observed Home prerender timeout
under [#263](https://github.com/francozeta/kocteau/issues/263). The original build
failure has a loopback reproduction. The candidate generates only the bare
`/home` path on first access while retaining 300-second ISR and rejecting suffixes
before data reads. Landing markup, motion, data policies and budgets are unchanged.
The [Home reliability plan](./.plan/home-build-reliability.md) owns evidence,
verification and the cold-first-request tradeoff. Its isolated production build
passes with zero Home reads, and 80 WebKit checks cover cold failure/recovery,
effective 300-second ISR via MISS/HIT, cached reuse and suffix 404 responses. Draft [PR #313](https://github.com/francozeta/kocteau/pull/313) owns Cloud CI,
preview evidence and feedback for this stage.
The underlying timeout before HTTP headers remains unattributed. This stage does
not execute cloud SQL, merge main or deploy production.

The shared database already contains Search RPCs (`20261116192307`) and Starter
collection scoring (`20261116192407`). Prior read-only inspection confirmed the
Starter body matches the checked-in migration. The
[architecture record](./.plan/architecture-simplification.md) and
[SEO record](./.plan/compact-route-seo-alignment.md) own those earlier stages.

The integrated runtime passed Verify/Native navigation CI, unit tests, lint and
build/typecheck. Live Chromium guest checks passed on mobile/desktop for the base
and retrieval previews, including canonical pages, exact compatibility 308 and
visible Search results without page errors. Local WebKit journey/account fixtures
also passed. These checks do not establish authenticated production behavior,
physical-device parity or production-wide latency. Forced origin React 419 remains
a separate observation; no recommendation-quality or speedup claim is made.

The approved Search delivery [PR #303](https://github.com/francozeta/kocteau/pull/303)
is integrated in main at `0ae1a72`; landing entrance #304 follows at `37138e7`.
The [Discovery guide](./apps/web/components/discovery/README.md) owns canvas motion,
per-seed candidate pools, header ownership and ASCII cover-loading behavior.

Local checks cover unit tests, lint, the isolated-data build and Chromium/WebKit desktop/mobile regressions; preview checks cover live catalog expansion, motion continuity, header history and delayed/cached/failed covers. Integration hardening addresses review edge cases and updates the native verifier's existing ISR assertion to the canonical `/home` route. The PR owns CI and integration status; Vercel deployment state is verified separately. WebKit uses a virtual display, and physical iPhone Safari/Brave validation remains follow-up work.

[#269 / KOC-112](https://github.com/francozeta/kocteau/issues/269), delivery
[PR #270](https://github.com/francozeta/kocteau/pull/270), investigates unnecessary
editor code on reading routes. The [editor plan](./.plan/review-editor-loading.md)
owns source scope, browser/byte gates and the execution-resource handoff.
[Its rollout record](https://github.com/francozeta/kocteau/pull/270#issuecomment-6420280473) owns current CI results, byte comparisons and
integration/deployment evidence; source alone does not establish delivery.

[PR #268](https://github.com/francozeta/kocteau/pull/268) is integrated at main
`a772ab1`. It proves fewer canonical identity reads but its same-target guest
production medians changed only review 486 -> 468 ms and track 891 -> 876 ms,
with slower outliers. [Its rollout record](https://github.com/francozeta/kocteau/pull/268#issuecomment-6418785667)
owns deployed-source confirmation and limits. This does not demonstrate a
perceptible navigation improvement. #259/#263 remain open.

## Verified Baseline

[PR #264](https://github.com/francozeta/kocteau/pull/264) is integrated at main
`52932a5`. Its [rollout record](https://github.com/francozeta/kocteau/issues/263#issuecomment-6405758213)
documents bounded anonymous production navigation. It correlates sampled browser/server tasks
and public HTTP phases; existing production sampling remains 1%.
[Its record](./.plan/journey-tracing.md) owns the original tracing evidence.

Historical recovery-candidate evidence: 216 unit tests and lint passed. The native matrix passes
60 recorded checks, including 20 failure/retry cases across the declared cohorts. A bounded twelve-journey
guest WebKit run against production provides a controlled navigation baseline.
It does not establish production-wide P95, authenticated production coverage,
physical-device behavior or capacity. Detailed timings and limits belong to the
recovery plan; raw reports remain ignored.

Forced origin failures may still record React error `419`. Covered canonical
identity failures now show Retry in the local matrix; this does not claim a fix
for `419`, legacy/provider policies or the separate private wait in #265.

## Catalog authority K1 — production

[PR #347](https://github.com/francozeta/kocteau/pull/347) and the
[KV binding hotfix #348](https://github.com/francozeta/kocteau/pull/348)
are merged. K1 was deployed at 100% with `2f41fc2` (Dec 27),
superseded by #350 (`57c88a7`) without SQL or permission changes.
All 43 migrations and restrictive effective privileges are verified; historical
entity, artist, review and Library identity/association digests match the
preflight backup. Existing production KV, preview isolation and server-only
secret are preserved. Guest root, Search, Album, robots and sitemap are 200.
Local official Supabase matrix passed Next/Chromium and Vinext/WebKit with
99 TAP tests, OTP, Review CRUD, Library, social actions, Studio, identity and
draft recovery, cache invalidation, enrichment and fail-closed rehearsal.
Hosted preview is visual/public only; no authenticated or mutating preview QA.
Physical Safari, actual commercial authenticated writes and production-wide
latency remain unverified. The tracked app uses email OTP, not WebAuthn.

The production Supabase GitHub integration applied the gate automatically
on merge before the compatible Worker; the first Worker build refused upload
because the existing KV ID was not pinned. #348 fixes that binding without
creating a resource or forcing deployment. The fail-closed window remained
readable; available logs showed no permission errors. Before future staged
schema releases, inspect and coordinate the production Supabase GitHub
integration before merging. Do not reopen retired permissions as rollback.
See the [migration workflow](docs/maintainers/supabase-workflow.md#catalog-authority-gate-candidate).

## Next

Follow the stabilization order above. Do not introduce speculative fixes for the
physical iOS symptom; reproduce or capture the failure first. SEO [#305](https://github.com/francozeta/kocteau/issues/305) retains its distinct evidence
and verification gates. Evaluate MMR with human listening feedback before
changing default recommendation ranking.

#261 retains primary/optional track dependencies, #265 the private fault wait,
#267 React 419 attribution and #228 catalog invalidation. #243, #242,
#253/#254 and SQL-CI KOC-23 remain separate. Production-wide latency and physical
Safari verification retain their existing limits.
