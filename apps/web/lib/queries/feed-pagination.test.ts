import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalFeedCursor, decodeFeedCursor, encodeFeedCursor } from "./feed-pagination.ts";
const row={id:"73000001-0000-4000-8000-000000000001",created_at:"2026-12-16T15:01:02.123456+00:00",rating:4.5};
const pack=(p:unknown)=>Buffer.from(JSON.stringify(p)).toString("base64url");
test("cursor preserves precision and canonical ordering",()=>{
  const cursor=encodeFeedCursor(row,"latest");
  assert.deepEqual(decodeFeedCursor(cursor),{id:row.id,created_at:row.created_at});
  assert.equal(canonicalFeedCursor(pack({created_at:row.created_at,id:row.id,unused:true})),cursor);
  assert.equal(decodeFeedCursor(encodeFeedCursor(row,"top-rated"))?.rating,4.5);
});
test("malformed, oversized or non-scalar cursor fields cannot reach filter grammar",()=>{
  for(const bad of ["", "x".repeat(513),pack({...row,id:"not-a-uuid"}),pack({...row,created_at:"invalid"}),pack({...row,created_at:[]}),pack({...row,rating:100}),pack({...row,score:"bad"}),pack(null)]) assert.equal(decodeFeedCursor(bad),null);
});
