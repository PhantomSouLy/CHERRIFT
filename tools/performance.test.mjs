import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const code=readFileSync(new URL("../src/cherrift_performance.js",import.meta.url),"utf8");
const app=readFileSync(new URL("../src/cherrift_app.js",import.meta.url),"utf8");
function harness(search){
  const window={addEventListener(){}},document={readyState:"loading",addEventListener(){},getElementById(){return null;}};
  const ctx=vm.createContext({window,document,location:{search},URLSearchParams,performance:{now:()=>10,getEntriesByType:()=>[]},innerWidth:800,innerHeight:400,devicePixelRatio:1});
  vm.runInContext(code,ctx);return window;
}
test("profiler is opt-in and does not install in normal mode",()=>assert.equal(harness("").CHERRIFT_PERF,undefined));
test("observer attribution and bounded timing records",()=>{const p=harness("?perf=1").CHERRIFT_PERF;p.observer("sample",2,4);p.skippedTab();for(let i=0;i<300;i++)assert.equal(p.measure("test",()=>42),42);const s=p.snapshot();assert.equal(s.observerTotals.callbacks,1);assert.equal(s.observerTotals.records,2);assert.equal(s.observerTotals.skippedTabs,1);assert.equal(s.records.length,250);assert.equal(s.observers[0].name,"sample");});
test("observer disconnect cancels deferred delivery",()=>{const frames=new Map();let seq=0,called=0;class Native{constructor(cb){this.cb=cb;}observe(){}disconnect(){}}
const doc={body:{classList:{contains:()=>false}},documentElement:{classList:{contains:()=>false}},getElementById:()=>null};const window={MutationObserver:Native};
const from=app.indexOf("  if (!window.__CHERRIFT_MENU_OBSERVER_GUARD__");const to=app.indexOf("  const styleMarkers",from);assert.ok(from>=0&&to>from);
vm.runInNewContext(app.slice(from,to),{window,document:doc,requestAnimationFrame:cb=>{frames.set(++seq,cb);return seq;},cancelAnimationFrame:id=>frames.delete(id)});
const observer=new window.MutationObserver(()=>called++);observer.observe(doc.body,{childList:true});observer.cb([{type:"childList",addedNodes:[],removedNodes:[]}],observer);assert.equal(frames.size,1);observer.disconnect();assert.equal(frames.size,0);observer.observe(doc.body,{childList:true});observer.cb([{type:"childList",addedNodes:[],removedNodes:[]}],observer);for(const cb of frames.values())cb();assert.equal(called,1);});
test("bag rendering avoids hidden route and build is unified",()=>{assert.match(app,/if \(!visible\(id\('chests'\)\)\) return;\s*const signature = bagSignature/);const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");const m=JSON.parse(readFileSync(new URL("../src/cherrift_manifest.json",import.meta.url),"utf8"));assert.ok(html.indexOf("cherrift_performance.js")<html.indexOf("cherrift_app.js"));assert.deepEqual([...new Set([...html.matchAll(/(?:src|href)=["'](?:src|assets)\/[^"']+\?v=([^"']+)/gi)].map(x=>x[1]))],[m.buildId]);});

test("profiler spans are wired into navigation, settings and synchronous saves",()=>{const runtime=readFileSync(new URL("../src/cherrift_runtime.js",import.meta.url),"utf8");const auth=readFileSync(new URL("../src/cherrift_auth.js",import.meta.url),"utf8");assert.ok(runtime.includes('perf.measure("navigation_"'));assert.ok(runtime.includes('perf.measure("refreshMenu"'));assert.ok(app.includes('perf.measure("settings_tab_"'));assert.ok(auth.includes('perf.measure("save_sync"'));});
