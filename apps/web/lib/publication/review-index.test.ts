import assert from "node:assert/strict";
import { test } from "node:test";
import { buildReviewIndexSnapshot, createReviewAdmission, reviewIndexLimit, reviewIndexLifetimeMs } from "./review-index.ts";
import { serveReviewDocument } from "./review-document.ts";

const now = 1797500000000;
const known = "abcdef123456";
test("complete index is sorted and retains only public short identities", () => {
  const snapshot = buildReviewIndexSnapshot([{short_id: known, body:"never exported"}, {short_id:"000000000001"}], 2, now);
  assert.deepEqual(snapshot, { generatedAt: now, ids: ["000000000001", known] });
  assert.equal(createReviewAdmission(snapshot)(known, now), "known");
});
test("truncation, overflow, invalid and ambiguous identities reject the whole index", () => {
  for (const [rows, count] of [[[],1], [[{short_id: known}], reviewIndexLimit + 1], [[{short_id:"bad"}],1], [[{short_id:known},{short_id:known}],2]] as const) {
    assert.throws(() => buildReviewIndexSnapshot(rows, count, now));
  }
  assert.equal(createReviewAdmission({generatedAt:now,ids:[known,known]})(known,now),"unavailable");
});
test("expired, disabled and future snapshots do not claim absence", () => {
  const admit = createReviewAdmission(buildReviewIndexSnapshot([{short_id:known}],1,now));
  assert.equal(admit(known,now+reviewIndexLifetimeMs),"unavailable");
  assert.equal(admit(known,now-1),"unavailable");
  assert.equal(createReviewAdmission(null)(known,now),"unavailable");
});
test("ten thousand invented paths cause zero database reads; known IDs still recheck deletion", async () => {
  const resolve = createReviewAdmission(buildReviewIndexSnapshot([{short_id:known}],1,now));
  const admit = (id: string) => resolve(id,now);
  let reads = 0;
  const read = async () => { reads++; return []; };
  const url = (id: string) => new Request("https://core-integrity-kocteau.francozeta.workers.dev/publication/reviews/" + id + ".md");
  for (let i=0; i<10000; i++) {
    const result = await serveReviewDocument(url(i.toString(16).padStart(12,"0")),read,admit);
    assert.equal(result.status,404);
    assert.equal(result.headers.get("X-Kocteau-Publication"),"snapshot-miss");
  }
  assert.equal(reads,0);
  assert.equal((await serveReviewDocument(url(known),read,admit)).status,404);
  assert.equal(reads,1);
  const unavailable = await serveReviewDocument(url(known),read,createReviewAdmission(null));
  assert.equal(unavailable.status,503);
  assert.equal(reads,1);
});
