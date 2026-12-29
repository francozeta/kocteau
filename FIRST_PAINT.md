# First-paint performance experiment

Baseline: `5815291`, Cloudflare preview deployment `db7d4386-3f0b-47bf-8103-180b7f7a938c`, successful production-mode build `64359f32-9e16-45d4-ae41-81ff92d68661`.

| Guest route | Unique JS chunks initiated by LCP | Sum of build gzip kB | LCP ms | TTFB ms |
|---|---:|---:|---:|---:|
| / | 44 | 442.40 | 1380 | 264 |
| /reviews | 95 | 580.84 | 2304 | 508 |
| /search | 100 | 598.58 | 2024 | 524 |
| /login | 32 | 376.35 | 772 | 513 |

One synthetic Chromium sample per route, 390×844 viewport, fresh browser, protected preview, third-party requests blocked to prevent forwarding temporary Access credentials. No network/CPU throttling. LCP from buffered PerformanceObserver; sum unique script paths initiated by observed LCP using Vite production build gzip sizes (not all assets, not HTML inline scripts, not actual network bytes). All requested chunks matched build logs. This is restricted lab evidence, not field Core Web Vitals. Separate initial desktop sample on /: LCP 1848 ms. Biggest baseline browser chunks: CNB_eofD.js 90.31 kB gzip, Be-U_d1p.js 68.39, 5MdvJwOu.js 55.94, BugQofQy.js 54.06; CSS 49.89 kB gzip. Server-side OG WASM and server bundles excluded.

Changes: no automatic viewport route warming on selected app/landing/review links; 150 ms mouse or keyboard-focus intent, bounded cooldown, no provider resolver or auth warming. Landing auth import after 1 s, footer spotlight lazy on proximity, testimonial image preloads and rotation wait until proximity; notification list and review form module warming on explicit intent. Keep visible search input, feed content, navigation, real auth provider and existing discovery renderer eager. Separate first-paint preview/KV. Add build-time client chunk attribution; no new package. No production DNS, deployment or DB change.

## Candidate results

Commit `a611910`, build `5518ae1d-9157-4c3d-aa6b-131b537a0c1d`, successful production-mode preview deployment at https://first-paint-kocteau.francozeta.workers.dev/ . Independent KV cache. Same measurement procedure and viewport as baseline.

| Route | Before gzip kB | After gzip kB | Change | Chunks before → after | LCP before → after ms |
|---|---:|---:|---:|---:|---:|
| / | 442.40 | 271.93 | -38.53% | 44 → 26 | 1380 → 612 |
| /reviews | 580.84 | 532.64 | -8.30% | 95 → 79 | 2304 → 3588 (error-state sample, not comparable) |
| /search | 598.58 | 571.59 | -4.51% | 100 → 87 | 2024 → 3164 |
| /login | 376.35 | 376.42 | +0.02% | 32 → 32 | 772 → 628 |

All sampled chunk paths matched Vite build output. Home eventually requested 29 chunks totaling 337.38 kB during the observation window. Search subsequently rendered one search input and ten links in both candidates; repeated LCP 2472 ms baseline vs 1236 ms candidate (one sample each, sequential, not a statistical estimate). Reviews candidate initially displayed a temporary unavailable message; a later desktop smoke check rendered the normal Music reviews heading and 62 links. Baseline review retry rendered 66 links on mobile; link counts across viewports are not a parity assertion. The cause of the temporary unavailable state is not established. The first browser run returned Access errors and was discarded. Temporary Access policies and service tokens were deleted after each benchmark.

### Chunk attribution (candidate build)

Compressed whole-chunk size from Vite build logs; module composition from generateBundle renderedLength (uncompressed, pre-minification, not separable gzip sizes):

- Cx-H0g0k.js 90.31 kB: vinext + Sentry core/browser/browser-utils + RSC.
- Be-U_d1p.js 68.39 kB: React DOM/React/scheduler.
- CRoyMgI9.js 55.96 kB: Supabase auth/realtime/storage/PostgREST/Phoenix.
- BM2d9EF3.js 54.08 kB: vinext.
- NvkGeke1.js 39.20 kB: Motion/Framer Motion.
- PMIpx4xg.js 28.04 kB: Base UI.
- xkpRqdpI.js 26.32 kB approximately: TanStack Table and app code (not among the largest initial chunks of the sampled routes).
- CSPhxgQk.js 18.53 kB: Zod.
- CQyGe2Bo.js 17.05 kB: Hugeicons/app.
- Shader chunk DjHkxuzS.js 8.95 kB measured via plugin's gzipSync (Vite reports may use a different gzip configuration).

### Validation and limitations

Remote docs check, 343/343 tests (zero skipped), ESLint, TypeScript and production-mode build passed. New regression tests cover bounded intent policy and excluded routes. Four public route titles rendered in browser. Home hero and Search input checked; Reviews recovered on retry. Synthetic desktop hover targeted the /search anchor but did not show a fresh prefetch request in Resource Timing; actual hover network behavior not confirmed (could be cached, event simulation or adapter behavior). Authenticated editor, notifications, OTP/passkey and visual/interaction parity remain to be manually exercised. Footer spotlight reserves layout but is now only rendered with JS near the viewport; no-JS decorative parity is not proven. Landing session CTA may temporarily show Log in until deferred session resolution. No field LCP, no production DNS or traffic change. No claim that all regressions have been ruled out.

Release decision: retain both protected previews. Candidate demonstrates lower initial JS, especially landing; do not promote until repeatable LCP, review availability and real hover/authenticated behavior are verified. Next prioritize removing inactive Sentry from initial client graph (without losing production monitoring), separating guest shell from auth SDK, and targeted Motion/component chunking after measuring. The existing manual-only Cloudflare build trigger now points to first-paint; no automatic production deployment.
