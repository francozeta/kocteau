# Brand identity and organic visibility — 2027-01-02

## Decision

Prioritize brand/category clarity and truthful public HTML; freeze creative experiments.
This is a review candidate based on main `16add18533b9b3fc73be64b277d129e7c4739632`,
after the optical K identity. No production publication, database write, route or
cache migration, new service, WAF change or authentication change is authorized by
this stage. PR #337 (canonical sitemap/guest replies) and #290 (agent access)
remain independent; do not duplicate their unmerged scope.

## Observed baseline (read-only, 2027-01-02 UTC)

Google Search Console property `sc-domain:kocteau.com`, finalized data 2026-12-03
through 2026-12-30 (28 days, Google Pacific dates):

| URL | Impressions | Clicks | CTR | Avg. position |
| --- | ---: | ---: | ---: | ---: |
| / | 14 | 0 | 0% | 9.0 |
| /home (alternate) | 4 | 0 | 0% | 16.0 |
| /reviews | 9 | 0 | 0% | 3.7 |
| /artists/cocteau-twins-d0cb89df761a | 146 | 2 | 1.37% | 10.9 |
| /reviews/sea-swallow-me-cocteau-twins-f81673e3557c | 131 | 0 | 0% | 9.3 |
| /tracks/sea-swallow-me-cocteau-twins-806fa97db9d4 | 156 | 0 | 0% | 16.7 |
| /tracks/sea-swallow-me-cocteau-twins/806fa97db9d4 (historical) | 235 | 0 | 0% | 10.9 |

A query filter containing `kocteau` returned no visible rows from 2026-09-30
through 2026-12-30, grouped by query/country. Privacy-thresholded Search Console
queries can be absent from the report; this is not evidence that nobody ever
searched the brand. Earlier windows are not directly comparable.

OpenSEO live country-level Google SERP, depth 10, six expressions, US/English
and Peru/Spanish. 10 organic rows returned in each successful lookup.
30 credits reported for both batches; cached collection retries 0. Domain matches
only; provider results use opaque redirect URLs, not verified final page URLs.

| Exact query | United States | Peru |
| --- | --- | --- |
| kocteau | Not in first 10; Jean Cocteau #1 | Not in first 10; Jean Cocteau #1 |
| kocteau music | Not in first 10; Cocteau Twins results | Not in first 10; Cocteau Twins results |
| kocteau reviews | Not in first 10 | Not in first 10 |
| kocteau music reviews | Not in first 10 | Unknown (provider error) |
| kocteau app | Unknown (provider partial-result error) | Not in first 10 |
| kocteau.com | Not in first 10 | #1 brand homepage title; additional domain results |

The leading issue is brand recognition, not a proven homepage indexing failure.
These exact commercial and brand queries are the reproducible baseline; no
promised future position or volume.

### Index inspection and direct HTTP (bounded sample)

Google's stored URL Inspection status and live anonymous GET are different clocks:

- Root submitted/indexed, fetched successfully in mobile crawl on Dec 31; both
  Google-selected and declared canonical are `https://kocteau.com/`.
- `/home` is an alternate page with proper canonical to root; both live return
  200 with a single old H1, brand-first title, 300-second ISR, real public links,
  3 JSON-LD scripts and no noindex directive.
- Reviews and Curators index inspections pass; compact artist, track, album and
  individual review inspected as submitted/indexed with self-canonical.
- Old split track variant is correctly "Page with redirect"; actual old split
  artist, track, review variants return 308 to compact URLs. The old artist
  inspection still shows indexed from a September 27 crawl: stale Google state,
  not a newly identified redirect defect. Preserve canonical routes.
- `/u/kocteau` is discovered, currently not indexed; reason not established.
  Reinspect after publication; do not manufacture thin profiles for indexing.
- Search returns 200/noindex, Library returns private no-store/noindex, `/docs`
  retired 404/noindex; these are intended exclusions.
- Live `/sitemap.xml` 200, 222 unique URLs: root 1, reviews 13 (including index),
  curators 1, help 6, tracks 11, albums 104, artists 81, profiles 5. Sitemap size
  is not an index count. No retired docs, search, library or `/home` in this sample.
- `robots.txt`, `llms.txt` and manifest return 200. Generic Python HTTP client
  received 403/1010; normal curl GET returned 200 on sampled public documents.
  GSC confirmed successful mobile crawls. No evidence here of blocking verified
  Google crawlers; no WAF/robots change. No direct comprehensive coverage export
  or full orphan/depth crawl; sample only.
- Production root and landing expose fake writer roster and retired Studio/Health
  navigation in the mini UI. The hardcoded mock review closely matches an actual
  public Sea, Swallow Me review, but is not connected to its current publication.
  Existing external testimonials reference posts, but their provenance was not
  established in this audit. Replace the promotional claims, not invent them.

## Proposed before/after

| Surface | Before | Candidate |
| --- | --- | --- |
| H1 (one semantic heading) | Keep what the music left behind. | Music reviews, curation & discovery. |
| Title | Kocteau — Music reviews & discovery | Kocteau — Music Reviews, Curation & Discovery |
| Description | Music reviews from real listeners. | Review tracks, explore albums, build your music library and discover music through listeners and editorial curation. |
| Editorial phrase | Primary heading | Secondary editorial interlude |
| Mini feed | Hardcoded review/author, writer roster, retired navigation | Public review stack from existing promise; current one-column reading shell, desktop sidebar, mobile dock, single For You view; no right rail, unverifiable writer or account |
| Social proof | External testimonial carousel | Existing visual interlude with brand's own editorial line; no unverified quote attribution |
| Structured identity | Organization, WebSite, WebPage, WebApplication, review/track/profile graphs | Same stable organization/site/app/page IDs and founder/case-study identity; aligned descriptions, no marketing alternate names or unverified profile sameAs; album graph and conditional explicit group/person artist type |
| Album description | Promises reviews | Describes tracks and release context (actual surface) |

Track reviews are implemented; album review/rating creation is not advertised.
Artist type is asserted only from explicit displayed group/person information,
not inferred from the artist name. MusicRecording/Review and existing
BreadcrumbList and exact provider entity identity remain. No aggregate rating
or review claim is added to album/artist pages. Profile external links remain
visible; the schema omits unverified identity equivalence.

## Verification and budgets

The landing still starts exactly the existing public review and starter promises.
The mini review stack uses the same promise as the public review list and the
review feature example; starter tracks are used only by the search feature tile.
The frame's original heights, existing CSS word reveal timing and CTA destinations
are retained. The brand stays in the header, metadata and structured site identity;
the H1 is category-only after visual review.
Do not use actual customer sessions for preview verification.

Exact candidate requires existing Verify (unit, docs, lint, Next/type build) and
Native navigation gates; the isolated landing-specific production-build fixture
checks on-demand ISR, failure/recovery, anonymous root rewrite, noindex suffix,
one real SSR H1, matching title, real public preview, single reading column, current header and responsive navigation, no fake roster, unchanged
public read budget and cached zero origin reads. WebKit mobile and desktop
screenshots use only disposable fixture data. No physical iPhone, live origin
timing, or protected hosted production-like preview is claimed by an isolated run.
The older `verify-primary-render.mjs` harness still refers to superseded route
paths; its old H1 assertion and load smoke fixture are updated, but this candidate
uses the actual current Home production-build fixture as the acceptance gate.
No new runtime dependency/polling, data fetch, schema or infrastructure.

## Next, not yet implemented

- Existing review, track, album, artist and profile pages expose public HTML
  links; direct evidence includes compact review/track/artist routes and their
  self-canonical. Preserve high-performing music pages and deliberate noindex.
  A deeper crawl can identify actual orphan and thin catalog pages; do not
  promote a broader canonical or sitemap rewrite without measurable evidence.
- Public portfolio root and Kocteau case study already link to the official domain
  and expose the existing founder/case-study IDs. README copy is aligned in this
  repository. No third-party links purchased, profiles created or external repo
  changes made. Curators' onboarding metadata is specific to the visible invitation.
- Check the same finalized GSC filters at 7, 14, 28, and 90 days **after confirmed
  production publication**, plus URL Inspection of root, alias, compact canonical,
  previously unindexed profile and old artist redirect. Track impressions, clicks,
  CTR, average position, query visibility, country and indexed state independently.
  Compare equivalent complete windows; SERP results cost credits, rerun the six
  exact queries only at baseline/28/90 days or on material GSC change. In small
  samples, prioritize confirmed brand queries and indexing over percent growth.
  A position target is a goal, not a forecast.

## Visual review refinement

Current production source (`16add185`) establishes the single-column Feed:
`app-shell.tsx` uses `kocteau-main-grid` with one column, `authenticated-feed-surface.tsx`
uses the centered review column, `primary-navigation.ts` defines Feed/Search/Reviews/Library,
`feed-view-tabs.tsx` places one For You trigger in the header, and `mobile-bottom-bar.tsx`
uses Feed/Reviews/Library/Profile plus separate Search. The landing preview now mirrors
those visible surfaces using static controls and shared review/navigation definitions.
It does not mount an authenticated AppShell or impersonate a viewer. A mobile-only
dock is inside the preview, not attached to the public landing. No right rail or
starter picks appear as a Feed module. The title, descriptions, canonical and JSON-LD
brand identifiers remain unchanged.
