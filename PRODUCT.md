# Kocteau Product

[Repository README](./README.md) | [Current state](./CURRENT.md) | [Design](./DESIGN.md) | [Discovery and curation](./docs/discovery-curation.md)

This is the canonical product contract for Kocteau. It records the product loop, present scope, and explicit boundaries; detailed execution notes live in the specialized documents under `docs/`.

## Vision

Kocteau is a place where people review music, express taste, and discover what to hear next through other listeners.

The conceptual reference is:

- Letterboxd for music
- social music criticism
- human curation supported by lightweight algorithms

The curator chooses the music; Kocteau researches it; the listener discovers it.
Editorial taste is a starting point, not the limit of a listener's taste.

## Product Objective

The MVP should prove that Kocteau has a clear loop:

- create an account with email OTP
- shape an initial taste profile
- review tracks
- interact with other reviews
- return to a personalized For You feed

## Current MVP Scope

### 1. OTP-first authentication

Kocteau uses Supabase Auth with email OTP as the primary auth path.

Included:

- login with email code
- signup through the same OTP flow
- post-auth redirect handling
- incomplete profile state
- profile onboarding after auth
- optional taste preferences after profile setup

Important decision:

- Supabase `Confirm email` stays enabled.
- The email template is code-only; the app verifies the OTP inside Kocteau.

### 2. Profile and onboarding

Profiles allow an incomplete state so auth can happen before identity setup.

Included:

- nullable `username` until onboarding
- display name
- avatar
- optional bio
- optional music profile links
- `onboarded`
- `taste_onboarded`

Taste preferences are optional explicit first-party signals through `preference_tags` and `user_preference_tags`. Preserve existing selections and the legacy flag; profile completion alone grants normal app navigation. A new listener can start without tags, and existing review and Library signals inform private recommendations over time.

### 3. Review creation

The heart of the product remains review creation.

Flow:

1. search track on Deezer
2. select track
3. assign mandatory rating
4. write optional title
5. write optional note
6. publish

Each review stores:

- `author_id`
- `entity_id`
- `rating`
- `title`
- `body`
- `created_at`
- `is_pinned`
- engagement counters

Review creation goes through server routes and Supabase RPCs rather than direct client writes.

## 4. Musical entity system

The `entities` table caches music results so the app does not depend on Deezer for every read.

Main fields:

- `provider`
- `provider_id`
- `type`
- `title`
- `artist_name`
- `cover_url`
- `deezer_url`

The current product focuses on tracks, though the schema allows albums.

To group reviews correctly, `entities` should remain unique by:

- `(provider, provider_id, type)`

## 5. For You feed

`/` is the primary personalized For You feed for authenticated users. Signed-out visits to `/` internally rewrite to the public, indexable marketing landing at `/home`, with `/` as canonical; signed-in listeners can still open `/home`. `/feed` is a compatibility redirect, not a second app route.

For You combines:

- explicit taste tags
- inferred entity tags
- editorial starter picks for cold-start sessions
- user follows
- familiar entities
- author affinity
- review quality signals
- recency
- diversity penalties

Fallback modes still exist:

- latest
- following
- top-rated

Signed-out users can browse public Search, music, review, and profile surfaces.

When there are not enough real reviews to rank, For You uses the Starter Layer: curated tracks from `starter_tracks`, grouped by optional `editorial_collections`, and matched to onboarding tags through `starter_track_tags`. This keeps early sessions useful without inventing fake users or fake reviews.

Authorized curators can manage these picks from `/studio/starter` through Kocteau
Search or Deezer Scout. Private curator roles govern access; the public official
badge is a separate concern. Curators currently select tags and save manually.
The Studio form saves to `starter-picks`; collection tables and membership already
exist, but a collection destination picker is not implemented. When a user reviews
a starter pick, its editorial tags are synced onto the created entity. In the feed,
starter picks form a lightweight taste queue with pass and review actions.

Catalog research, editorial proposals, and listener ranking are separate
responsibilities. Provider metadata is evidence, not an approved editorial signal.
Studio source research reuses its existing dialog/drawer. Selecting music starts
evidence collection and fills supported signals in new or untagged drafts; the
curator reviews and saves them. Context generation is retired.
Transactional acceptance and destination selection are the next connection.
Research must not publish a starter pick or mutate taste tags before saving. See
[Knowledge Layer and Search](./docs/knowledge-layer.md) for the implementation
boundaries and [CURRENT.md](./CURRENT.md) for verified progress.

## 6. Search as a personal discovery canvas

Search finds a starting point; the canvas is the discovery experience. A search
result, starter pick, or shared discovery route opens a seed. Selecting another
cover focuses it and expands the same space, preserving a path back. Canonical
music pages remain secondary destinations. A selected track offers sharing,
review creation, and saving without leaving Search. Album and artist seeds keep
their existing page actions; this does not introduce new review types.

Each focused track owns a catalog candidate pool resolved from its provider
identity, related artists and other releases. Starter picks are entry points only;
they are not inherited as recommendations or used to disguise a provider failure.
A bounded variant changes candidate neighborhoods between explorations while each
saved composition remains stable for Back/Forward and reload. A small evaluator balances browser-local
artist familiarity, unseen tracks and lateral discovery. Metadata context does not
claim audio similarity. Opening and revisiting music are signals; ignoring a cover
is not a dislike. The evaluator is replaceable independently of Search and the
canvas renderer.

Browser-local memory is scoped by account (or guest), bounded, expiring, and
resettable. Detailed paths belong to the current session, not permanent event
storage. Cross-device taste synchronization, advanced curation, and additional
intelligence layers are deferred. This does not reintroduce Atlas or a knowledge
graph, and it does not change For You ranking or authentication.

## 7. Social interactions

The MVP now includes lightweight social behavior:

- likes
- bookmarks
- comments
- follows
- notifications
- saved reviews

These actions are product features and recommendation signals.

## 8. Track and profile pages

Track route:

- `/tracks/{slug}-{id}`; former split slug/ID and `/track/{id}` links redirect.

Shows:

- cover
- basic track information
- Deezer link
- reviews for the entity

Profile route:

- `/u/[username]`

Shows:

- public identity
- profile metadata
- pinned/recent reviews
- user activity surface

## 9. Minimal operational monitoring

Use aggregate infrastructure metrics, errors and bounded performance diagnostics.
Do not collect per-listener impressions, reading depth, opens, or behavioral event
streams. Ratings, explicit taste selections, saves, follows and reviews remain
product data and recommendation signals. Browser-local discovery history remains
bounded and local. Historical analytics records are retained, not used as fresh
observations. Curator publication and evidence research remain private tools;
the recommendation dashboards are retired.

## Out of Scope For Now

Still deferred:

- playlists
- direct messages
- gamification
- heavy ML recommendations
- full artist roles
- curator/admin dashboards
- first-class albums/artists beyond the existing entity support
- native mobile parity

## Expected MVP State

When the MVP is healthy, a user should be able to:

1. log in or sign up with email OTP
2. complete profile onboarding
3. enter Discovery or reviews (taste selection optional)
4. publish a track review
5. see relevant reviews on `/`
6. like, bookmark, comment, or follow
7. return later and see For You improve from behavior

If that loop feels clear and stable, Kocteau is past demo stage and ready for focused product iteration.
