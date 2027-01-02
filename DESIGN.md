# Kocteau Design

[Repository README](./README.md) | [Current state](./CURRENT.md) | [Product](./PRODUCT.md)

This is the canonical visual, interaction, and motion contract for Kocteau. Use it with `AGENTS.md`; specialized implementation details may remain under `docs/`, but they must not override this document.

Kocteau should not feel like a generic generated app. Shipping a working screen
is not enough. The interface should feel considered through many small details:
spacing, copy, radius, motion, color, and how surfaces respond to touch.

## Product Feel

- Build for a listener who is reading, reviewing, and forming taste.
- Keep the product closer to a quiet music journal than to a SaaS dashboard.
- Let reviews, covers, ratings, and music identity carry the visual interest.
- Keep chrome calm. UI should support reading, not compete with it.
- Make fewer elements, but make them feel more intentional.
- Before stopping on a UI, ask: would this be worth sharing as a product detail?

## Creative Identity

Human taste, digital expression. Kocteau is a music-culture object as much as
a product. Three complementary graphic languages form its identity:

- **The Mark:** the four-part, monochrome optical K is the stable signature.
  Preserve its asymmetry, negative space and silhouette. The master
  `apps/web/public/logo.svg` owns its geometry; the landing extrusion and
  raster derivatives must match it. Keep existing placements and asset URLs.
- **The Gesture:** original hand-drawn marks, sketches, scratches, loops,
  faces and imperfect lines express subjective listening. Retain the
  irregularity and texture of the mark rather than smoothing it into stock
  illustration. Use original or explicitly licensed material approved by
  the maintainer. Keep source material and approval provenance before
  adding it to a reusable graphic archive.
- **The Texture:** ASCII expresses digital memory, sound and relationships.
  Treat characters and negative space as compositional material, not
  random terminal decoration. Prefer static, readable, monochrome work;
  preserve the scoped Search loading-disc exception and reduced motion.

The mark anchors identity; gestures provide human expression; ASCII provides
digital texture. They may coexist in editorial artwork or intentional
Discovery moments, but do not need to appear together on every surface.

Keep navigation and reading surfaces restrained. Reviews and cover artwork
remain the primary visual content; the landing may explore the three
languages more freely. Functional marks retain accessible labels and
decorative artwork stays outside the accessibility reading order. Do not
introduce requests, new runtime dependencies, or decorative loading states
to express the visual identity.

When revising the master, update the spotlight paths, existing favicon
sizes, app installs, email/OG raster and static social card together.
Validate small sizes and visual contrast before release; do not silently
invent a different small-size mark.

## Reject Defaults

Avoid:

- generic card stacks that could belong to any social app
- dashboard-like metric panels unless the task is truly operational
- loud borders, heavy shadows, glow effects, glassmorphism, and neon accents
- decorative motion that does not explain continuity, feedback, or focus
- large rounded pills for important product surfaces
- repeated badges, noisy counters, and growth-hacking language
- copy that sounds like a launch template or AI-generated marketing

Prefer:

- one clear reading path
- compact controls with stable hit areas
- subtle surface shifts instead of decorative containers
- music-native copy and editorial restraint

## Surfaces And Radius

- Use surface hierarchy deliberately. In dark mode, elevated surfaces can be a
  little lighter, but jumps should be quiet.
- Prefer transparent shadow/ring combinations over harsh solid borders when a
  surface needs depth.
- Borders should be discoverable, not the first thing the eye notices.
- Use concentric radius for nested surfaces: outer radius equals inner radius
  plus visible padding.
- Small controls should have smaller radii than cards and dialogs.
- Do not place cards inside cards unless the inner card is a real tool, modal
  content, or repeated item.
- Add subtle image outlines to covers when needed so artwork sits cleanly on
  dark surfaces.

## Typography

- Use typography as product identity, not filler.
- Use `text-wrap: balance` for compact headings when it prevents awkward breaks.
- Use `text-wrap: pretty` for body copy in editorial surfaces.
- Keep UI labels short and compact; do not overexplain common interactions.
- Use tabular numbers for ratings, counts, timers, and changing values.
- Keep font rendering crisp. Kocteau already uses antialiasing globally.
- Reserve strong editorial type for reviews, titles, music identity, and modal
  moments that deserve emphasis.

## Controls And Feedback

- Give each view or interaction state one visually dominant action: the next
  meaningful step for the user. Keep supporting navigation, account entry, and
  utility actions available but quieter. Do not place two equal-weight filled
  buttons together unless they truly represent equal choices.
- Every action needs clear states: default, hover, active, focus-visible,
  disabled, loading, success, and error when applicable.
- Buttons should have at least a 40px usable hit area on touch surfaces.
- Use `active:scale-[0.96]` for tactile press feedback when it fits the control.
- Icon and text controls need optical alignment, not just geometric centering.
- Sidebar and bottom navigation icons keep the same regular/outline glyph in
  active and inactive states. Communicate the active route with the surface,
  label and `aria-current`, not a filled icon variant.
- Sidebar shortcut tooltips are desktop-only; mobile drawers show their labels
  directly and must not leave hover/long-press tooltip overlays behind.
- Continue the staged Radix → Base UI migration in #232 and #234. Do not
  replace the Sheet/Tooltip primitives ad hoc in a navigation styling PR;
  verify focus return, escape/dismiss, and mobile gestures per migrated family.
- Copy/save/like/bookmark feedback should happen close to the control whenever
  possible. Avoid redundant toast noise for success states that can be shown
  inline.
- For contextual icon swaps, keep both icons in place and animate opacity,
  scale, and blur instead of hard-switching the element.

## Motion

- Use motion only for continuity, feedback, hierarchy, focus, or state changes.
- Prefer CSS transitions for interruptible interaction states.
- Use `motion/react` when shared layout, gestures, or spring behavior actually
  improve clarity.
- Animate compositor-friendly properties: opacity, transform, scale, and
  occasional filter/blur when subtle.
- Do not use `transition-all`.
- Do not use `will-change: all`; add `will-change` only for specific properties
  and only when needed.
- Enter motion may be a little richer than exit motion.
- Split meaningful entrances into semantic chunks instead of animating one large
  container.
- Exit motion should be subtle, often a small fixed `y` offset plus opacity,
  rather than a large dramatic movement.
- Respect `prefers-reduced-motion`.

### Motion Contract

- CSS interaction transitions: `150ms` to `240ms` using `var(--kocteau-ease)` or `cubic-bezier(0.2, 0, 0, 1)`.
- Motion springs: `type: "spring"`, `duration: 0.18` to `0.32`, and normally `bounce: 0`.
- Press feedback: `scale(0.96)` only when it makes a control feel tactile.
- Enter motion: `y: 6` to `12`, opacity from `0`, and at most a subtle `blur(4px)`.
- Exit motion: smaller and quieter than entry, usually `y: -8` to `-12` with opacity.
- Contextual icon swaps: opacity, scale from `0.25` to `1`, and optional blur from `4px` to `0`.
- Use `AnimatePresence initial={false}` for controls that already have a stable page-load state.

Use CSS transitions for interruptible state changes. Use `motion/react` only for shared layout, gestures, springs, or staged state changes that make continuity clearer.

### Public Landing Entrance: Editorial Choreography

The public `/home` introduction is a **scoped exception** to the compact
interaction timings above. Its text-first staged entrance uses a larger initial
blur and slower overlaps **only once on page entry**, not in the authenticated
Feed, Search, loading skeletons, or route transitions.

Order **navigation → staggered headline → description/CTAs → stationary product
content**. Keep the preview's frame and document height stable, and bring its
entire existing inner grid into focus as **one layer**. Never add artificial UI
content or stagger its sidebar, review and rail independently for effect.
Animation stays independent of scrolling and is removed for reduced motion.

The [Landing Entrance Motion guide](./docs/landing-motion.md) owns the design
rationale, measured timing, CSS/SSR boundaries, Safari reload fix, discarded
experiments, and regression tests. Do not generalize these introductory
`9–10px` blurs to the product motion contract.

### Motion Patterns

Good uses:

- search or review launcher open and close
- active tab indicators
- dialog and drawer transitions
- like, save, bookmark, and publish feedback
- selected track or composer expansion from an existing surface
- contextual icon and text-state swaps

Avoid motion on:

- loading skeletons, except the scoped Search cover treatment below
- entire feed columns
- full-page backgrounds
- static navigation icons
- large decorative rail modules
- any interaction that makes the user wait to understand state

## Gesture Rules

- Hover, tap, focus, drag, and in-view gestures should express user intent.
- Tap feedback must remain keyboard accessible.
- Drag is allowed only when the product interaction needs direct manipulation.
- Avoid gestures that exist only to show off implementation.
- If a gesture risks fighting the main review/discovery flow, simplify it.

## Color And OKLCH

- Keep Kocteau mostly monochrome. Covers and ratings provide natural color.
- Use OKLCH for palette work when adjusting tokens or contrast.
- In dark mode, lightness drives readability. Do not rely on chroma to solve
  contrast.
- Use neutral blacks and grays. Avoid tinted slate/blue/purple defaults.
- Gradients are not a default surface treatment. Use them only with a clear
  product reason and with controlled contrast.
- If adding a new accent, explain what product meaning it carries.

## Search Canvas

- Preserve the Feed shell's dimensions and dark background; desktop Search lives
  in its existing header. On mobile, keep two mounted dock surfaces: primary
  navigation (Home, Reviews, Library and Profile when authenticated) and a
  separate 53px right-side action. Search swaps tabs for the input or music
  actions inside the left surface. The right button returns to Feed (Home
  for guests). Neither surface scales or resizes on press, scroll or route change.
  All transitions must be interruptible/reversible; no third floating bar
  replaces the dock. The X inside Search clears the text, not the route.
  Review-detail comments may use an independent contextual shelf. The public
  landing page (`/home`) does not mount the app dock. The active tab uses a surface. Guests see both labels,
  members have four equal icon targets, and **all navigation icons retain regular/outline weight**.
- Floating covers, negative space, and restrained spatial disorder carry the
  personality. Do not replace the canvas with a dashboard or a visible graph.
- While a canvas cover loads, an ASCII disc may softly change grain for a few
  seconds before becoming static. Keep the cover's geometry stable, avoid a
  loading flash for cached images, and stop the effect on load or error. Reduced
  motion uses a static placeholder and an immediate image swap. This exception
  does not apply to other loading skeletons.
- Selecting a cover expands discovery in place. Keep its current position and
  motion while its own candidate pool arrives; let earlier covers exit without
  recycling them as recommendations. Back restores the earlier composition.
  Paint new connections as a continuous brush gesture, and preserve deposited
  material when positions change. The entity page is an explicit secondary link.
- Seed navigation updates one mounted Search header. Never crossfade two header
  identities or action groups through the global route transition; its motion
  belongs to the canvas. Exiting routes must relinquish their header portals.
- Give every visible cover a title and artist label that follows its position,
  without a filled label background or hover-only tooltip. The centered cover
  remains the current object. Review is the primary track action; sharing and
  saving remain quieter controls.
- Mobile search scopes float above the dock as independent slim rounded
  chips (28px visual surfaces inside 44px touch targets); the left
  capsule holds the Search field with a 45px inner
  target and 4px concentric padding. Only the persistent dock surfaces own
  their backgrounds, radii and depth; do not nest extra shadowed input bars. The shared backdrop blur
  softens the top and bottom without obscuring artwork.
- Selecting music on mobile replaces the header with one compact cover/title/
  artist link. The leading back arrow replaces the sidebar trigger and returns
  to all starter covers; the trailing options button holds sharing and memory
  actions. Desktop retains its existing header and previous-canvas navigation.
- The same mobile dock also morphs between Search input and selected-track
  actions: Review/Save with a Search icon, or Open/Share for albums and artists.
  Only the inner controls change, with short interruptible opacity
  transitions. Leave the outer surface mounted across app route changes.
  Recovering search restores its scopes and input in place; hover alone must
  not switch the dock.
- Each selected song, album, or artist has a shareable Search route that follows
  the focused canvas seed. Back restores the previous route and canvas frame.
  Share the Search route from the canvas. Keep canonical entity routes as
  explicit secondary destinations; do not merge these route responsibilities
  without validation.
- Search results use an opaque surface and structural skeletons. Keyboard users
  must be able to choose seeds and expand covers without manipulating WebGL.
- Song, album, and artist scopes filter seed search; they do not hide the active
  canvas. Keep back navigation and current identity compact, with secondary
  actions in the existing dialog/drawer pattern. Starting a new canvas must not
  silently erase taste memory.
- Stop automatic rotation for reduced motion and pause rendering offscreen.

## UI Review Checklist

Before calling a UI change done, check:

- desktop and mobile
- logged-in and logged-out states when relevant
- keyboard focus and dialog focus restoration
- text overflow and awkward wrapping
- cover/image outlines on dark backgrounds
- stable dimensions for controls and cards
- no layout shift during hover, loading, or success states
- contrast on dim screens
- animation in slow motion for meaningful transitions
- whether the UI still feels like a music review product when blurred or viewed
  at a glance

## Animation Review Workflow

For meaningful motion, record or inspect the transition slowly when practical.
Speed can hide flaws. At slower playback, check:

- Does the object move from a believable origin?
- Does anything resize, jump, or fade out of order?
- Is the exit softer than the entrance?
- Can the user still understand the state if the animation is interrupted?
- Does the motion clarify the product, or is it just decoration?

Fix what shows up at slow speed. The full-speed interaction will feel better.
