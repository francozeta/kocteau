# App Shell

## Entry Points

- Composition: `app-shell.tsx`, `app-sidebar.tsx`, `header.tsx`, `mobile-bottom-bar.tsx`.
- Route state: `route-header-context.tsx`. The compact canonical Review path
  `/reviews/<slug-short-id>` keeps the existing contextual header and mobile
  comment dock, just as the older Review detail routes did. The `/reviews` list
  does not mount detail controls.
- Navigation: `nav-*`; loading geometry: `route-loading-skeletons.tsx`.
- The Query provider receives the server viewer ID and retains one account's
  cache at a time. Account changes clear the old queries/mutations and replace
  the document so server viewer props cannot remain attached to a new session.
  Signing out navigates to `/login` through that single auth listener; token
  refresh for the same account preserves the cache and mounted interface.
- Shortcuts: `global-shortcuts.tsx`; static router outlet: `app-route-transition.tsx`.
  Keep one live outlet, its route marker and geometry. The inner stacking
  context keeps Discovery layers below the shell's mobile header and portals;
  without it the Previous canvas control can become untappable.
- Search seed URLs update the existing canvas/header. Leaving Search
  unmounts its portal owners. Functional canvas and local control motion
  remain independent of the outlet.
- Feed, Reviews, profiles and canonical tracks retain native routing;
  no global enter/exit opacity, position or filter transition. Check
  review → track → Back and Reviews → Search → Back/Forward in WebKit.
- The main layout owns a stable Suspense boundary. Keep loading fallbacks for
  review details below the index. A route-keyed loading boundary at either
  list would replace the current reading position with skeletons.
  [Reviews](../reviews/README.md#list-navigation) owns the navigation checks.
- The deferred composer mounts on the review event or `compose=1` URL state.
- Omit `initialSelection` when no event selection exists so the dialog reads URL
  state. Explicit `null` switches off URL initialization.

## Reading position

Mobile keeps native history restoration. On desktop the scrollable pane lives
outside the router outlet. Where the Navigation API is available, keep up to
32 positions by history entry in memory. Leave fragment links alone. On Back
or Forward allow a streamed list up to two seconds to regain its height,
stopping immediately on user input. Check Reviews → profile → Back and
Reviews → Search → Back, including repeated visits to the same URL.

## Session recovery

The landing CTA and account provider use [one observer](../../lib/auth/browser-account.ts).
Use SDK events for startup and normal foreground changes. A persisted
`pageshow` checks for account changes missed while frozen. Ignore reads
superseded by newer events. Keep authorization on the server. The proxy
forwards cache prevention headers on refresh, including profile routes.
The root distinguishes confirmed anonymous access from unavailable Auth
verification. On temporary failure it returns private 503 with a manual
retry, never a guest landing or a private Feed. Preserve a completed SDK
refresh cookie batch even if subsequent token verification fails. Root
verification has a single five-second budget; cancel its origin fetches and
ignore late cookie callbacks without treating a timeout as logout. The next
explicit visit can recover if Auth accepts the retained refresh token; an
upstream rotation may have succeeded before a response was lost. The root
page and Feed API share request-local claims with the shell and do not treat
an unavailable verification as a guest result. Other routes keep their
current behavior. Check the real isolated Auth outage and refresh cases in
`tests/load/verify-feed-initial-recovery.mjs`.

Run `node tests/load/verify-account-cache.mjs` from the web app with Playwright.
The fixture simulates restore events. Check physical iOS Back, resume, session
renewal and cross-tab sign-out on the same origin before release.

## Preserve

Keep shell geometry stable and review/discovery actions reachable. Preserve lazy
dialogs and server-rendered page content. Focus and motion rules live in
[DESIGN.md](../../../../DESIGN.md); shortcut bindings live in
[use-global-shortcuts.ts](../../hooks/use-global-shortcuts.ts).

## Check

Run lint and the web build. Check native route navigation, Cmd/Ctrl+K and N, dialog focus
restoration, desktop scrolling, mobile bottom navigation, and loading dimensions.

## Mobile sidebar overlay

Mobile navigation uses the existing `AppSidebar` in a controlled Base UI Drawer.
It slides over the page; the header, Search canvas and bottom dock do not move.
Keep desktop and mobile destinations in sync.

- The drawer handles backdrop dismissal, focus trap/return, Escape and swipe
  dismissal. Route changes continue to close the sidebar in `AppSidebar`.
- CSS transitions can reverse mid-flight and respect reduced motion.
- The mobile shell uses the original `SidebarInset` scrolling behavior.
- Validate iPhone Safari/Brave, rapid reversals, outside tap, keyboard/VoiceOver,
  safe areas, landscape, Search WebGL, dock and desktop before merging.
- The previous underlay experiment remains recorded in PR #299.

## Feed session

Use the verified account ID for signed-in navigation. The optional profile supplies
the avatar and public link. While unavailable, route the account control to profile
settings. Feed, Search, Reviews and signed-in Library share one list. Activity
lives in the account menu. Keep Studio off the listener navigation and profile
query. Authorized staff can open `/studio/starter`, `/studio/health` and
`/studio/curators` directly. Those pages enforce permissions at entry.
The feed owns its centered menu via the header slot and releases it on exit.

Use [primary-navigation.ts](primary-navigation.ts) for shared destinations,
icons and section matching. Feed is available to members and Home to guests.
Catalog pages highlight Search, but only the Search route opens its input.
Check that a username prefix never activates another profile and that pending
links announce their own destination.

The mobile dock stays at min(302px, viewport minus 2rem). Equal slots keep
targets stable during scroll, navigation and profile hydration. Guests see both
labels. Members have four icons with accessible names. Search keeps its input and filters above the canvas; the tab area holds selected-seed actions only,
and the 53px action on the right remains the exit. Check both capsules and tab
bounds frame by frame at 320px and 430px, including keyboard focus.

The drawer and masked blur share one 320 ms curve. During
a swipe, both follow the gesture directly. Keep the blur radius fixed and
transitions reversible. The shell owns [notification delivery](../notifications/README.md#delivery). Check touch target sizes, reduced motion and swipe dismissal.

## Loading geometry

Search needs the same full-width and search-surface attributes while pending
as the loaded canvas. The shell uses them to remove header padding. Individual
reviews render one placeholder. Track discussion cards omit redundant artwork.
Settings shares a server-rendered skeleton with a profile variant for the
avatar and bio. Check both the viewport inset and the first action position
on cold mobile navigation.

Guest Home and the app shell share `SessionActionLink` for the same Log in dimensions, padding and Circular type. Home retains its post-hydration session CTA; the shell retains server-owned authentication.

The selected Search dock keeps the shared circular Home and Search controls around a contextual action pill. Unseeded Search keeps only its exit control while the visible search field owns input; other navigation is unchanged.
