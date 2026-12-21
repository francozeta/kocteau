import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ReviewCommentsPanel from "../../components/reviews/review-comments-panel.tsx";

test("guest review HTML keeps replies optional and returns to the canonical after login", () => {
  const client = new QueryClient();
  const returnPath = "/reviews/memory-alex-g-7fec26b875ef";
  const html = renderToStaticMarkup(createElement(QueryClientProvider, { client },
    createElement(ReviewCommentsPanel, {
      reviewId: "7fec26b8-75ef-4000-8000-000000000000",
      isAuthenticated: false, initialCount: 2, variant: "inline", returnPath,
    }),
  ));
  client.clear();
  assert.match(html, /<details>/);
  assert.ok(html.includes(`/login?next=${encodeURIComponent(returnPath)}`));
  assert.doesNotMatch(html, /No replies yet|temporarily unavailable/);
});
