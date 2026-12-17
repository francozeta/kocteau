# Edge security and resource discipline

[Engineering principles](../../ENGINEERING.md) | [Operations](../operations.md)

## Desired state

- The canonical custom domain is the sole public production entrypoint. The production workers.dev hostname is disabled; native/version preview URLs remain enabled only with a verified Access policy.
- Cloudflare Access protects all previews for authorized account members, with a 24-hour session. Separate scoped service credentials are optional for approved automated checks. Never commit credentials or bypass Access for convenience.
- Keep application OTP/passkeys, Supabase authorization and RLS independent of infrastructure Access. A private preview does not authorize database writes or access to another user's data.
- Preserve public HTML, canonical URLs, sitemap and published Markdown. Restrict verified crawlers to published documents; block interactive catalog expansion, not public canonical pages.
- Reject high-confidence secret/development endpoint probes at the WAF; narrowly rate-limit costly catalog lookups. No global country blocks or general CAPTCHA. Unverified bots can spoof browser headers; treat user agents as hints only.
- Serve static assets before the Worker, cache only public data, bound external provider and database calls, and retain app-level write authorization. Never cache a transient upstream failure as authoritative absence.

## Deployment configuration

Kocteau uses the programmatic Cloudflare configuration in [apps/web/cloudflare.config.ts](../../apps/web/cloudflare.config.ts). Use `workersDev: false` and `previewUrls: true`; these are cf/config fields, not Wrangler snake_case. Preserve existing preview-specific cache bindings and disabled preview telemetry. Verify the installed CLI accepts the fields and the resolved deployment retains the custom domain and protected previews.

The WAF, Access policy and rate limiting are zone/account controls; this source change does not create or replace them. Reconcile their desired state before production promotion. Do not duplicate the firewall in the runtime. Document deviations without committing IDs, raw probe payloads, credentials or private preview URLs.

## Resource and release gates

Use existing platform traffic, Worker CPU/latency, errors, cache, transfer and sampled logs; RUM is a distinct signal, not a count of all visitors. Search Console measures discovery, not HTTP requests. No new paid plan, analytics dataset, log export or database-backed telemetry without measured need and approval.

Review CPU per route and external-call fan-out; compare equal windows and workloads. If quotas or budgets approach their agreed limits, first isolate the cause, then narrow admission, caching or provider expansion. Retain useful human and legitimate crawler traffic. Do not set an arbitrary CPU cap until the actual request distribution and failure impact are known.

Before production promotion:

- Validate config/types and the smallest relevant tests locally; do not trigger a full build just for Markdown.
- Confirm custom domain public root, sitemap, canonical entity/review pages and Markdown work.
- Confirm production workers.dev cannot execute the application; verify anonymous preview access is challenged and an authorized preview works without changing app login.
- Confirm known probe requests are stopped at edge and normal Search/navigation remains functional; use bounded checks only. Inspect effective rule state and available event metrics.
- Verify isolated caches, secrets, and safe preview writes. No production data mutation during smoke tests.
- Record version, measured CPU/error baseline, caveats, and rollback. A failed gate stops promotion.

## References

- [Programmatic configuration](https://developers.cloudflare.com/cf/projects/cloudflare-config/)
- [workers.dev routes](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)
- [Preview configuration](https://developers.cloudflare.com/workers/previews/configuration/)
- [Preview resource isolation](https://developers.cloudflare.com/workers/previews/resources/)
- [Custom WAF rules](https://developers.cloudflare.com/waf/custom-rules/)
- [Rate limiting](https://developers.cloudflare.com/waf/rate-limiting-rules/)
