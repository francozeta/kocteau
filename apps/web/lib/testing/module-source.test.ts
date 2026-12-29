import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { fixtureModuleSource } from "./module-source.ts";

test("fixture hooks expose named and default exports to the actual ESM linker", async () => {
  const key = "kocteau.fixture-module-source.test";
  const expected = () => "fixture";
  const stubs = { module: { cache: expected, default: expected }, empty: {} };
  Object.defineProperty(globalThis, Symbol.for(key), { value: stubs, configurable: true });
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "fixture-source:consumer" || specifier === "fixture-source:module" || specifier === "fixture-source:empty") {
        return { url: specifier, shortCircuit: true };
      }
      return next(specifier, context);
    },
    load(url, context, next) {
      if (url === "fixture-source:consumer") return {
        format: "module",
        source: 'import def, { cache } from "fixture-source:module"; import "fixture-source:empty"; export { def, cache };',
        shortCircuit: true,
      };
      if (url === "fixture-source:module" || url === "fixture-source:empty") return {
        format: "module",
        source: fixtureModuleSource(key, stubs, url.slice("fixture-source:".length)),
        shortCircuit: true,
      };
      return next(url, context);
    },
  });
  try {
    const specifier = "fixture-source:consumer";
    const loaded = await import(specifier);
    assert.equal(loaded.cache, expected);
    assert.equal(loaded.def, expected);
  } finally {
    hooks.deregister();
    Reflect.deleteProperty(globalThis, Symbol.for(key));
  }
});
