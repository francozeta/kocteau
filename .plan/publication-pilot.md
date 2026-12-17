# Public document pilot

- Live preview: /publication/reviews/<12-character-short-id>.md. Canonical review remains the citation URL. One fresh anonymous PostgREST read, no provider, session lookup, shared cache or writes. Invalid requests reject before origin. Non-indexable, missing or ambiguous data fail closed. No public production route.
- Static experiment: /publication-demo/review.html, review.md. Synthetic fixture only. Asset-first configured for preview; verify actual response headers and Worker invocation metrics. Not evidence of savings for real content yet.
- Next: authoritative index, bounded snapshot generation, atomic promotion, revocation on review/profile/entity deletion, purge variants, reconciliation after failures, metrics. No crawler-triggered generation. Do not enable persistent publication before these guarantees. No DB row per visit.

- Maintainer decision: HTML for humans and Markdown only for agents. No separate JSON publication format or schema maintenance. Internal DTO remains shared; existing application APIs are unchanged.
