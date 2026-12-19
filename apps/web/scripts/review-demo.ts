import { projectPublicReview, renderReviewMarkdown, type PublicReviewRow } from "../lib/publication/review-document";

export const exampleReview: PublicReviewRow = {
  "id": "abcdef12-3456-4000-8000-000000000001",
  "title": "An example listening note",
  "body": "This synthetic review contains enough words for the public editorial policy. It is not a real listener opinion. <b>Literal</b>.",
  "rating": 4,
  "created_at": "2026-12-17T00:00:00Z",
  "updated_at": "2026-12-17T00:00:00Z",
  "author": {
    "username": "example",
    "display_name": "Example",
    "onboarded": true
  },
  "entities": {
    "id": "12345678-1234-4000-8000-000000000001",
    "type": "track",
    "title": "Example track",
    "artist_name": "Example artist"
  }
};

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

// Complete output for a clean preview build. Never read live rows or session state.
export function reviewDemoAssets(site: string | undefined, row: PublicReviewRow | null = exampleReview) {
  if (site !== "https://core-integrity-kocteau.francozeta.workers.dev" || row?.id !== exampleReview.id) return [];
  const doc = projectPublicReview(row);
  if (!doc) return [];
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><link rel="canonical" href="${escape(doc.canonical_url)}"><title>Kocteau / Publication lab</title><style>html{color-scheme:dark}body{margin:0;background:#111;color:#eee;font:16px/1.6 system-ui,sans-serif}main{max-width:640px;margin:9vh auto;padding:24px}header{font-size:13px;color:#aaa;border-bottom:1px solid #333;padding-bottom:16px}h1{font-size:clamp(28px,6vw,44px);line-height:1.1;font-weight:600;letter-spacing:-.04em;margin:32px 0 4px}small{color:#aaa}nav{display:flex;gap:24px;border-top:1px solid #333;padding-top:18px;margin-top:36px}a{color:inherit;text-underline-offset:4px}blockquote{margin:24px 0;color:#ddd}</style></head>
<body><main>
<header>Synthetic review</header>
<h1>${escape(doc.music.title)}</h1>
<p>${escape(doc.music.artist ?? "")}</p>
${doc.title ? `<h2>${escape(doc.title)}</h2>` : ""}
<blockquote>${escape(doc.body ?? "").replace(/\r?\n/g, "<br>")}</blockquote>
<p>Rating: ${doc.rating} · ${new Date(doc.created_at).toISOString().slice(0, 10)}</p>
<nav aria-label="Representations"><a href="review.md">Markdown</a></nav>
</main></body></html>`;
  return [
    { fileName: "publication-demo/review.html", source: html },
    { fileName: "publication-demo/review.md", source: renderReviewMarkdown(doc) },
  ];
}
