# Brand identity and public indexability

Scope: [#305](https://github.com/francozeta/kocteau/issues/305); delivery:
[PR #340](https://github.com/francozeta/kocteau/pull/340). Baseline
`0779421699a081df03e08fa13d83c2c3a5dd507e`. Public HTTP checks on
2026-12-23 UTC (evening of 22 December in Lima). No production write or load test.

Product constraint (November 16 decision in #305): no FAQ in the landing or
core, including FAQPage/QAPage markup. Preview acceptance applies to the
brand identity candidate, not to reconsidering this existing decision.

## Observed

- Anonymous `GET /` and `GET /home`: both 200, canonical
  `https://kocteau.com`, no HTML robots noindex, same landing title and
  editorial H1 in server HTML. A single request using a Googlebot user-agent
  also received the guest landing; it cannot establish verified Googlebot access.
- `GET /reviews`, the Memory and Sea, Swallow Me canonical reviews, Memory
  track, Alex G artist, and Kocteau public profile: 200, self-canonical, no
  observed noindex. Public HTML links connect home, reviews, track and author.
- `GET /sitemap.xml`: 119 unique URLs, including root, 12 review details,
  11 tracks, 24 albums, 23 artists, five profiles, docs/help and curators.
  No /home, legacy provider paths, workers.dev, www, or query strings.
  `robots.txt` returns 200 and announces the canonical sitemap; wildcard and
  discovery crawler rules allow canonical pages and exclude interactive routes.
- HTTPS www reviews with query string gives 308 preserving path and query.
  /feed gives 308 to root. No session was used.
- [Memory review](https://kocteau.com/reviews/memory-alex-g-7fec26b875ef)
  currently has content and a self-canonical; the previous Search Console
  soft-404 classification is not disproven by a single HTTP read. Determine
  Google's selected canonical and rendered content in URL Inspection.
- A deliberately nonexistent compact review with ID `000000000000`
  returns 200 and noindex, no canonical, no H1 (a streamed not-found response).
  This is a real protocol mismatch, but not evidence that the valid Memory
  review is absent. Next.js documents the streaming 200 behavior. A second
  origin-read preflight or removing the loading boundary without verifying
  reading/navigation would violate the resource and UX contracts. Investigate
  an authoritative, existing-read early 404 path separately; do not add a
  crawler-specific branch, DB queries per request, or a stale negative index.
- The portfolio homepage links directly to Kocteau; its case study already
  identifies `https://francozeta.com/work/kocteau#case-study` with creator
  `https://francozeta.com/#franco-zeta` and workExample `https://kocteau.com`.
  Kocteau's published site graph has Organization, WebSite and WebApplication;
  founder and case-study relationship were absent. The homepage title was
  `Music reviews from real listeners | Kocteau`. GitHub and the existing
  Vercel Community post provide external corroboration.
- Search results for combined brand terms contain both Kocteau and Cocteau
  results. This does not establish the cause of indexing exclusions, search
  demand, clicks, ranking changes, or Google's spelling decisions.

## Candidate

Use one absolute landing title (`Kocteau — Music reviews & discovery`) across
HTML, social metadata and the home WebPage node, with no double suffix. Keep
the editorial hero/H1, the internal page titles, robots directives and routes.
Link the Organization founder to the existing portfolio Person ID. Link the
WebApplication to its publisher and existing portfolio case study. Provide
visible attribution via a normal link in the existing footer. No FAQ, new
pages, fetches, dependencies, database schema, redirect or cache changes.

## Acceptance

- Local metadata, structured-data, sitemap and compact URL tests: 20 passed.
- Validate an isolated preview: guest root and /home must preserve the same
  canonical, new title, social metadata and site graph; footer link valid.
  Internal reviews must retain their titles; signed-in root must remain
  noindex/private. No full application build or signed-in preview run for this
  local candidate.
- After approved promotion, use Search Console property `kocteau.com` to
  inspect root and Memory review; compare Google-selected canonical and live
  render. Request recrawl only for corrected canonical pages. Compare
  indexed pages and branded query impressions/clicks/CTR over 28-day windows;
  do not attribute causality without evidence.
- Investigate true 404s on unknown compact IDs independently, preserving
  not-found vs transient-upstream failure and current navigation geometry.

References: [Google site names](https://developers.google.com/search/docs/appearance/site-names),
[title links](https://developers.google.com/search/docs/appearance/title-link),
[soft 404s](https://developers.google.com/search/docs/crawling-indexing/troubleshoot-crawling-errors/),
[Next.js not-found](https://nextjs.org/docs/app/api-reference/file-conventions/not-found).
