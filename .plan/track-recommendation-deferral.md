# Track recommendation deferral — stages 0–1

Source: [RESEARCH.md](./RESEARCH.md), baseline production `ba90846`, research
branch `ea349fa`. Coordinated with [#261](https://github.com/francozeta/kocteau/issues/261).
Does not overlap #228 invalidation, #326 Search retry, #324 mobile navigation,
or alter schema, authentication, review metadata, sitemap, WAF, or DNS.

## Stage 0 — baseline and instrumentation

Reuse the production windows in RESEARCH.md (182 provider requests / 225 Worker
invocations, CPU p95 330 ms and wall p95 3.55 s in the later window). Those
are aggregate observations, **not** per-track attribution. The protected preview
only enables `catalog_preview` structured counters: route template, verified
session presence for track primary data (unknown otherwise), public PostgREST
fetch attempts and elapsed sum, provider logical reads, invocation-local reuse,
fetch attempts and elapsed sum, status, headers-ready and primary-ready elapsed.
Cloudflare attaches Worker version to its log/analytics records. No raw URL,
provider/entity ID, user ID, IP or search term is logged by this instrumentation.
Cache hits inside Next/CDN are not distinguishable from these fetch attempts;
use fixture origin counts and Cloudflare edge subrequests for actual misses.
Sums of concurrent durations are not wall or CPU time. Streaming work after
headers and private PostgREST/auth calls are outside this snapshot.

## Stage 1 — candidate

The canonical page retains local signals and canonical links; it does not
start provider recommendation reads. The existing Music map presentation renders
local results immediately; the observer activates related reads within 160px,
and the existing ghost control style exposes deep cuts on interaction. Public
responses use an anonymous server-resolved entity, validated lane and UUID,
known artist when available, one 4.5-second provider deadline, existing
bounded transport and rate-limit classification. No new services or ranking
weights; separated lanes may change group membership/order relative to a
single joint ranking and require musical coverage review before release.
Successful lanes are eligible for five-minute shared HTTP caching; actual
CDN hit rates are not asserted. The account-scoped browser cache uses a
versioned key and five-minute freshness; no automatic retries on error.
Cookie/authorization-bearing responses and errors are no-store. Existing
canonical review and metadata reads and viewer state remain unchanged.

## Controlled counts (not production savings)

`lib/deezer/track-deferral.test.ts` exercises the real provider adapter and
candidate source with deterministic mocked fetch (one known artist, eight
related artists, five albums; no failure/retry). The baseline runs the
original context and both lanes; local-only stage is covered by
`lib/queries/music-io.test.ts`. Counts exclude unrelated page reads.

| Cohort | Before | Candidate | Difference |
|---|---:|---:|---:|
| Initial recommendation reads, before threshold | 17 | 0 | -100% |
| Cumulative on reaching related section | 17 | 9 | -47.1% |
| Cumulative after explicit deeper request | 17 | 16 | -5.9% |
| Album-track requests before explicit deep lane | 5 | 0 | -100% |

Per 100 identical fixture visits: 1,700 → 0 before threshold; 1,700 → 900
if every visit reaches related suggestions; 1,700 → 1,600 if every visit also
expands deep. A repeated call within one baseline invocation adds zero fetches
because #325 already coalesces successful reads. This is not a cross-request
warm-cache result. Source failure returns retryable 503, retains local content
and permits explicit retry; authenticated cookies cannot make API responses public.

Checks: frozen install; docs check (34 pages, 192 links before documentation
update); TypeScript and targeted ESLint; 375 unit tests passed (including
measurement and transport tests), plus isolated API test passed. Browser attempt
did not reach the local app because the dev server could not be shared across
execution sessions. Production-mode vinext compilation started but full result
was not verified; the environment blocked possible external telemetry. No
deployed preview, no production traffic exercise, no real CPU or visible-content
p95, no authenticated browser, desktop/mobile or SEO parity claim. Do not
treat fixture counts as proof of faster navigation.

## Release gate

Hold this candidate in review. On one protected preview compare baseline and
candidate canonical track with guest/account test sessions, cold and warm
data, direct and Link navigation, no-scroll below threshold, intersection,
deep trigger, provider unavailable and recovery; record actual origin counts,
CPU/wall and time to visible content / suggestions, group coverage, canonical,
noindex/JSON-LD and private action state. Verify layout stability and keyboard
navigation on desktop and mobile. Revert if privacy, SEO, coverage or perceived
latency regresses; do not advance stage 2 until this gate passes.
