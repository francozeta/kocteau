# Track recommendation deferral — stages 0–1

[Research and production observations](./RESEARCH.md). Baseline `ba90846`,
split-lane candidate `2f5d378`. Scope is the canonical track page in draft
[#327](https://github.com/francozeta/kocteau/pull/327), under
[#261](https://github.com/francozeta/kocteau/issues/261).

## Request behavior through `11de25e`

The canonical page streams local suggestions. “Explore more tracks” opens the
full Music map on the same track via a non-prefetched link. The expanded page
uses the canonical URL for metadata and is noindex. The edge applies the
existing expensive-read limit and rejects speculative requests and recognized
crawlers before expansion. The standard track page remains accessible.

Expansion uses the same joint ranking, weights, group order and artist
diversity as the baseline. It shares the artist rendered by the page when
confirmed and otherwise reads the provider track once. Top tracks and albums
that finish within the deadline still participate when a sibling fails. An
explicit retry keeps the review and Music map context. Only visible remote
winners need a batch canonical-link lookup. Local winners already have URLs.

Metadata and the track share the first public discussion page. Its count and
non-null average suffice when there is no lookahead row. Later pages and
larger discussions retain the full summary RPC. Taste tags run in the optional
recommendation boundary. Account state continues to use private queries.

## Measurement

The production figures in RESEARCH are zone aggregates. Compare exact revisions
with `apps/web/tests/load/verify-track-recommendations.mjs` and its local
PostgREST/Auth/Deezer fixture. The fixture counts actual upstream attempts and
reports visible heading and music-map latency, compressed JavaScript bytes and
Linux process CPU ticks. Cold starts use a fresh build data cache. Warm runs
reuse public data across fresh browser contexts. The provider fixture has eight
related artists and five albums.

| Cold provider requests | Original | Split lanes | Revised |
|---|---:|---:|---:|
| Leave without opening the map or reaching the observer | 17 | 0 | 0 |
| Reach the section without activating expansion | 17 | 10 | 0 |
| Open everything, confirmed artist | 17 | 16 | 16 |
| Open everything, no confirmed artist | 17 | 18 | 17 |

The first two original counts are server-side even when the browser never
scrolls. The split version resolves the same provider track twice when the
artist is missing. A warm repeat must be measured at the actual upstream.

Worker preview logs capture counts at body completion, including streaming.
They include public and private PostgREST, Auth, selected data-cache accesses
and fills, Deezer calls and invocation reuse, partial results, and elapsed
times for headers, primary content and recommendations. Deezer transport
attempts can hit the framework fetch cache. Use the upstream fixture for
verified origin counts, and Workers Observability for invocation CPU and wall
time. The browser verifier measures visibility independently of server-ready
markers. Preview log payloads omit identifiers and credentials.

### Chromium with the production Next build

One cold guest visit at 390 px per revision, then warm guest desktop and
authenticated mobile/desktop visits, with 80 ms simulated public database delay
and 35 ms provider delay. CPU is user + system time for the Next process in
10 ms ticks. The window ends after network idle and can include background
navigation. These small samples establish behavior and report timing variability.

| Cold mobile guest | Original | Split lanes | Revised |
|---|---:|---:|---:|
| Deezer origin requests before explicit interaction | 17 | 10 | 0 |
| Deezer origin requests through full map | 17 | 17 | 17 |
| Track-related public database requests through full map | 5 | 7 | 4 |
| Public database requests including browser background reads | 5 | 9 | 6 |
| CPU to first idle | 970 ms | 900 ms | 740 ms |
| CPU including explicit action | 970 ms | 950 ms | 810 ms |
| Track heading visible | 1,341 ms | 1,191 ms | 1,174 ms |
| Full map visible after activation | 2,009 ms from opening | 222 ms after second action | 866 ms after one action |
| Initial encoded JS | 636,729 B | 638,136 B | 637,351 B |

In the Chromium run the split lanes' second request found the first context
read in the Next data cache, so it made 17 actual provider requests. The 18 in
the controlled transport test applies when both requests miss. After warming,
the revised expansion made zero provider origin requests. The signed-in
expanded document re-evaluated viewer state with three private requests;
the split action made one in the same measurement window. Warm expansion took
838–885 ms in the revised app and 141–301 ms for the split app's second action.
The revised expanded view exactly matched the original fixture's 12 ordered
links across four groups and six artists. Partial responses retained both
remote sources when one related artist and one album failed.

## Stabilization candidate

The isolated route is the only entry point for explicit expansion and retry.
The page and route share versioned public identity, artist and taste-tag
cache keys. Binding the loader arguments keeps keys independent of compiler
output for the page and route bundles. Existing tags and lifetimes still
apply. The key version must change if the cached projection changes
incompatibly. There is no additional persistent cache. Local candidates are
computed on the server so remote results can participate in the same
ranking. The displayed map is held in the mounted track, and the query
string records the local history transition. A direct visit to the expanded
URL still needs an explicit click. The optional endpoint and the direct
variant both carry noindex directives.

| Chromium fixture | Original `ba90846` | Rejected `2f5d378` | Corrected `11de25e` | Stabilization candidate |
|---|---:|---:|---:|---:|
| Deezer before explicit activation, cold | 17 | 10 | 0 | 0 |
| Deezer through full map, cold, no confirmed artist | 17 | 17 | 17 | 17 |
| Public PostgREST through full map, track only | 5 | 7 | 4 | 4 |
| Public PostgREST through full map, including background | 5 | 9 | 6 | 4 |
| Private PostgREST during warm signed-in expansion | No separate expansion | 1 | 3 | 0 |
| Deezer origin calls during warm expansion | No separate expansion | Unmeasured | 0 | 0 |
| Warm activation to visible map | No separate expansion | 141–301 ms after second action | 838–918 ms | 222–346 ms after one action |
| Cold mobile CPU to first idle / through expansion | 970 / 970 ms | 900 / 950 ms | 740 / 810 ms | 640 / 770 ms |
| Cold mobile heading visible | 1,341 ms | 1,191 ms | 1,174 ms | 932 ms |
| Cold mobile explicit action to visible map | 2,009 ms from opening | 222 ms after second action | 866 ms | 856 ms |
| Initial encoded JS | 636,729 B | 638,136 B | 637,351 B | 637,634 B |

The stabilized mobile guest made 3 public reads before activation and 1
after. The authenticated cold desktop made 3 public, 5 private and 2 Auth
user reads before activation, then 1 public and 17 provider reads. The
three warm cohorts each made one public read total and no provider origin
calls. Authenticated warm cohorts made 5 private and 2 Auth user reads on
entry and zero during expansion. These are small local samples using
synthetic 80 ms PostgREST and 35 ms Deezer delays. CPU is the Next process
CPU in 10 ms ticks. The warm timings measure a click through visible group
heading in Chromium. Background work or browser action scheduling can affect
the interval. This requires a separate Cloudflare measurement.

The `11de25e` trace attributed the two public background reads to the author
profile prefetch (`profiles`, `reviews`). The track cards now request that
profile on navigation. The three repeated private reads were the viewer
profile, `get_viewer_review_collection_state` and
`get_viewer_entity_library_state`. The full route also reran rendering and
claims resolution. Initial permission checks, library state and editing
permissions still belong to the track and shell. The anonymous endpoint
runs none of them.

The cold fixture uses one public identity read, one review-page read, one
taste-tag read and one canonical-link batch for displayed remote tracks.
The first three are shared where relevant. A confirmed artist uses the
existing public artist key, or Deezer track context is resolved once when
the artist is missing. Album, reviews and viewer-specific data have no
consumer in the endpoint. Valid cold misses can still require identity or
artist lookup after cache expiry. When tags exist, the existing local
candidate query and server ranking still run for a full map. Those queries
belong to the current valid local candidate set. Another cache tier, a
unified identity service and cross-account state reuse would add machinery
beyond the measured bottleneck.

The four groups retained their 12 ordered links and six artists. The outage
fixture lost one related artist and one album, preserved both groups of remote
results, and retried only those two origin reads after recovery. Chromium
covered mobile/desktop, direct and internal navigation, back/forward, the
canonical and JSON-LD, noindex, rejected prefetch/crawler/invalid requests,
two synthetic accounts and actual sign-out through the app against loopback
Auth. Next and the Vinext/Worker build and 44 targeted tests passed locally.
The local development runtime printed a Next stream-close diagnostic during
a fast route traversal and a Node listener-count warning during the account
fixture. Both browser runs completed their assertions.

### Scope and release gate

The complete first-page discussion summary carried in `11de25e` anticipates
part of stage 2. It remains to preserve the four-read budget and the shared
count and average for metadata and JSON-LD. A cursor or lookahead still
uses the summary RPC. Stage 2 invalidation work, stage 3 identity migration,
and stage 4 search changes remain separate. The canonical-link batch is
limited to visible map results.

Cloudflare test traffic must reach the preview past Workers Preview Access.
An authorized Access browser session is required for the guest application
case, and two authorized Kocteau accounts are needed for account switching
and sign-out. Correlate the exact Worker version and request window in
Workers Observability with `catalog_preview` logs, CPU, wall time,
subrequests, Auth and public/private PostgREST. A real provider failure needs
an observed incident or an approved isolated simulation. It should never be
induced against the shared production provider. The managed build and an
Access challenge establish deploy and ingress status only.

Production stays on `ba90846`, Worker version
`0043ace4-4204-448d-b1f6-a4cc203a28f3`. If a later approved release needs
reversal, restore 100% traffic to that version in Worker Deployments.
Verify the active version and the stable canonical track, reviews, auth
and navigation there. The candidate ships no schema or DNS changes, so
rollback is limited to the Worker version. Current decision is **NO-GO**
until the protected live acceptance gate is completed.
