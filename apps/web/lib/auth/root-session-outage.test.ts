import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { after, before, beforeEach, test } from "node:test";
import { NextRequest } from "next/server";
import { fixtureModuleSource } from "../testing/module-source.ts";

type ClaimsResult = { data: { claims?: { sub?: string } } | null; error: { name?: string; code?: string; status?: number } | null };
let result: ClaimsResult;
let throwRead = false;
let writeCookie: "none" | "delete" | "rotate" = "none";
let calls = 0;
type CookieWriter = (cookies: Array<{ name: string; value: string; options: { path: string } }>, headers: Record<string, string>) => void;
let deferClaims: (() => Promise<ClaimsResult>) | null = null;
let clientFetch: typeof fetch;
let clientWrite: CookieWriter;
const symbol = "kocteau.root-session-outage.test";
const stub = {
  ssr: {
    createServerClient: (_url: string, _key: string, options: { global: { fetch: typeof fetch }; cookies: { setAll: CookieWriter } }) => {
      clientFetch = options.global.fetch;
      clientWrite = options.cookies.setAll;
      return { auth: { getClaims: async () => {
        calls++;
        if (writeCookie !== "none") options.cookies.setAll([
          { name:"sb-fixture-auth-token", value:writeCookie === "rotate" ? "rotated" : "", options:{path:"/"} },
          { name:"sb-fixture-auth-token.1", value:"", options:{path:"/"} },
        ], {"Cache-Control":"private, no-store", "Expires":"0"});
        if (throwRead) throw new Error("network unavailable");
        return deferClaims ? deferClaims() : result;
      } } };
    },
  },
  env: {getSupabaseUrl: () => "http://127.0.0.1:54321", getSupabasePublishableKey: () => "fixture"},
};
const modules = new Map([["@supabase/ssr","ssr"],["@/lib/supabase/env","env"]]);
let proxy: typeof import("../../proxy").proxy;
before(async()=>{
  Object.defineProperty(globalThis,Symbol.for(symbol),{value:stub,configurable:true});
  const hook=registerHooks({
    resolve(specifier,context,nextResolve){const name=modules.get(specifier);return name?{url:"root-outage:"+name,shortCircuit:true}:nextResolve(specifier,context);},
    load(url,context,nextLoad){return url.startsWith("root-outage:")?{format:"module",source:fixtureModuleSource(symbol,stub,url.slice("root-outage:".length)),shortCircuit:true}:nextLoad(url,context);}
  });
  try { ({proxy}=await import("../../proxy")); } finally {hook.deregister();}
});
after(()=>Reflect.deleteProperty(globalThis,Symbol.for(symbol)));
beforeEach(()=>{deferClaims=null;calls=0;throwRead=false;writeCookie="none";result={data:null,error:null};});
const request=(path:string, session=true)=>new NextRequest("https://kocteau.com"+path,{headers:session?{cookie:"sb-fixture-auth-token=fixture"}:{}});
test("static manifest GET and HEAD never verify a viewer or mutate cookies", async () => {
  result = { data: null, error: { status: 503, code: "unexpected_failure" } };
  writeCookie = "delete";
  for (const method of ["GET", "HEAD"]) {
    for (const session of [true, false]) {
      const incoming = new NextRequest("https://kocteau.com/manifest.webmanifest", {
        method, headers: session ? { cookie: "sb-fixture-auth-token=fixture" } : {},
      });
      const response = await proxy(incoming);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("Set-Cookie"), null);
      assert.equal(response.headers.get("x-middleware-rewrite"), null);
      assert.equal(incoming.cookies.get("sb-fixture-auth-token")?.value, session ? "fixture" : undefined);
    }
  }
  assert.equal(calls, 0);
  // The exception is only for this exact pathname and read methods.
  await proxy(new NextRequest("https://kocteau.com/manifest.webmanifest", {
    method: "POST", headers: { cookie: "sb-fixture-auth-token=fixture" },
  }));
  await proxy(request("/manifest.webmanifest/child"));
  assert.equal(calls, 2);
});
test("root with a session cookie and Auth 503 must not rewrite to guest Home",async()=>{
  result={data:null,error:{status:503,code:"unexpected_failure"}};
  writeCookie="delete";
  const response=await proxy(request("/"));
  assert.equal(response.status,503);
  assert.equal(response.headers.get("x-middleware-rewrite"),null);
  assert.equal(response.headers.get("Cache-Control"),"private, no-store");
  assert.equal(response.headers.get("Set-Cookie"),null);
  assert.equal(response.headers.get("Retry-After"),"5");
  assert.match(response.headers.get("X-Robots-Tag")??"",/noindex/);
  assert.equal(calls,1);
});
test("thrown Auth transport error must not turn into guest or a 500",async()=>{
  throwRead=true;
  const response=await proxy(request("/"));
  assert.equal(response.status,503);
  assert.equal(response.headers.get("x-middleware-rewrite"),null);
  assert.equal(calls,1);
});
test("confirmed invalid session and cookie-free guest preserve public Home routing",async()=>{
  result={data:null,error:{status:401,code:"session_not_found"}};
  const expired=await proxy(request("/"));
  assert.match(expired.headers.get("x-middleware-rewrite")??"",/\/home$/);
  assert.equal(expired.headers.get("Cache-Control"),"private, no-store");
  const guest=await proxy(request("/",false));
  assert.match(guest.headers.get("x-middleware-rewrite")??"",/\/home$/);
  assert.equal(calls,1);
});
test("verified session continues to the private Feed",async()=>{
  result={data:{claims:{sub:"fixture"}},error:null};
  const response=await proxy(request("/"));
  assert.equal(response.headers.get("x-middleware-rewrite"),null);
  assert.equal(response.headers.get("Cache-Control"),"private, no-store");
  assert.equal(calls,1);
});

test("a completed SDK refresh remains intact when later verification fails", async()=>{
  result={data:null,error:{status:503,code:"unexpected_failure"}};
  writeCookie="rotate";
  const response=await proxy(request("/"));
  assert.equal(response.status,503);
  assert.equal(response.cookies.get("sb-fixture-auth-token")?.value,"rotated");
  assert.equal(response.cookies.get("sb-fixture-auth-token.1")?.value,"");
  assert.equal(response.headers.get("Cache-Control"),"private, no-store");
  assert.equal(response.headers.get("x-middleware-rewrite"),null);
});

test("ambiguous Auth failures fail closed rather than acting as logout", async()=>{
  for (const failure of [
    {status:429,code:"over_request_rate_limit"},
    {status:503,code:"session_not_found"},
    {status:401,code:"unknown"},
    {status:0,name:"AuthRetryableFetchError"},
  ]) {
    result={data:null,error:failure};
    assert.equal((await proxy(request("/"))).status,503);
  }
  result={data:null,error:{name:"AuthSessionMissingError",status:400}};
  assert.match((await proxy(request("/"))).headers.get("x-middleware-rewrite")??"",/\/home$/);
});

test("root deadline aborts an outstanding Auth read, blocks later origin attempts and preserves cookies", async(t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let physical = 0;
  let signal: AbortSignal | null | undefined;
  t.mock.method(globalThis, "fetch", (_input: RequestInfo | URL, init?: RequestInit) => {
    physical++;
    signal = init?.signal;
    return new Promise<Response>(() => {});
  });
  const pending = Promise.withResolvers<ClaimsResult>();
  deferClaims = () => pending.promise;
  const incoming = request("/");
  const waiting = proxy(incoming);
  const transport = clientFetch("http://127.0.0.1:54321/auth/v1/token");
  void transport;
  t.mock.timers.tick(5000);
  const response = await waiting;
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.equal(response.headers.get("Set-Cookie"), null);
  assert.equal(response.headers.get("x-middleware-rewrite"), null);
  assert.equal((signal as AbortSignal | undefined | null)?.aborted, true);
  await assert.rejects(async () => clientFetch("http://127.0.0.1:54321/auth/v1/token"), { name: "TimeoutError" });
  assert.equal(physical, 1);
  clientWrite([{ name: "sb-fixture-auth-token", value: "late-rotation", options: { path: "/" } }], {});
  pending.resolve({ data: { claims: { sub: "fixture" } }, error: null });
  await Promise.resolve();
  assert.equal(incoming.cookies.get("sb-fixture-auth-token")?.value, "fixture");
  assert.equal(response.headers.get("Set-Cookie"), null);
});

test("root timeout preserves a completed rotation while later verification is still pending", async(t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const pending = Promise.withResolvers<ClaimsResult>();
  deferClaims = () => pending.promise;
  writeCookie = "rotate";
  const waiting = proxy(request("/"));
  t.mock.timers.tick(5000);
  const response = await waiting;
  assert.equal(response.status, 503);
  assert.equal(response.cookies.get("sb-fixture-auth-token")?.value, "rotated");
  assert.equal(response.cookies.get("sb-fixture-auth-token.1")?.value, "");
  assert.equal(response.headers.get("x-middleware-rewrite"), null);
  pending.resolve({ data: { claims: { sub: "fixture" } }, error: null });
});
