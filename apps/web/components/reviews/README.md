# Reviews

## Entry Points

- Creation: `new-review-dialog.tsx`, `new-review-form.tsx`; editing: `edit-review-dialog.tsx`.
- Session state: `review-composer-session.tsx`; responsive dialog/drawer: `review-composer-surface.tsx`.
- Reading: `review-card.tsx`, `review-route-cards-server.tsx`.
- Actions/comments: `review-card-interaction-bar.tsx`, `review-comments-panel.tsx`.
- APIs: `app/api/reviews`; query state: `queries/reviews.ts`, `hooks/use-review-*`.

Public review URLs use `/reviews/{music-slug}-{review-id}` with the stable
twelve-character ID last. Former `/reviews/{id}/{slug}` and `/review/{id}` links
resolve to the current canonical. Compatibility lookup and canonical redirects
precede viewer-state reads; origin failures remain retryable.

Existing review cards expose server-rendered anchors to canonical music and the
public author profile. Keep Next link prefetch disabled for music titles,
covers and author links. Scrolling the list should not request linked pages.
Use native history for Back and verify the same card on mobile. Preserve those links instead of adding duplicate
continuation UI. The structured breadcrumb ends at the review's own canonical
URL. Existing shell navigation supplies Search and reviews links without adding
new catalog reads or visible page copy for SEO.

Guest detail renders the review without waiting for replies. After hydration,
load replies automatically for a positive count or a direct `#comment-…` link.
A zero count skips the anonymous list request. Reuse the account-scoped query
for five minutes and collect inactive lists after fifteen. Keep failures
distinct from empty lists. Never persist ownership flags in browser storage.

The guest detail boundary also protects reading during client-module loading.
The native-navigation CI uses the rendered Vinext Worker and WebKit to hold
the comments implementation discovered through the emitted client manifest.
The body must be readable before release, then positive-count comments
appear automatically. Direct comment hashes (including stale counts), zero
counts, upstream failures, Back and authenticated desktop Reply focus remain
covered. Run `node apps/web/tests/load/verify-review-primary-content.mjs`
with the existing isolated Playwright setup; no hosted Data API is used.

## Preserve

Track identity, reviewer, rating, and take come before engagement. Rating-only
reviews remain valid. Writes authorize in the route/RPC and retain RLS. Preserve
draft recovery and optimistic rollback. In the catalog authority candidate,
publication reuses the stable entity identity or verifies only missing provider
metadata. A provider outage or ambiguous write response must not clear the draft.
See [the product loop](../../../../PRODUCT.md).
Guest drafts return to `/feed?compose=1&draft=review` after login/onboarding.
Read the saved draft before opening its session; returning to search restores
focus to the search input.
Storage denial or quota failure must retain the form and show its existing save
error; draft cleanup must not report a successful publication as failed.
Composer state lives above its responsive container. Resizing must retain the
query, selection, rating, text, errors, and pending submission; a fresh opening
or different initial review starts a new session. Both create and edit use this
boundary. The new-review shortcut and visible hints use `N`.
Inactive form steps are inert. Stars use one Tab stop, arrow/Home/End focus
navigation, whole-star keyboard activation, and explicit half-star labels.

## Check

Run tests, lint, and the web build. Exercise create/edit, draft recovery, like,
bookmark, comments, signed-out prompts, and failure rollback. Check desktop/mobile,
keyboard focus, long text, and rating-only cards.
Cross 768px while searching, writing, and submitting, then close/reopen and switch
the initial review. Confirm retained state, intentional resets, and modal focus.
Check URL-triggered composition before pressing a launcher key; `compose=1`
must load the deferred composer and read its initial selection or saved draft.

## Public read recovery

Public feed queries propagate origin errors out of their tagged cache. Failed
fills remain retryable and failed refreshes cannot replace valid lists with empty
results. A successful empty response remains cacheable. A namespace change retires
empty entries made by the earlier error path; tags and TTL are unchanged.

The public reviews route distinguishes successful emptiness from a read failure.
Reviews, feed and public-home error boundaries offer **Retry reviews**; retry
refreshes server data. Feed API failures return private, no-store HTTP 503, allowing
client query state to retain available data rather than accepting a false empty
success. Authentication and viewer state remain outside public caches.

Run `pnpm test` for the cache regression. The isolated browser verifier uses the
actual app with a loopback Data API and no production environment files.
See [reproduction and limits](../../../../.plan/review-read-recovery.md) for mobile
and desktop WebKit commands and [discovery setup](../discovery/README.md) for the
external Playwright installation. CI builds use an explicit placeholder-only
successful-empty fixture; production builds keep their actual data source.

Canonical review reads propagate failures to the same Retry boundary; successful
missing identities remain distinct. See [canonical recovery](../../../../.plan/canonical-read-recovery.md) for error policy and verification.


Canonical short-review reads hydrate the public author/entity in one origin query
and reuse a 60-second entry per normalized route ID. Errors throw rather than
becoming cached absence. Review creation, edits and deletion immediately expire
UUID and 8/12-ID aliases. In the publication recovery candidate, likes mark only
the affected UUID and canonical identity stale; shared lists use their existing
TTL and may show an older count or ranking until refreshed. The initiating
viewer receives the authoritative mutation response. Comments retain their
existing policy. Verify multi-user list/detail convergence and optimistic rollback
before integration. Viewer state remains private. See [navigation reads](../../../../.plan/canonical-navigation.md)
for the invalidation contract and reproducible read-count checks.

The edit dialog loads its form when rendered while retaining SSR for query-driven
opening. Composer ownership and the existing reset on close/reopen remain intact.
[Editor loading](../../../../.plan/review-editor-loading.md) owns browser and script
size checks; passing unit tests alone does not establish faster navigation.

Editorial cards use larger responsive covers and whitespace between reviews. Check long track titles and dates at 320px and desktop widths.

## List navigation

Direct HTML requests to `/reviews` stream the heading and placeholder while the
list loads. Internal navigation (`Accept: text/x-component`) uses the shared
layout boundary. The link indicates progress while the current list stays
visible. Both paths render the same chronological query and structured data.
Personalized feed data must never stand in for the latest public page.

Hold the list for one second in a local fixture. Tap Reviews from Feed, then
repeat with hover followed by a click. Expect one list read, no intermediate
skeleton, one route outlet and a working Back action. Keep this route out of
intent prefetch because the router can issue separate prefetch and navigation
requests. Verify direct HTML still streams, older-page cursors work and failed
requests reach the existing retry UI.

## Inline reading

Cover-led cards give more room to artwork and omit filler on rating-only
entries. Actions retain their individual touch areas without a shared pill.
The body uses its existing text and line budget. Show the toggle only for
actual overflow. Keep the same button focused and avoid navigation or data
requests during expansion. Collapse a long review after scrolling to its end
and check that the excerpt remains visible below the header.

Check 320px, 430px and desktop widths, rapid reversal, keyboard input,
reduced motion, and resizing with both short and long reviews.

## Layout stability

[review-layout.ts](review-layout.ts) owns the 48rem reading column, heading,
list gap, cover grid and card padding. Feed, Reviews and profiles use the same
four-line excerpt policy. Image priority does not change the first cover size.
Keep list spacing on the parent, including saved and track review lists.
Check 104, 120 and 144px covers at 320, 430 and 1366px respectively.
Use the same cover grid for content and placeholders. Model typical excerpts
rather than fixing the height of real reviews. A short take, a wrapped title
or an unabridged review may change the final height. The measured overflow
toggle shares the existing action row. Like and comment labels reserve three
tabular digits, with room to grow for larger values. Pagination keeps its
canonical cursor link and accessible name on the next-page chevron.

For a regression check, throttle a cold direct visit to Reviews and hold the
list until the skeleton paints. At 430px with a one-line title and four-line
balanced excerpt, compare the first article height before and after hydration.
Repeat at 1366px with a three-line excerpt. Expand and collapse, simulate a
like from 9 to 10, then follow the next-page link. Check for movement of the
adjacent controls independently of CLS, which excludes recent input.

## Action feedback

Like and Save keep focus while a mutation is pending. Block repeat activation
in the handler and expose the busy and disabled states to assistive technology.
The optimistic icon and count show the result. The button keeps its hit area
during a press. Reduced motion skips the glyph transition.

Check with a delayed response, a second activation, a failed write and a
keyboard retry. Verify that the count and icon roll back together, that the
neighboring controls stay put at 9 → 10, and that Tab reaches the next action.
