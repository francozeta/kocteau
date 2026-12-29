import assert from "node:assert/strict";
import { test } from "node:test";
import { createRuntimeResource, runWithWorkerRequest } from "./request-scope.ts";

test("request resources never share pending work across simultaneous invocations", async () => {
  let serial = 0;
  const resource = createRuntimeResource(() => ({ id: ++serial, pending: new Map<string, Promise<string>>() }));
  const a = Promise.withResolvers<void>();
  const b = Promise.withResolvers<void>();
  const first = runWithWorkerRequest(async () => {
    const own = resource();
    own.pending.set("same-key", Promise.resolve("first"));
    a.resolve();
    await b.promise;
    assert.equal(resource(), own);
    assert.equal(await resource().pending.get("same-key"), "first");
    return own.id;
  });
  const second = runWithWorkerRequest(async () => {
    await a.promise;
    const own = resource();
    assert.equal(own.pending.has("same-key"), false);
    own.pending.set("same-key", Promise.resolve("second"));
    b.resolve();
    assert.equal(await resource().pending.get("same-key"), "second");
    return own.id;
  });
  const [firstId, secondId] = await Promise.all([first, second]);
  assert.notEqual(firstId, secondId);
  assert.notEqual(runWithWorkerRequest(() => resource().id), firstId);
});

test("Node fallback keeps existing non-Worker sharing", () => {
  const resource = createRuntimeResource(() => ({}));
  assert.equal(resource(), resource());
  assert.notEqual(runWithWorkerRequest(resource), resource());
});
