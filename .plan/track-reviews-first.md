# Track reviews first

[Draft #328](https://github.com/francozeta/kocteau/pull/328) follows [#327](https://github.com/francozeta/kocteau/pull/327) under [#261](https://github.com/francozeta/kocteau/issues/261). No rollout yet.

## Evidence and decision

On Sea, Swallow Me, six suggestions separated the track from two reviews. On the previous version, the local recommendation pass could still fetch taste tags even when the reader never requested a provider map. The [previous benchmark](./track-recommendation-deferral.md) already recorded zero initial provider calls. Measure any further savings independently.

Cloudflare counted 36 track, 29 individual review and 13 review index HTML responses (200, kocteau.com, 18 December 2026, 00:00–21:00 Lima). Counts include automation. They establish entry points, not reader preferences or journeys.

## Sequence

1. **Track now.** Keep the title beside the cover and a single row of actions below on mobile. Preserve the artist and album links. Show count, optional mean and public writing immediately below. Reuse the discussion summary. Link empty tracks to /reviews. Retire the map UI and its endpoint. Historical ranking code stays disconnected for comparison. Session library state can load alongside the public discussion after canonical validation.
2. **Reviews.** Card links now opt out of speculative navigation. Keep Search for known titles. Use the existing /reviews feed for discovery. Observe five mobile readers starting without a title. Ask them to find a song through a review, read another opinion, visit the writer and go back. Record first tap, time to first readable text, wrong turns and lost scroll positions. Fix the first repeatable obstacle before adding navigation. Preserve feed cursor, scroll and focus on Back.
3. **Artist and album.** Both routes share shelf loaders with provider pages. A complete stored artist skips the identity call. Keep existing local links. Defer sorting by reviews until counts are available without per-item queries. Measure direct canonical entry separately from in-app navigation. Compare cold and warm first review times, Worker CPU and database reads on identical fixtures. Investigate slow identity lookups only if reproduced. Avoid fetching entire catalogs to fill empty states.
4. **Editorial idea only.** After reading, one listener could link two existing tracks with a sentence explaining the connection. Show attribution and a public source review. Hide the link if either source disappears. First try five hand-picked examples with readers. Proceed only if readers find the reason useful and open a second review. No ranking service, automated suggestions or new storage in this change.

## Local comparison

On a 390 × 700 Chromium viewport with the same synthetic song, two reviews and no artwork, the first review started at 533 CSS pixels on 8c81835, 517 after removing the map, and 289 with the compact header. Measured the first article relative to the viewport after load. The original fixture made three public reads including taste tags. The candidate made two (entity and reviews). Both made zero provider requests. Development server timing includes compilation and cannot establish a production latency gain.

## Private preview

Follow [local setup](../docs/setup/local-development.md), [environment](../docs/security/environment.md) and [edge security](../docs/maintainers/edge-security.md). Use an authorized maintainer environment with the pinned CLI, test data and isolated bindings. Confirm Access covers this Worker's previews before upload. Run from the repository root only when a preview build is authorized.

```sh
NEXT_PUBLIC_SITE_URL=https://kocteau.com pnpm --filter web exec vinext-cloudflare previews deploy --preview-name reviews-first
```

This builds and uploads a preview. Leave the production trigger, DNS and traffic untouched. Check the returned URL in a signed-out private window. Stop if app content is visible before Access. After Access, verify the review index, a track with and without reviews, an album and an artist. Never attach sessions, tokens or raw logs to a public PR.

## Release checks

For a local Next build with the isolated fixture and Playwright available, run `node apps/web/tests/load/verify-track-recommendations.mjs reviews` from the root. Repeat with `TRACK_ACCOUNTS=1` for the synthetic account switch. This fixture starts its own loopback server. Test Cloudflare independently. Compare with 8c81835. Require zero initial provider reads, no recommendation tag query, at most four public fixture reads and no increase in initial JS. Verify two visible cards, canonical, JSON-LD, old map query noindex, pagination and review → track → Back on mobile. Check signed-out, author, logout and second user isolation. Confirm a stale map request cannot trigger provider work. Measure time to readable review and inspect the empty track before rollout.
