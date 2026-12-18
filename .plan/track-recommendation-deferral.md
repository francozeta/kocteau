# Track recommendation deferral — stages 0–1

[Research and production observations](./RESEARCH.md). Baseline `ba90846`,
split-lane candidate `2f5d378`. Scope is the canonical track page in draft
[#327](https://github.com/francozeta/kocteau/pull/327), under
[#261](https://github.com/francozeta/kocteau/issues/261).

## Request behavior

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

Integration and stage 2 remain pending independent approval. Use the protected
preview to verify the real provider, guest and approved account, and compare
edge CPU/caching separately from the fixture.
