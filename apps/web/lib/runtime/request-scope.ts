import { AsyncLocalStorage } from "node:async_hooks";

// Only the scope carrier is global; I/O and pending promises belong to one invocation.
// Symbol.for also accommodates duplicate server modules in the same runtime realm.
type Scope = Map<symbol, unknown>;
const storageKey = Symbol.for("kocteau.worker.request-scope.v1");
const globals = globalThis as typeof globalThis & { [storageKey]?: AsyncLocalStorage<Scope> };
const storage = globals[storageKey] ??= new AsyncLocalStorage<Scope>();

export function runWithWorkerRequest<T>(run: () => T): T {
  return storage.run(new Map(), run);
}

/** Keep existing Node coalescing; never share pending I/O across Worker requests. */
export function createRuntimeResource<T>(create: () => T): () => T {
  const key = Symbol("request-resource");
  let nodeResource: T | undefined;
  return () => {
    const scope = storage.getStore();
    if (scope) {
      if (!scope.has(key)) scope.set(key, create());
      return scope.get(key) as T;
    }
    // A separately bundled Worker realm might not inherit our scope.
    // Prefer a fresh resource to accidentally sharing an I/O object.
    if (globalThis.navigator?.userAgent === "Cloudflare-Workers") return create();
    return nodeResource ??= create();
  };
}

/** Resource scoped strictly to one Worker invocation; no process-wide fallback. */
export function createRequestResource<T>(create: () => T): () => T | undefined {
  const key = Symbol("request-resource");
  return () => {
    const scope = storage.getStore();
    if (!scope) return undefined;
    if (!scope.has(key)) scope.set(key, create());
    return scope.get(key) as T;
  };
}
