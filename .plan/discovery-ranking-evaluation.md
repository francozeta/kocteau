# Discovery ranking evaluation

## Boundary

Independent experiment on `refactor/architecture-foundations`
(initial audited baseline `main@37138e7`), with an offline runner. Default Search, For You, their renderers, provider behavior,
database and listener memory are unchanged. The pure experimental kernel lives
in `apps/web/lib/discovery/mmr.ts`; only the offline evaluation imports it. No new dependencies or runtime service are introduced. This is a
reproducible experiment, not an adopted recommendation algorithm.

The offline corpus is deliberately synthetic and frozen: balanced candidates,
familiar/revisited tracks, homonymous artists and aliases, repeated artwork,
missing metadata and a sparse pool. IDs use the existing `DiscoverySeed`
provider/artist fields. Fixtures are not fabricated reviews, listeners, provider
records or real listening evidence. `.invalid` artwork is never fetched.

## Reproduction

Install repository dependencies with `pnpm install --frozen-lockfile`, then run
from the repository root:

```sh
pnpm exec tsx --test apps/web/tests/discovery/ranking-evaluation/mmr.test.ts
pnpm exec tsx --tsconfig apps/web/tsconfig.json --test apps/web/lib/discovery/lab-access.test.ts apps/web/lib/discovery/lab-snapshot.test.ts
pnpm exec tsx apps/web/tests/discovery/ranking-evaluation/run.ts
pnpm exec tsx apps/web/tests/discovery/ranking-evaluation/run.ts --blind
```

Keep saved reports under ignored `.plan/local/` or `.codex-private/`. The runner prints JSON only and performs no fetch, file write, authentication or database operation. The built-in fixture version, explicit clock, variation and listener
memory make selections replayable. Memory fixtures use the actual
`recordDiscoveryVisit` contract rather than hard-coded artist keys, including
when the experiment is rebased onto the stable-artist-identity correction.
Re-run on the same commit before comparing
runtime samples; its `current` baseline imports the actual canvas evaluator.
Once the neutral-open candidate is evaluated, rebase all comparators onto its
score or pin the original evaluator to `a80b715` for a historical comparison;
changing a shared relevance function is not evidence for MMR.

### Neutral-open replay

Historical baseline: `a80b715`. At frozen time `1700000000000`, use a track
seed provider ID 100 (artist ID S) and two distinct tracks in the nearby lane:
provider ID 1 (artist ID A, score 81) and provider ID 2 (artist ID B, score 55).
Call `recordDiscoveryVisit` with another track, provider ID 20, artist ID B at
that time. Compare `rankDiscoveryCandidates` across the decimal frame-ID strings
0–255, both empty memory and after one/four opens. The baseline inverted 207/256
and 217/256 respectively; neutral opens inverted 0/256, with identical cold-start
ordering and exact destination revisit, seed exclusion and artist quota retained.
This uses synthetic mechanics, not actual listening evidence. The regression in
`canvas.test.ts` repeats invariance across 256 frame variants; no new model is
introduced and existing snapshots remain unchanged.

## Offline capture and replay

The former private preview Lab dashboard is retired. Retain its frozen snapshot
contract and rankers. Capture one public seed and a complete or explicitly partial
map response in an isolated environment (existing `/api/search` and
`/api/discovery/map?lane=full`, no production synthetic traffic), then save
`{ "seed": ..., "pool": ..., "now": 1700000000000, "variation": 0 }` locally.
The capture clock and variation must correspond to the request. The runner calls
`createDiscoveryLabSnapshot`, uses the same bounded pool and empty memory, and
never makes a network request. Existing version-1 Lab exports replay directly;
when selected identities are present, exact browser ordering is checked.

```sh
pnpm exec tsx apps/web/tests/discovery/ranking-evaluation/run.ts --pool .plan/local/public-pool.json
pnpm exec tsx apps/web/tests/discovery/ranking-evaluation/run.ts --snapshot .plan/local/lab-export.json
```

Either command supports `--blind`; panel assignment is deterministic and must
be independently randomized for a balanced listening study. Partial/empty
captures are labelled, not filled with unrelated starter entries. Album and tag
features are absent from the old lab format. No private listener history.

## Comparison

All variants receive exactly the same candidate pool and use the current
`evaluateCandidate` base relevance. Current uses lane interleaving and its
existing identity policy. Relevance-only sorts globally with stable artist IDs
and the same hard constraints as MMR. MMR variants use lambda 0.7 and 0.4.
Compare MMR with relevance-only to isolate the redundancy term. Comparing only
current versus MMR would confound lane policy, artist identity and MMR.
After the artwork eligibility correction, the frozen MMR reference retains its original artwork gate; selection comparisons must equalize the eligible pool to isolate MMR, or explicitly report artwork-policy differences.

MMR greedily selects `lambda * normalizedBaseRelevance - (1-lambda) *
maximumRedundancyWithSelected`. Base relevance is min/max-normalized within the
eligible, identity-deduplicated pool. Equal scores normalize to one. At lambda
zero the first result uses relevance as deterministic tie-break, then diversity
dominates. Tie-breaking uses explicit lexical identity, without locale-dependent
ordering. Seed identity, missing artwork and nonfinite scores are excluded;
artwork is unique and at most two candidates per known artist are admitted.

Redundancy uses stable provider artist identity first, normalized-name fallback
only for missing IDs, same album (0.8), and tag Jaccard (0.5 weight). Same artist
is 1. Tags/album IDs are fixture metadata, not additional product assumptions.
These weights are experiment parameters, not tuned musical truth. Absent
metadata gives no evidenced redundancy; pair coverage is reported separately
so it cannot be mistaken for known dissimilarity. Hard artwork constraints are
display policy, never an instruction to merge different tracks in persistence.

The runner separates selection proxies from CPU timing. It reports normalized
base relevance, artist/artwork/lane/tag coverage, unseen share, metadata coverage
and known-pair redundancy. These do not establish musical relevance, listening
satisfaction, audio similarity or serendipity. It prints no quality lift.

Warm local CPU uses 200 warmups and 20 batches of 50 per method/cohort, rotating
variant order each batch. It reports median and P95 **of batch means**, not
individual-call tails, browser performance, endpoint latency or capacity. Module
startup, retrieval, rendering and JSON output are excluded. The code uses no
Rust/Wasm; a future comparison must include cold load, bridging and full-path
costs if profiling finds a reason to undertake it.

## Quality decision gate

Synthetic fixtures can verify mechanics only. Before any recommendation-quality
decision, create a separate reviewed corpus of public candidate snapshots with
source provenance, reliable identities, missing-data markers and listening
context; no private user histories. Freeze retrieval/time/memory across methods.
Include popular/obscure seeds, repeated albums, cold start and revisits. Neither
MMR nor a better score can retrieve a candidate absent from the pool.

Pre-register the judge rubric and non-inferiority margin before revealing
variant labels. Each blinded pair should ask: relevance to this seed (1–5),
would-listen (1–5), redundant choices (count), and unexpected-but-relevant
choices (count). Permit ties and insufficient-context responses; record
disagreement. Novelty without relevance is not serendipity. The `--blind`
output demonstrates A/B packet shape only, with deterministic alternating panel
assignment; it does not implement randomization, a statistical test or actual
musical evaluation. Real judge assignments and answer keys must be reviewed
separately and kept out of the panel material.

Adopt only after human relevance stays within the predeclared margin, listeners
prefer useful diversity on the reviewed corpus, and measured runtime plus
recovery/first-pool budgets do not regress. Before product wiring, also run
existing candidate, memory, cancellation, partial-lane, no-Starter-fallback,
seeded history/Back and renderer regressions. The existing Search UI and approved
motion are outside this PoC; the private lab does not wire MMR into them.

## Local verification

Nine kernel tests cover replay under reversed input, hard
exclusions, identity fallback, artist quotas, empty pools and lambda boundaries.
The normal runner produces 24 selections/timing rows across six synthetic
cohorts and four variants; the blind runner produces six packet examples.
Quality remains explicitly unevaluated. Six additional tests cover environment
gates, actual page auth ordering/curator access, public snapshot copying,
deterministic JSON replay and honest partial/empty pools. All 55 Discovery and
evaluation tests pass. Focused ESLint, documentation generation (34 pages, 179
repository links), Next route type generation, full web TypeScript checking and
whitespace checks pass. The loopback Chromium and WebKit fixture verifies opt-in retrieval, the shared pool,
lambda changes without refetch, degraded/partial status, JSON export, preserving
the previous seed after failure, retry and cancellation. This verifies client
mechanics; no provider, database, preview authentication or production
performance/quality claim is made.
