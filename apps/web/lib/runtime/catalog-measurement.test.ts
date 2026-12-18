import assert from "node:assert/strict";
import { test } from "node:test";
import { countCatalogRead, markTrackPrimary, markTrackRecommendations, measureCatalogRequest } from "./catalog-measurement.ts";

test("preview aggregates are request-local and never contain route identity or account data", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  const one = new Request("https://preview.test/tracks/private-title-123456789012");
  const two = new Request("https://preview.test/tracks/other-title-123456789012?musicMap=full&entityId=secret");
  const responses = await Promise.all([
    measureCatalogRequest(one, async () => {
      countCatalogRead("publicPostgrestFetch", 2);
      markTrackPrimary(true);
      await Promise.resolve();
      return new Response("track");
    }),
    measureCatalogRequest(two, async () => {
      countCatalogRead("providerLogical", 3);
      countCatalogRead("providerReuse", 1);
      countCatalogRead("providerFetch", 2);
      return new Response(new ReadableStream({
        async start(controller) {
          await new Promise(resolve => setTimeout(resolve, 5));
          markTrackRecommendations(5, true);
          controller.enqueue(new TextEncoder().encode("{}"));
          controller.close();
        },
      }));
    }),
  ]);
  await Promise.all(responses.map(response => response.text()));
  await measureCatalogRequest(new Request("https://preview.test/search?q=secret"), async () => new Response());
  assert.equal(log.mock.calls.length, 2);
  const samples = log.mock.calls.map(call => call.arguments[0] as Record<string, unknown>);
  const track = samples.find(sample => !sample.expanded);
  const recommendations = samples.find(sample => sample.expanded);
  assert.equal(track?.session, "authenticated");
  assert.equal(track?.publicPostgrestFetch, 2);
  assert.equal(track?.providerFetch, 0);
  assert.equal(recommendations?.providerFetch, 2);
  assert.equal(recommendations?.providerReuse, 1);
  assert.equal(recommendations?.visibleRecommendations, 5);
  assert.equal(recommendations?.partialProvider, true);
  assert.ok(!JSON.stringify(samples).includes("secret"));
  assert.ok(!JSON.stringify(samples).includes("private-title"));
});
