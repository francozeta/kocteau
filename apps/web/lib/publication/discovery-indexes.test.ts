import assert from "node:assert/strict";
import { test } from "node:test";
import robots from "../../app/robots";
import { GET } from "../../app/llms.txt/route";

test("the agent-facing index advertises product content, not contributor docs", async () => {
  const response = GET();
  assert.equal(response.status, 200);
  const text = await response.text();
  assert.ok(text.includes("/reviews/{slug}-{id}"));
  assert.ok(text.includes("/sitemap.xml"));
  assert.ok(!text.includes("/docs"));
  assert.ok(!text.includes("Contributor documentation"));
});

test("robots removes the docs exception without changing product crawler access", () => {
  const route = robots();
  const rules = Array.isArray(route.rules) ? route.rules : [route.rules];
  for (const rule of rules) {
    assert.ok(![rule.allow].flat().includes("/docs"));
  }
  const discovery = rules.find(rule => [rule.userAgent].flat().includes("OAI-SearchBot"));
  const restricted = rules.find(rule => [rule.userAgent].flat().includes("GPTBot"));
  assert.ok([discovery?.allow].flat().includes("/"));
  assert.ok([restricted?.disallow].flat().includes("/"));
  assert.ok([restricted?.allow].flat().includes("/llms.txt"));
});
