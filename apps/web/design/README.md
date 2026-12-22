# Kocteau design catalog

The initial catalog uses the real web primitives and global design tokens from
[`DESIGN.md`](../../../DESIGN.md). It is isolated from the web app's routing,
authentication, and catalog queries. Product behavior is not simulated as a
published review or saved record. The first patterns are local examples only.

## Run and verify

```bash
pnpm --filter web design:dev
pnpm --filter web design:build
```

The latter emits `apps/web/design-dist/` as a separate asset bundle. It does not
run the application build or deploy anything. Serve the output using any static
server (for example `python -m http.server 4173 --bind 127.0.0.1 --directory apps/web/design-dist`).
With the existing external Playwright setup, run:

```bash
node apps/web/tests/load/verify-design-catalog.mjs
```

`KOCTEAU_PLAYWRIGHT_MODULE` and `KOCTEAU_CHROMIUM_EXECUTABLE` may point to an
existing browser installation. The check runs against the static bundle at
`http://127.0.0.1:4173`, and verifies layout at 1440, 390 and 320 px, theme,
code disclosure, dialog focus restoration, a text field, tabs and rating. No
external browser requests should occur during the journey. It does not claim
physical iOS or production acceptance.

## Boundaries

- Global tokens and primitives remain the source of truth; catalog styling
  owns only the documentation shell. No new dependencies or second token map.
- Keep code examples small and import the real component. Compact primitives
  and touch-sized instances are distinct. Add a pattern only after its actual
  product UI is verified. Example data is local and never reaches production.
- Current primitives expose seams worth auditing separately: the small default
  button/input sizes, compact tabs, and the generic skeleton's default pulse.
  The catalog demonstrates touch-sized overrides and static structural skeletons
  without changing product callers.
- The candidate is noindex and entirely static at runtime. Hosting it at
  `/design/` through Workers Static Assets is a separate promotion step; validate
  asset-only requests and routing before adding the route to production. Do not
  send the catalog through session refresh or add Supabase/Deezer bindings.
