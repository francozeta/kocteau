# Library

## Entry Points

- Routes: `app/(main)/library`; grid: `library-entity-grid.tsx`.
- Reads/state: `lib/queries/entity-library.ts`, `queries/entity-library.ts`.
- Writes: `app/api/entities/library`; bookmarks reuse Reviews components.

## Preserve

Library state is viewer-specific. Preserve entity identity and distinguish saved
music from bookmarked reviews. The catalog authority candidate shares the
review/Studio materializer; removing an unknown track does not create a catalog
entity or contact the provider. Follow [data boundaries](../../../../docs/core-architecture.md).

## Check

Run library tests, lint, and the web build. Check songs/albums/artists/bookmarks,
empty collections, save/remove rollback, signed-out access, and mobile overflow.

## Navigation

The hub checks identity and links to four private collections. Keep counts on
the collection pages so opening the hub does not load music or bookmarks.
Filter saved items in the database. Songs and albums also filter the inner
entity join by type. Artists need both types and deduplicate by artist ID.

Check Feed → Library → Songs → Back on a slow connection. The previous view
should remain visible while the thin pending indicator runs. Check that a
signed-out direct visit redirects to login with the original destination.
