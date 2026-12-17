import assert from "node:assert/strict";
import { test } from "node:test";
import { getOrCreateLoader } from "./cache-loader.ts";

test("loader capacity and LRU recency hold under many unique inputs", () => {
  const store = new Map<string, () => Promise<number>>();
  const load = (key: number) => getOrCreateLoader(store,[key],()=>async()=>key);
  const oldest = load(0);
  for (let i=1;i<250;i++) load(i);
  assert.equal(load(0),oldest);
  load(250);
  assert.equal(store.size,250);
  assert.equal(store.has("[1]"),false);
  assert.equal(load(0),oldest);
});
test("expired loaders are discarded without changing a live entry", (t) => {
  let now = 0;
  t.mock.method(Date,"now",()=>now);
  const store = new Map<string, () => Promise<number>>();
  const load = (key:number)=>getOrCreateLoader(store,[key],()=>async()=>key);
  const first=load(1);
  now=600_000;
  const second=load(2);
  now=900_001;
  assert.notEqual(load(1),first);
  assert.equal(load(2),second);
});
