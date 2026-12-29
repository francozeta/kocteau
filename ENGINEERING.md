# Engineering principles

A portable, infrastructure-conscious development contract. Apply to new projects before choosing infrastructure; adopt in existing projects incrementally. Project-specific policies live in their owning documents.

## Principles

1. **Secure by default.** Private development environments, explicit public surfaces, server-side authorization, least-privilege credentials, separate secrets per environment. Never rely on robots.txt, a hidden URL or a user-agent as a security boundary.
2. **Public by design.** Publish only intentional documents. Maintain canonical URLs, accessible HTML, sitemap and explicit crawler policy. Machine-readable Markdown is a projection of the same public content, not a second source of truth. No private or draft content in public caches or agent documents.
3. **Edge first.** Reject clearly abusive requests before application execution; prefer platform-native WAF, targeted rate limits and static assets. Avoid blanket geography blocks or CAPTCHA. Keep app-level authorization and write limits.
4. **Cache first, not cache everything.** Serve immutable assets directly; cache only deliberately public data. Bound key cardinality, TTL, origin fan-out and invalidation. Never share session-specific responses. Private/delete transitions must revoke public representations before confirming completion.
5. **Bounded by design.** Explicit timeouts, concurrency, retries and request budgets. Local search before external expansion; cancel obsolete work, deduplicate requests and avoid unbounded discovery. Separate read and write costs.
6. **Measure before optimizing.** Track request count, CPU, wall latency, errors, cache hits, transfer and origin calls separately from real-user navigation. Compare equal time windows and workloads; never infer humans or savings from request counts alone.
7. **Resource discipline.** Use existing free/included capabilities before proposing new infrastructure. No paid plan, new metered service or recurring job without an explicit cost envelope and maintainer approval. Reuse existing observability; avoid per-event database writes and full-volume traces by default.
8. **Small, reversible delivery.** One focused branch and cohesive change, smallest useful local checks, private preview, explicit approval for production. Record the actual deployed version and rollback path. No unnecessary build, migration or CI run.
9. **One source of truth.** Product/design rules stay in their existing contracts. Infrastructure settings live in versioned configuration where supported; dashboard-only settings have a documented desired state and read-only drift check. No secrets, private identifiers or user data in public documentation.

## Change contract

Every change identifies the user outcome, touched surfaces, trust boundaries, resource impact, failure behavior, compatibility and rollback. New endpoints must be classified as static/public document, interactive read, authenticated write or internal/preview. Only public documents should be crawlable and share-cacheable.

Before release: verify guest and authenticated isolation; cache hit/miss and revocation; unknown routes fail cheaply; legitimate crawlers retain access; preview authentication cannot be bypassed; expensive paths have budgets and tested fallback. Validate only affected surfaces, then record evidence and limits. A successful build is not production verification.

## Budget template

| Metric | Baseline | Target | Evidence |
| --- | --- | --- | --- |
| Requests per user journey | Measure | No unexplained fan-out | Browser + edge |
| CPU per request / journey (p50/p95/p99) | Measure | No unexplained regression | Platform metrics |
| Origin/provider reads per journey | Measure | Explicit maximum | Instrumented test |
| Cache hits and invalidations | Measure | Stable keys; targeted updates | Edge and tests |
| Error rate / wall latency | Measure | Agreed service objective | Runtime metrics |
| Monthly usage and spend | Measure | Existing approved allowance | Billing dashboard |

Targets must be calibrated per project; never present a proposal as a measured result. Review anomalies read-only first. If a change exceeds the budget, stop promotion, diagnose and revert or narrow scope.

## Adoption

Copy this document and link it from the project's agent/contributor contract. Keep platform-specific policies in a maintainer guide, not a shared runtime package. Extract code only when two or more projects demonstrate the same tested need; do not introduce a dependency merely to share principles.
