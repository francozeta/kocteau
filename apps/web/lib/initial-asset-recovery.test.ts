import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { initialAssetRecoveryScript } from "./initial-asset-recovery";

const built = "a".repeat(40);
const next = "b".repeat(12);
const key = "kocteau:initial-asset-recovery";
class Script { constructor(public src: string) {} }
class Link { constructor(public href: string, public rel = "stylesheet") {} }

function fixture({ version = `0.3.16+git.${next}`, unavailable = false, previous = "", storageThrows = false } = {}) {
  const listeners = new Map<string, Set<(event?: unknown) => void | Promise<void>>>();
  const requests: [string, RequestInit][] = [];
  let reloads = 0;
  let stored = previous;
  const window = {
    addEventListener(name: string, listener: (event?: unknown) => void) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name)?.add(listener);
    },
    removeEventListener(name: string, listener: (event?: unknown) => void) { listeners.get(name)?.delete(listener); },
  };
  const storage = {
    getItem(name: string) { assert.equal(name, key); if (storageThrows) throw Error("denied"); return stored; },
    setItem(name: string, value: string) { assert.equal(name, key); stored = value; },
  };
  runInNewContext(initialAssetRecoveryScript(built)!, {
    window, HTMLScriptElement: Script, HTMLLinkElement: Link, URL, AbortController,
    location: { origin: "https://kocteau.test", href: "https://kocteau.test/reviews", reload: () => { reloads++; } },
    sessionStorage: storage, setTimeout, clearTimeout, Date,
    fetch: (url: string, init: RequestInit) => { requests.push([url, init]); return unavailable ? Promise.reject(Error("offline")) : Promise.resolve({ ok: true, text: async () => version }); },
  });
  const dispatch = (name: string, target?: unknown) => Promise.all([...listeners.get(name) ?? []].map(listener => listener({ target })));
  return { dispatch, requests, reloads: () => reloads, stored: () => stored };
}
const script = () => new Script("https://kocteau.test/_next/static/chunks/old.js");

test("only an exact build hash enables the inline recovery", () => {
  for (const value of [null, undefined, "", "x".repeat(40), "<script>", "a".repeat(12)]) assert.equal(initialAssetRecoveryScript(value), null);
  assert.ok(initialAssetRecoveryScript(built)?.includes('aaaaaaaaaaaa'));
});
test("one missing initial chunk checks static build identity and reloads once", async () => {
  const f = fixture();
  await Promise.all([f.dispatch("error", script()), f.dispatch("error", new Link("https://kocteau.test/_next/static/css/old.css"))]);
  assert.equal(f.requests.length, 1);
  assert.equal(f.requests[0][0], "/version.txt");
  assert.equal(f.requests[0][1].cache, "no-store");
  assert.equal(f.requests[0][1].redirect, "error");
  assert.equal(f.reloads(), 1);
  assert.ok(f.stored().startsWith(next + ":"));
});
test("initial CSS failures use the same single recovery", async () => {
  const f = fixture();
  await f.dispatch("error", new Link("https://kocteau.test/_next/static/css/old.css"));
  assert.equal(f.reloads(), 1);
});
test("normal loads, external images, nonhashed files and hydrated pages never request version", async () => {
  const f = fixture();
  for (const target of [new Script("https://other.test/_next/static/a.js"), new Script("https://kocteau.test/api/x.js"), new Link("https://kocteau.test/_next/static/a.png"), new Link("https://kocteau.test/_next/static/a.js", "icon"), {}]) await f.dispatch("error", target);
  await f.dispatch("load");
  await f.dispatch("error", script());
  assert.equal(f.requests.length, 0);
  assert.equal(f.reloads(), 0);
});
test("same build, invalid version, unavailable network or denied storage abstain", async () => {
  for (const opts of [{version:"0.3.16+git.aaaaaaaaaaaa"},{version:"<html>sign in</html>"},{unavailable:true},{storageThrows:true}]) {
    const f = fixture(opts);
    await f.dispatch("error", script());
    assert.equal(f.reloads(), 0);
  }
});
test("interaction before or during the identity request prevents reload", async () => {
  for (const event of ["pointerdown", "touchstart", "keydown", "input"]) {
    const before = fixture(); await before.dispatch(event); await before.dispatch("error", script());
    assert.equal(before.requests.length, 0); assert.equal(before.reloads(), 0);
    const during = fixture(); const waiting = during.dispatch("error", script()); await during.dispatch(event); await waiting;
    assert.equal(during.requests.length, 1); assert.equal(during.reloads(), 0); assert.equal(during.stored(), "");
  }
});
test("session guard prevents repeated or alternating deploy reload loops", async () => {
  for (const previous of [`${next}:0`, `cccccccccccc:${Date.now()}`]) {
    const f = fixture({previous}); await f.dispatch("error", script()); assert.equal(f.reloads(), 0);
  }
});
