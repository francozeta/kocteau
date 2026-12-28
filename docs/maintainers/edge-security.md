# Edge security and resource discipline

[Engineering principles](../../ENGINEERING.md) | [Operations](../operations.md)

## Desired state

- The canonical custom domain is the sole public production entrypoint. The production workers.dev hostname is disabled; native/version preview URLs remain enabled only with a verified Access policy.
- Keep `www.kocteau.com` as an explicit proxied redirect-only host. A Single Redirect sends HTTP and HTTPS to `https://kocteau.com` with status 308 and the original path and query. Check a nested path with a query after DNS changes. Other subdomains must remain independent.
- Cloudflare Access protects all previews for authorized account members, with a 24-hour session. Separate scoped service credentials are optional for approved automated checks. Never commit credentials or bypass Access for convenience.
- Keep application OTP/passkeys, Supabase authorization and RLS independent of infrastructure Access. A private preview does not authorize database writes or access to another user's data.
- Preserve public HTML, canonical URLs, sitemap and published Markdown. Restrict verified crawlers to published documents; block interactive catalog expansion, not public canonical pages.
- Reject high-confidence secret/development endpoint probes at the WAF; narrowly rate-limit costly catalog lookups. No global country blocks or general CAPTCHA. Unverified bots can spoof browser headers; treat user agents as hints only.
- Serve static assets before the Worker, cache only public data, bound external provider and database calls, and retain app-level write authorization. Never cache a transient upstream failure as authoritative absence.

On the canonical host, a separate GET/HEAD rule blocks the three unused
WordPress directory trees, exact phpinfo.php filenames and unpublished JS maps
under the Next static chunks directory. Revisit before publishing source maps.
Keep matches scoped to those paths. Avoid broad substring matches on listener
profiles, music slugs or queries. Verify rule hits separately from Worker CPU.

GET and HEAD requests for root PHP filenames or the wp-admin, wp-content and
wp-includes directories return an empty, non-indexable 404 inside the Worker before
routing. This saves rendering only. Keep nested files, authentication, API paths and
writes outside the shortcut. Revisit the classifier before serving any of these paths.

## Deployment configuration

Kocteau uses the programmatic Cloudflare configuration in [apps/web/cloudflare.config.ts](../../apps/web/cloudflare.config.ts). Use `workersDev: false` and `previewUrls: true`; these are cf/config fields, not Wrangler snake_case. Preserve existing preview-specific cache bindings and disabled preview telemetry. Verify the installed CLI accepts the fields and the resolved deployment retains the custom domain and protected previews.

The WAF, Access policy and rate limiting are zone/account controls; this source change does not create or replace them. Reconcile their desired state before production promotion. Do not duplicate the firewall in the runtime. Document deviations without committing IDs, raw probe payloads, credentials or private preview URLs.

## Resource and release gates

Use existing platform traffic, Worker CPU/latency, errors, cache, transfer and sampled logs; RUM is a distinct signal, not a count of all visitors. Search Console measures discovery, not HTTP requests. No new paid plan, analytics dataset, log export or database-backed telemetry without measured need and approval.

For visitor-facing status/error rates, filter zone Analytics by request source
`eyeball`; classify internal Cache API and origin subrequests separately.
Cloudflare records `cache.match()` misses/expiry as 504 with source
`edgeWorkerCacheAPI`, although the Worker receives an empty match and may
return HTTP 200. These are not visitor 5xx. Keep the hit-rate denominator,
request source and workload consistent before comparing windows. The December
27 post-release Help 504 rows were all internal cache misses; external 5xx
came only from the earlier, unrelated feed failure. Do not change cache policy
to suppress those normal log entries.
See [Cloudflare errors and exceptions](https://developers.cloudflare.com/workers/observability/errors/#504-responses-from-cache-api-lookups).


Review CPU per route and external-call fan-out; compare equal windows and workloads. If quotas or budgets approach their agreed limits, first isolate the cause, then narrow admission, caching or provider expansion. Retain useful human and legitimate crawler traffic. Do not set an arbitrary CPU cap until the actual request distribution and failure impact are known.

Before production promotion:

- Validate config/types and the smallest relevant tests locally; do not trigger a full build just for Markdown.
- Confirm custom domain public root, sitemap, canonical entity/review pages and Markdown work.
- Confirm production workers.dev cannot execute the application; verify anonymous preview access is challenged and an authorized preview works without changing app login.
- Confirm known probe requests are stopped at edge and normal Search/navigation remains functional; use bounded checks only. Inspect effective rule state and available event metrics.
- Verify isolated caches, secrets, and safe preview writes. No production data mutation during smoke tests.
- Record version, measured CPU/error baseline, caveats, and rollback. A failed gate stops promotion.

## Provisional resource budgets — 2026-12-17

Production-version aggregate (11:41–13:40 Lima, before alternate-host closure): 204 invocations, 0 execution errors, 20.819 CPU seconds; CPU p50 72.9 ms, p99 488.6 ms; wall p50 207.3 ms, p99 3.894 s. Version-level aggregates are not per-route or per-host evidence. Public-host route telemetry returned no rows; do not infer zero requests.

Initial engineering targets, not hard runtime caps. Validate with a bounded fixture and representative traffic window before making them release gates.

| Surface | Initial CPU p95 target | Origin budget / invariant |
| --- | ---: | --- |
| Static assets | No Worker invocation on eligible asset hits | No database or provider |
| WAF-rejected probes / blocked crawlers | No Worker invocation | No database or provider |
| Public document cache hit | 20 ms if Worker invoked | Zero database/provider on hit |
| Public document miss | 100 ms | At most one bounded published-data lookup; no live provider expansion |
| Unknown/unpublished routes | 20 ms | Reject from authoritative index when complete; do not cache upstream failure as 404 |
| Local Search | 100 ms | One ranked local lookup per settled query |
| External catalog expansion | 250 ms | One bounded remote request per settled explicit expansion, unless measured product requirements justify more |
| Authenticated writes / Feed | 250 ms | Existing authorization, bounded RPCs and targeted invalidation; measure separately |

Review comparable windows if CPU p99 exceeds 500 ms, wall p99 exceeds 4 s, new execution errors appear, published-document hits call external providers, or cache performance regresses. These are investigation triggers, not automatic shutdowns. For monthly resources use actual account allowance and alerts at 50/75/90% where available; do not infer Workers plan from domain plan. No new meter or automated load generator is required.

## Current rollout evidence

- Production alternate workers.dev hostname disabled via Cloudflare API; preview URLs remain enabled. Custom domain and preview-only Access policy confirmed before the change; subsequent Worker read confirmed both subdomain flags and original version at 100% traffic. Existing WAF and rate-limit rules remain active.
- Independent HTTP smoke (root, robots, sitemap, alternate host, anonymous preview) could not be completed because outbound DNS/HTTP was unavailable from the verification environment. Authenticated preview, installed CLI type/config validation, and post-change traffic measurements are outstanding.
- Source configuration was reconciled with the deployed publication-index source in the consolidation commit; no new runtime build is required to preserve the already-applied edge settings. Recheck public domain and both subdomain flags after deploy. For emergency rollback of hostname settings only, restore prior flags without altering Access or DNS.

## Bounded follow-up verification — 2026-12-17

- At 13:56 Lima, production workers.dev remained disabled, previews enabled, the public custom domain enabled, and the preview-only Access application and both custom firewall rules remained present.
- Observed edge traffic from 13:40 to 13:56: six requests, five HTTP 200 (root, Search, public profile, album resolver and a static asset) and one 308 redirect. Worker version metrics in the same window: 14 invocations, zero execution errors, 5.666 CPU seconds, CPU p50 482.3 ms; too few samples and different request denominators to claim improvement or regression.
- The rate-limit expression omitted legacy interactive Search resolver paths and trailing-slash/nested forms of the protected APIs. Updated the existing zone rule in place (version 2), adding those prefixes and retaining the 30 requests / 10 seconds per IP and edge location threshold. Cloudflare dry-run and write succeeded. No extra rules, builds, dependencies or services; canonical public documents and verified crawler exemptions are unchanged.
- Direct independent HTTP checks were attempted again but DNS/network access was unavailable; do not treat administrative checks or organic edge responses as a complete smoke suite. Verify anonymous preview challenge, authorized preview, robots/sitemap, canonical metadata and rate-limit behavior from an authorized development environment before promotion.
- At review, perf/core-integrity was 51 commits ahead of main; the documentation candidate was seven commits ahead of its core base before this follow-up. Do not promote the entire branch solely to ship this policy. Review the active product candidate and integrate the focused changes deliberately.

## References

- [Programmatic configuration](https://developers.cloudflare.com/cf/projects/cloudflare-config/)
- [workers.dev routes](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
- [Preview configuration](https://developers.cloudflare.com/workers/previews/configuration/)
- [Preview resource isolation](https://developers.cloudflare.com/workers/previews/resources/)
- [Custom WAF rules](https://developers.cloudflare.com/waf/custom-rules/)
- [Rate limiting](https://developers.cloudflare.com/waf/rate-limiting-rules/)

## Public documents

After rate limiting, the Worker may reuse anonymous GETs on the canonical host
for the help catalog, its pages and the product llms.txt index. Retired contributor
docs return an empty 404 before rate limiting, cache lookup or framework rendering. The internal copy expires after five minutes and uses a fresh key per
build. Cache errors fall back to rendering. Only a hit skips the framework.
Check repeated anonymous GETs after promotion. Preview hosts bypass this cache.

Keep reviews, profiles, catalog entities and sitemaps out until withdrawal and
visibility changes invalidate every public copy. Session, query, RSC, range
and conditional requests bypass the cache.

New preview builds watch web and package changes, root package and lock files
and the manual preview marker. Markdown-only changes are excluded. Check the
preview commit against the pull request before review. Production remains manual.
