# Public document pilot

- Live preview: /publication/reviews/<12-character-short-id>.md. Canonical review remains the citation URL. One fresh anonymous PostgREST read, no provider, session lookup, shared cache or writes. Invalid requests reject before origin. Non-indexable, missing or ambiguous data fail closed. No public production route.
- Static experiment: /publication-demo/review.html, review.md. Synthetic fixture only. Asset-first configured for preview; verify actual response headers and Worker invocation metrics. Not evidence of savings for real content yet.
- Next: authoritative index, bounded snapshot generation, atomic promotion, revocation on review/profile/entity deletion, purge variants, reconciliation after failures, metrics. No crawler-triggered generation. Do not enable persistent publication before these guarantees. No DB row per visit.

- Maintainer decision: HTML for humans and Markdown only for agents. No separate JSON publication format or schema maintenance. Internal DTO remains shared; existing application APIs are unchanged.

## Publication index

One build-time anonymous read of review short_id only, exact count, cap 500, 10s deadline and no retries. No bodies or author identifiers stored. The generated module is disabled by default and atomically replaced in preview builds. Missing/truncated/ambiguous snapshots fail closed without breaking HTML. An unknown ID returns an uncached snapshot-miss 404; a known ID still performs the existing fresh public check (revocation). 24h expiry returns 503; new reviews await a new snapshot. No persistent publication, R2, KV or database mutations. Canonical HTML routes are deliberately unchanged. Next step: an independently refreshed authoritative index and revocable static Markdown/HTML publication, with measured CPU and visibility guarantees.
