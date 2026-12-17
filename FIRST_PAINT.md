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

After metrics and validation pending. Do not promote automatically.
