import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve("tsx/package.json"))("esbuild");
const { chromium, webkit } = require(process.env.KOCTEAU_PLAYWRIGHT_MODULE || "playwright");
const engine = process.env.ANALYTICS_RETIREMENT_BROWSER === "webkit" ? webkit : chromium;
const web = path.resolve(import.meta.dirname, "../..");
const componentPath = "components/feed/feed-review-list.tsx";
const baseline = process.env.ANALYTICS_RETIREMENT_BASELINE;
if (baseline && !/^[a-f0-9]{40}$/.test(baseline)) throw new Error("Use a pinned baseline commit");

const candidate = readFileSync(path.join(web, componentPath), "utf8");
const stubs = {
  "@/components/reviews/review-layout": 'export const reviewStack="fixture-stack";',
  "@/components/feed/feed-loading-skeletons": 'export const FeedReviewStackSkeleton=()=>null;',
  "@/components/ui/button": 'export const Button=()=>null;',
  "@/components/reviews/review-route-cards": 'import React from "react"; export const FeedReviewCard=({review})=><article style={{height:280}}>{review.title}</article>;',
  "@/components/ui/spinner": 'export const Spinner=()=>null;',
  // The baseline flag was disabled: dispatches were no-ops, geometry was not.
  "@/lib/analytics/client": 'export function trackAnalyticsEvent(){window.__attemptedEvents++;}',
  "@/queries/feed": 'export const feedInfiniteQueryOptions=()=>({});',
  "@tanstack/react-query": `const data={pages:[{feed:Array.from({length:20},(_,i)=>({id:"fixture-"+i,title:"Fixture "+i,author:{id:"fixture-author"},entities:{id:"fixture-track-"+i}})),nextCursor:"next"}]};
    export function useInfiniteQuery(){return {data,hasNextPage:true,isFetchingNextPage:false,isPending:false,isFetching:false,fetchNextPage:()=>{window.__pageFetches++;return Promise.resolve()},refetch:()=>Promise.resolve({isSuccess:true})}}`,
};
async function compile(source) {
  return (await build({
    stdin:{ resolveDir:web, loader:"tsx", contents:`
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import Feed from 'fixture:feed';
      createRoot(document.getElementById('app')).render(<Feed view="for-you" isAuthenticated viewer={{ id: "fixture-author" }} />);
    `},
    tsconfig:path.join(web,"tsconfig.json"), bundle:true, write:false, platform:"browser", format:"iife",
    define:{"process.env.NODE_ENV":'"production"'},
    plugins:[{name:"isolated-feed",setup(b){
      b.onResolve({filter:/^fixture:feed$/},()=>({path:"feed",namespace:"fixture"}));
      b.onResolve({filter:/^@\/|^@tanstack\/react-query$/},args=>Object.hasOwn(stubs,args.path)?{path:args.path,namespace:"fixture"}:undefined);
      b.onLoad({filter:/.*/,namespace:"fixture"},args=>({contents:args.path==="feed"?source:stubs[args.path],loader:"tsx",resolveDir:web}));
    }}],
  })).outputFiles[0].text;
}
const bundles = { candidate:await compile(candidate) };
if (baseline) bundles.baseline=await compile(execFileSync("git",["show",baseline+":apps/web/"+componentPath],{cwd:path.resolve(web,"../.."),encoding:"utf8"}));
const server=createServer((req,res)=>{
  const url=new URL(req.url,"http://fixture.invalid");
  if(url.pathname.endsWith(".js")){
    res.setHeader("Content-Type","text/javascript");
    const js=bundles[url.pathname.slice(1,-3)];return res.end(js??"");
  }
  res.setHeader("Content-Type","text/html");
  res.end(`<!doctype html><style>body{margin:0}#scroll{height:540px;overflow:auto}</style>
    <div id="scroll" data-kocteau-scroll-main><div id="app"></div></div><script>
    window.__geometry=0;window.__attemptedEvents=0;window.__pageFetches=0;
    const rect=Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect=function(){if(this.classList.contains("kocteau-review-card-list-item")) window.__geometry++;return rect.call(this)};
    </script><script src="${url.pathname}.js"></script>`);
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const url=`http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser=await engine.launch({headless:true,...(engine===chromium?{args:["--no-sandbox"]}:{})});
  const reports={};
  for(const variant of Object.keys(bundles)){
    const ctx=await browser.newContext({viewport:{width:390,height:844}});
    const outside=[];
    await ctx.route("**/*",route=>{if(route.request().url().startsWith(url))return route.continue();outside.push(route.request().url());return route.abort()});
    const page=await ctx.newPage();
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(url+"/"+variant);
    await page.getByText("Fixture 0",{exact:true}).waitFor();
    assert.equal(await page.locator("article").count(),20);
    await page.evaluate(async()=>{
      const root=document.getElementById("scroll");
      for(let i=0;i<10;i++){
        root.scrollTop=i*200;
        root.dispatchEvent(new Event("scroll"));
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      }
      await new Promise(r=>setTimeout(r,1500));
    });
    const counts=await page.evaluate(()=>({geometry:window.__geometry,attemptedEvents:window.__attemptedEvents}));
    await page.evaluate(()=>{const root=document.getElementById("scroll");root.scrollTop=999999;});
    await page.waitForFunction(()=>window.__pageFetches>0);
    assert.deepEqual(outside,[]);
    assert.deepEqual(errors,[]);
    reports[variant]=counts;
    await ctx.close();
  }
  assert.deepEqual(reports.candidate,{geometry:0,attemptedEvents:0});
  if(reports.baseline){assert(reports.baseline.geometry>0);assert(reports.baseline.attemptedEvents>0);}
  console.log(JSON.stringify({reports,fixtureCards:20,scrollSteps:10,pagination:"passed",network:"loopback only",note:"Geometry calls are client work, not production CPU or server latency."},null,2));
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
