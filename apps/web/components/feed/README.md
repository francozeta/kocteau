# Feed

## Entry Points

- Canonical route: `app/(main)/page.tsx` (`/` with session); `/feed` retains only a compatibility redirect. Composition: `authenticated-feed-surface.tsx`.
- Views and lists: `feed-view-tabs.tsx`, `feed-review-list.tsx`.
- The current view opens a centered menu in the shell header. The trigger expands the header blur behind the options. Keep the menu transparent. A full-screen transparent layer below the options catches outside taps.
- Open the menu over a review and tap its link or the dock. Only the menu should close. Check unchanged URL, view and scroll, focus return, a deliberate second tap, Escape, reduced motion and Back.
- Reads: `lib/queries/feed.ts`; client state: `queries/feed.ts`.

## Preserve

Reviews carry the hierarchy. Keep viewer-specific data outside public caches.
Starter picks are editorial prompts. Ranking and signal contracts live in
[discovery and curation](../../../../docs/discovery-curation.md).

## Check

Run tests, lint, and the web build. Check For You/Following/Trending, pagination,
empty and sparse feeds, optimistic review actions, and mobile header placement.
Record an aggregate baseline before changing ranking.

Public list reads and HTTP failure handling follow the
[review recovery contract](../reviews/README.md#public-read-recovery). Route-level
read errors offer manual retry; a cached successful list survives failed refreshes.

## Primary Rendering

The authenticated feed requests reviews only. Do not mount a starter shelf or
request starter picks. Keep the signed-in shell when profile data is unavailable.
A failed initial For You read allows at most one automatic recovery only for a
classified transient recommendation RPC failure. The recovery consumes the
server render's one-shot claim and cannot enter the normal client retry loop.
Denials, unknown errors, and other initial views retain manual retry. Keep
previously loaded cards and do not retry on focus/remount after failure. A failed
next page stops the scroll sentinel after the bounded attempts; its explicit
Retry loads only that page, keeping previously loaded cards.
Test the three menu options, Back and an empty result on a narrow viewport. The
historical primary-render fixture predates the move from /feed to / and is not
an acceptance test for this screen.

## Authenticated read bundle

For You uses the authenticated-only `get_recommended_feed_bundle` RPC: existing
ranking, card hydration and caller-specific interaction flags in one statement.
It accepts no viewer ID and uses existing RLS. The page and API share this read;
API responses remain `private, no-store`. Guest For You requires authentication.
Latest/Following/Trending keep their existing paths. Following's relationship read
has SDK retries disabled and a five-second read abort signal: a failed read cannot present an
empty feed. The private API classifies transient errors with the same bounded
client policy; denials and unknown errors require manual retry. SSR of Following
does not start automatic recovery. A failed Following refresh preserves cached
cards, pauses the scroll sentinel, and exposes manual Retry. The native Feed
recovery fixture checks initial errors, paging, stale refresh, manual recovery
and account changes in isolated Vinext/workerd WebKit. The shared viewer-state RPC
qualifies each requested review ID so one interaction cannot select every card.

### Local parity check

Use the pinned toolchain and a disposable Docker-backed Supabase stack. Apply
all migrations locally, including the viewer-state correlation fix. Keep cloud
credentials out of this run. This comparison creates disposable local users,
reviews, likes and bookmarks and leaves them in that local database.

1. Prepare a baseline worktree at main revision `bdc419d` and the candidate branch,
   install frozen dependencies, and build both against
   `http://127.0.0.1:54321` with the stack's local publishable/anon key.
   Use the local key for the browser configuration; never use a service-role key.
2. Start baseline on port 3001 and candidate on port 3000 with
   `NODE_OPTIONS="--import=<candidate>/apps/web/tests/load/fixtures/isolate-upstreams.mjs --import=<candidate>/apps/web/tests/load/fixtures/observe-feed-reads.mjs"`.
   Replace `<candidate>` with its absolute repository path.
   Set `FEED_READ_TRACE_FILE` respectively to
   `<candidate>/.codex-private/feed/baseline.jsonl` and
   `<candidate>/.codex-private/feed/candidate.jsonl`.
   Create that ignored directory and empty trace files first.
   Both servers need the same local Supabase URL and publishable key at runtime.
3. From the candidate root, run `pnpm perf:feed:seed`. The helper verifies the
   exact loopback API and Docker project label, creates/reuses marked local
   accounts, resets those fixture actors’ likes/bookmarks, and writes login cookies
   to a mode-600 ignored fixture file.
   It seeds 10 profiles, 108 reviews, rating-only content and one selected card.
4. With no other traffic hitting those two builds, run `pnpm perf:feed:verify`.
   It compares three pages for each account, full API JSON, private flags and
   cursor continuity; checks one candidate Data API request per page; and verifies
   a guest receives no personalized data without a feed Data API call.

The baseline shares the corrected local SQL function so its old interaction bug
does not invalidate card/ranking parity. SQL regression tests separately prove
that correction. Counts establish reduced HTTP round trips; small loopback
latencies do not establish production P95, database throughput or user capacity.
See [stage evidence](../../../../.plan/authenticated-feed-read-bundle.md).


### Integration recovery and measurement

A missing `get_recommended_feed_bundle` function (`PGRST202`/`42883`) fails closed
without substituting a public chronology for personalized results. All RPC
failures propagate to the existing HTTP 503/private-no-store recovery boundary
with a coarse recoverable flag (no upstream details). A normal client
retry requires this explicit flag and waits five seconds; a failed SSR read
gets at most one client read with retries disabled. No additional catalog
reads or analytics writes are performed on failure.
Private flags remain outside public card data and shared caches.

`perf:feed:verify` waits for both local apps without warming their authenticated
routes. Response timing stops after JSON decoding, before trace stabilization.
Use `FEED_READ_MEASUREMENT_PHASE` to label a controlled process restart or warm
sequence. Both apps share a warm local database; this is not a cold-database test.
When the candidate observer and verifier share `FEED_READ_FAULT_FILE` pointing
to the candidate's ignored `.codex-private/feed/fault.json`, the verifier also
checks unavailable, denied and missing RPCs, each with exactly one origin call. The observer refuses any non-loopback Data API target.

After parity checks finish, `pnpm perf:feed:browser` verifies real local sessions,
private flags, view changes, pagination and reversible like/save actions in
WebKit at mobile/desktop sizes. Install Playwright separately and set
`KOCTEAU_PLAYWRIGHT_MODULE` and `PLAYWRIGHT_BROWSERS_PATH` when using an external
installation. No cloud account or cloud data is used by these fixture commands.


## Starter ranking cost

Surface starter RPCs rank narrow rows and hydrate public track content after
bounded lane selection. Preserve scores, source quotas, daily rotation,
reviewed-track/provider exclusions and caller-specific preferences when tuning
the query. The public starter loader caches the ordered catalog pool by lookup size, then
rotates and slices it per request using the existing seed and context. Contexts
must not multiply origin cache keys. Homepage ISR retains its existing behavior.

Run `pnpm perf:starter:verify` from the root with the local Docker stack for a
rollback-only comparison. The [starter query record](../../../../.plan/starter-query-work.md)
owns datasets, roles, growth plans and measurement limits. #256 tracks
collection-dependent taste scoring separately.
