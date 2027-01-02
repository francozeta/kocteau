# Shared Plans

[Current state](../CURRENT.md) | [Working contract](../AGENTS.md) | [Docs](../docs/README.md)

Keep only useful cross-device phases, decisions, and implementation handoffs here.
Link the coordinating issue and PR; neither a plan nor a checked box proves delivery.
Promote durable decisions to their owning document and mark superseded plans historical.

- [2027 brand identity and organic visibility](./brand-identity-seo-2027.md): current candidate and measured first-party/search baseline; earlier brand/canonical work remains historical evidence.
- [Brand identity and public indexability](./brand-identity-indexability.md): bounded live evidence and brand-first landing candidate under [#305](https://github.com/francozeta/kocteau/issues/305), delivery [PR #340](https://github.com/francozeta/kocteau/pull/340).
- [Track reviews first](./track-reviews-first.md) covers the local follow-up to #327 and the next navigation checks.
- [Track recommendation deferral](./track-recommendation-deferral.md): historical stages 0–1 candidate and verification limits under #261.
- [Public catalog stabilization](./RESEARCH.md) covers measurement and staged changes after [#325](https://github.com/francozeta/kocteau/pull/325). Start with track recommendations under [#261](https://github.com/francozeta/kocteau/issues/261).
- [Public root canonical](./root-public-canonical.md): serve the existing ISR landing at / for guests, keep private Feed at / for valid sessions, and unify canonical/sitemap signals. Stacked on PR #313.
- [Public Home build reliability](./home-build-reliability.md): isolate live
  landing reads from compilation while retaining on-demand ISR and the existing
  public HTML, read budgets and failure policies. Delivery:
  [PR #313](https://github.com/francozeta/kocteau/pull/313).

- [Canonical URLs and discovery reliability](./architecture-simplification.md):
  integrated URL migration, cache/account isolation, signal identity and
  independent ranking evidence. GitHub/Vercel own deployed status.
- [Compact-route SEO alignment](./compact-route-seo-alignment.md): retire the
  exact `/track` index, correct compact-route breadcrumbs and verify existing
  SSR detail links, preserving entity/provider compatibility. Delivery:
  [PR #312](https://github.com/francozeta/kocteau/pull/312).

[App audit and working context](./app-audit-continuity.md) records integrated defect
corrections and the remaining verification work. Studio coordination continues in
[issue #206](https://github.com/francozeta/kocteau/issues/206).

[Capacity and security audit](./capacity-security-audit.md) records the bounded
cloud measurement, data-plane incident and recovery, and prioritized follow-up.

Local experiments, diagnostics, screenshots, and private notes belong in ignored
`.plan/local/` or `.codex-private/`. They are not contributor documentation.

- [Journey tracing](./journey-tracing.md): first technical instrumentation delivery, local SDK/browser evidence and remaining coverage under [#263](https://github.com/francozeta/kocteau/issues/263), delivery [PR #264](https://github.com/francozeta/kocteau/pull/264).

- [End-to-end reliability baseline](./reliability-baseline.md): current diagnosis, selective redesign, repeated verification and product-experience exit gate under [#147](https://github.com/francozeta/kocteau/issues/147)/[#263](https://github.com/francozeta/kocteau/issues/263), coordinated in [PR #264](https://github.com/francozeta/kocteau/pull/264).

- [Public read reliability](./public-read-reliability.md): measured implementation following the capacity audit; merged in PR #221; cold-read reliability remains under investigation.

- [Scale readiness stages](./scale-readiness.md): cold reads, feed I/O, shared coordination and mixed-load verification; implementation in progress.

- [Search recovery](./search-recovery.md): typing amplification, recoverable errors and history/session continuity after the production incident.

- [Public read cache recovery](./public-read-cache-recovery.md): starter failure boundaries and render-scoped provider lookup reuse; isolated evidence and rollout limits.

- [Anonymous review recovery](./review-read-recovery.md): failed public list fills, explicit recovery and content-based guest verification under issue #240.

- [Primary rendering](./primary-render.md): staged home/feed delivery under #229, pinned dependency checks and latency limits.

- [Authenticated feed read bundle](./authenticated-feed-read-bundle.md): ranked cards and private viewer state in one authenticated read; current integration under #255.

- [Starter query work](./starter-query-work.md): narrow ranking rows, current SQL plans, payload comparisons and growth limits under #230.

- [Canonical route latency](./canonical-route-latency.md): production observations and controlled local reproductions of short-ID reads, false missing pages and primary dependency follow-ups under #259–#261.

- [Canonical read recovery](./canonical-read-recovery.md): strict route failures, Retry boundaries and controlled browser verification under [#260](https://github.com/francozeta/kocteau/issues/260)/[#263](https://github.com/francozeta/kocteau/issues/263), delivery [PR #266](https://github.com/francozeta/kocteau/pull/266).

- [Canonical navigation reads](./canonical-navigation.md): actual public-read reduction and controlled before/after navigation under [#259 / KOC-104](https://github.com/francozeta/kocteau/issues/259), delivery [PR #268](https://github.com/francozeta/kocteau/pull/268).

- [Review editor loading](./review-editor-loading.md): deferred editor code, real browser/byte verification and resource handoff under [#269 / KOC-112](https://github.com/francozeta/kocteau/issues/269), delivery [PR #270](https://github.com/francozeta/kocteau/pull/270).
