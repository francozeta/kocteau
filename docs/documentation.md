# Documentation

Contributor documentation belongs in the repository, not in Kocteau's public
product routes. Do not publish repository guides through HTML, raw Markdown,
sitemaps, or an agent-facing documentation index. Product Help, legal pages,
changelog and the product-level discovery index are separate surfaces.

## Edit And Check

Edit the canonical Markdown in its owning directory or under `docs/`.
`docs/meta.json` lists the sources for checking relative links and headings.

```bash
pnpm docs:check
```

The check parses Markdown and validates links and registered heading anchors.
It writes no generated modules, catalogs or public assets. The application
dev/build commands no longer compile contributor documentation.

When adding a guide, link it from the [repository index](./README.md), register
its source for validation as appropriate, and keep one canonical source per
fact. Follow the [working contract](../AGENTS.md) and retain sensitive details
outside version control.
