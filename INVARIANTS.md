# Kocteau — performance and invariant review

**Experimental branch:** `perf/invariants`, based on recovery candidate `b4f9eb57`. No merge to main or recovery; no Cloudflare deployment, DNS change, production query, write, build, or GitHub Actions initiated here.

## 1. Objective, baseline, constraints

Optimize delivered work, not line count or synthetic CPU loops. Preserve human experience, canonical URLs, reviews, access boundaries and existing Supabase Free. "100× faster" is a target for a defined hot path, not an achieved application-wide speedup. "Delete half" requires demonstrated reachability and behavioral equivalence, not indiscriminate removal.

Git tree at baseline: 1,359 entries, 1,092 blobs, 476 application source files (2,006,149 bytes; app/components/hooks/lib/queries/worker, JS/TS/CSS, excluding test/spec files). The inventory includes generated TypeScript and CSS; it is not a count of reachable runtime code. 71 test/spec paths across JS/TS/SQL. Reviewed messages from 40 recent main commits, with targeted source/test reads; not exhaustive historical patch analysis.

Observed owner laptop preview: public home 424 ms; authenticated HTTP root 1,076 ms; task getAuthenticatedFeedData 1,101 ms (later run 3,571 ms); public reviews and starter data approximately 1.65 s each. Search local was 1.68–2.68 s in development. Prefetch responses do not represent complete interactive journeys. No cloud CPU or production latency baseline yet.

## 2. Implemented changes and cost bounds

- `app/(main)/album/deezer/[providerId]/page.tsx` and artist equivalent previously called full page-data functions to generate metadata, including shelves that metadata does not use. `lib/catalog/provider-metadata.ts` now checks ID, looks up canonical local identity first, and reads only the remote album/artist record for unresolved identity. Known metadata: zero provider-resource calls; unresolved valid metadata: at most one provider-resource function call (internal retries still possible); invalid: zero DB/provider calls. Shelves remain in page rendering; existing local entity redirect preserved, remote-only metadata now noindex deliberately. Local query failure can still be collapsed to null by current query wrappers; the design does not yet guarantee no remote fallback during a DB outage. Metadata lookup may add one anonymous DB read on remote-only misses; React cache can deduplicate within the render, but vinext parity is unverified.
- `lib/search/entity-links.ts`: one pass over candidates, no query for known identities, one sorted distinct unresolved batch, and ambiguous inferred identities stay null rather than depend on candidate order. Explicit contradictory IDs are preserved as evidence, not merged. This helper is scoped to one provider and entity kind; cross-provider resolution requires a composite identity.
- `lib/search/deadline.ts`: cooperative cancellation previously could hang forever when a dependency ignored its signal. A 100 ms grace period after abort allows cooperative settled partial results before a caller-side rejection. Does not prove underlying I/O stops or bound synchronous event-loop stalls. Default nominal caller budget is 3,100 ms plus scheduling delays, not a real-time SLA. Integration error translation and retry budgets remain to validate.
- `lib/publication/traffic-policy.ts`: reject invalid cache capacity; fixed-size hint map preserves expiry and avoids infinite capacity. No claim of global bounds across isolates.
- `lib/publication/route-index.mjs`: reject duplicate exact path and conflicting slugs for the same compact identity. The index is an offline prototype, not wired to production. Publisher must deduplicate by full identity, include complete visibility-filtered paths, aliases and expiry. Sitemap is a curated/limited index, not evidence of a complete catalog. Never hard-wire missing sitemap entries to 404.

## 3. Invariant ledger and proof obligations

| Invariant | Evidence / reasoning | Status |
|---|---|---|
| Canonical identity survives provider change | Canonical builder with valid internal UUID depends on type, title and prefix, not provider; generated property checks. Labels may change path, identity suffix remains. | Conditional on valid inputs |
| Compact identity globally unique | Counterexample: abcdef12-3456-4000-8000-000000000001 and abcdef12-3456-4000-8000-000000000002 share first 12 hex. Pigeonhole: 2^48 outputs, UUID space larger. Same title creates identical URL. | False universally; verify database uniqueness per route namespace and collision handling |
| Alias redirect terminates | In complete nonexpired index, redirect target comes from byIdentity populated only by exact canonical paths. resolve(target) returns found before alias lookup; at most one redirect. | Proof by construction; assumes fixed snapshot |
| Expired publication cannot assert absence | Expiry check precedes exact or identity lookup; no external call in module. | Proof by control flow |
| Route hints remain bounded | Initially size 0. For integer capacity C, set removes existing key, evicts until size < C then inserts one; get deletes/reinserts at most one. C=0 inserts nothing. Induction over all finite operation sequences, under monotonic clock for TTL semantics. Infinity counterexample fixed. | Proof for this data structure, per isolate only |
| Canonical linking never guesses on ambiguity | Previous Map last-write-wins made missing link depend on ordering. New set records conflicts and nulls inferred links; known input stays unchanged. | Generated regression; explicit conflicting IDs still require DB resolution |
| Known metadata doesn't hydrate shelves | Invalid returns before callbacks; local success returns before remote; only one fallback callback reachable. | Proof by control flow + generated checks; integration pending |
| Search caller returns after timeout | Counterexample: run returns never-settling promise ignoring AbortSignal. Added fallback race; assuming timers run and the event loop progresses, caller settles on operation or grace timer. | Conditional proof; cancellation of work itself unproven |
| Internal redirect stays same origin | Reject nonrelative, backslash/control and double-slash paths; URL parsing checks origin and normalized path. | Generated bounded inputs; assumes no downstream double-decoding or reparsing with different base |
| Writes and auth routes unaffected by public-read limiter | Method guard returns null for non-GET/HEAD; selected auth paths excluded. | Generated tests; actual Cloudflare binding/routing still pending |
| Shared public data contains no viewer state | Existing feed-cache and account-cache tests exercise public/guest separation; actual edge cache keys and Set-Cookie behavior must be tested with two users and guest. | Open integration proof |
| Transient failure never becomes durable 404 or empty cache | Existing profile, feed-cache and catalog-io regressions cover cases. Provider lookups still conflate DB failure with miss. | Open, known counterexample |
| User/session changes invalidate private client cache | Existing account-cache/account-navigation tests cover local model; verify actual login/logout, token refresh and passkey paths. | Open integration proof |
| Deleted/private content is not served after revocation | Static snapshot expiry alone cannot prove immediate revocation. | Open; requires explicit revocation policy, private/no-store and purge tests |
| Catalog identity independent of provider | Current provider ID single-key link contract and known Deezer dependency prevent general proof. | Open; provider/type/full canonical ID model required |
| Mutations preserve reviews and related records | Foreign-key cascade can remove dependent reviews. | Open; prove transactional migration and test SQL/RLS with fixtures |
| Bots cannot multiply total consumption without limit | Per-location IP limits approximate; distributed clients can still cause many requests; crawler user-agent not trusted authentication. | False as global guarantee; WAF, budgets and measured load tests required |

## 4. Bug-history regression map (initial, not all historical bugs)

| Main commit | Regression contract to generalize | Existing anchors / next check |
|---|---|---|
| fa81fbb0 | Optional viewer shell failure must not prevent Feed; bounded recovery | viewer-context-policy/recovery, feed-bundle |
| 28245997 | Failed profile read is not durable absence | music-io, profile failure scenarios |
| 7ffd5049 / c20e5e17 / 2023e3a1 | Guest root canonical; build with unavailable DB, successful runtime recovery | SEO redirect tests, feed-cache |
| 20a3b70b / 38b303f4 / 6d856261 | Legacy URLs preserve identity, one canonical target, no unrelated content | seo-routes, seo-redirects, generated canonical/alias properties |
| d66a02a8 | Rank before branch limits | catalog-io, ranked_local_catalog_search SQL |
| 9e85197a | Collection duplicates do not multiply taste | starter collection scoring SQL |
| 9ccf7394 | Partial search failure retains good results; retry only failed phases | client-readiness, catalog-io, generated 256 error masks |
| e583c5cd | Account-scoped caches, starter expiry | account-cache, starter-cache |
| 3618b34b | Preserve artist identity when ranking discovery | discovery candidate tests; provider identity conflict properties |
| a9771572 | Canonical performance test rejects unrelated content | load verification scripts; add content identity assertions |
| e151d189 / 6fa41d49 | Mobile navigation state and overlay interruptions | Browser-level state-machine tests still needed |

## 5. Verification performed

Nine tests in `apps/web/lib/publication/invariants.test.ts` use deterministic generated inputs/independent models and concrete counterexamples, with no new dependencies. They are not a complete suite or a theorem prover.
- 23,075 independent assertions executed against the fetched JS route-index and manually type-erased pure TS bodies (route hints, classification, provider metadata, entity links). This is an isolated model run, not the actual pnpm test runner.
- Node v22.16.0, exact Git blob hashes verified for deadline.ts b81917fcc and internal-path.ts 55d63f521. 2,744 generated redirect inputs (1,196 accepted, all same-origin and normalized path not double slash). Non-cooperative deadline rejected after ~111.34 ms for a 10 ms budget; cooperative partial result preserved; pre-aborted operation never started. Synthetic checks, not application latency.
- Direct duplicate-path rejection check after the additional index change passed.
- Full repository tests, TypeScript check, actual vinext build, Workers runtime and database integration not executed here: sandbox cannot resolve github.com; no remote build requested. Run from owner checkout using `pnpm --filter web exec tsx --test lib/publication/invariants.test.ts`, then full tests and build once approved. Existing 71 test paths are not equivalent to every historical bug.

## 6. Deletion and measured speed plan

Do not delete a percentage arbitrarily. Inventory imports (including dynamic imports), App Router entrypoints, jobs, SQL callers, auth callbacks, historical URLs, package transitive dependencies, public assets, and test fixtures. Remove only demonstrated dead paths after reachability analysis and parity. Major candidates for review: Vercel telemetry/cron and adapter-specific config once Cloudflare parity/rollback decisions are explicit; duplicate provider resolvers and metadata; repeated public lookup abstractions; generated assets and unused icon sets; Studio/labs only after explicit product decision. Do not delete generated database types, migrations, old URL redirect contracts, docs or tests just to inflate a metric. This commit does not remove half the codebase and does not claim no regressions.

Priority sequence:
1. Keep recovery branch deployable; isolated preview before DNS.
2. Measure actual Cloudflare CPU, origin calls and request counts per route on cold/warm guest and signed-in paths. Search cold all-scope currently fans out to seven local RPCs; compare an equivalent visibility-filtered local index or one ranked RPC against current ranking fixtures; no DB migration until reviewed. Discovery cold logical calls were bounded at 14 before retries in AUDIT.md, not measured. Preserve results and UX before consolidating.
3. Prototype public projection: exact canonical index -> public HTML/static assets; Markdown/JSON same source, not a separate source of truth. For 100 requests to immutable published content, target zero origin queries vs current dynamic requests. That's an I/O budget target; speed ratio requires measured end-to-end baseline. Revocation, missing new entities and aliases must be handled correctly.
4. Benchmark p50/p95/p99 CPU and TTFB, LCP/INP, transferred bytes, provider/DB calls, failures and cache misses. Require no auth/privacy/SEO regression, real 404s, retryable failures, no preview analytics writes, no increased Supabase spend. Stress synthetic fixtures only; never load test production casually.

**Release gate:** no DNS move from this experimental branch until integration checks pass and owner explicitly validates. Separate migration recovery from architectural experimentation.
