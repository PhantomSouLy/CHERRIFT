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

test("lifecycle groups preserve return values, receiver, capture and interception order",()=>{
 const start=app.indexOf("/* SWIFT_BLOOM_UI_LIFECYCLE_BEGIN */"),end=app.indexOf("/* SWIFT_BLOOM_UI_LIFECYCLE_END */");
 const window={},frames=new Map();let seq=0;const document={getElementById:()=>null};
 vm.runInNewContext(app.slice(start,end),{window,document,console,requestAnimationFrame:cb=>{frames.set(++seq,cb);return seq;},cancelAnimationFrame:id=>frames.delete(id)});
 const l=window.CHERRIFT_UI_LIFECYCLE,log=[],owner={value:7,open(route){log.push("base:"+route);return this.value;}};
 l.after(owner,"open","a",route=>log.push("a:"+route));
 const captured=owner.open;
 l.after(owner,"open","b",route=>log.push("b:"+route));
 assert.equal(owner.open("gear"),7);assert.deepEqual(log,["base:gear","a:gear","b:gear"]);
 log.length=0;captured("old");assert.deepEqual(log,["base:old","a:old"]);
 const before=owner.open.bind(owner);owner.open=route=>route==="alias"?before("mapped"):before(route);
 l.after(owner,"open","c",route=>log.push("c:"+route));
 log.length=0;owner.open("alias");assert.deepEqual(log,["base:mapped","a:mapped","b:mapped","c:alias"]);
 assert.equal(l.after(owner,"open","c",()=>{}),false);
 l.schedule("same",()=>log.push("old"));l.schedule("same",()=>log.push("new"));l.schedule("cancelled",()=>log.push("bad"));l.cancel("cancelled");
 assert.equal(frames.size,1);log.length=0;for(const cb of frames.values())cb();assert.deepEqual(log,["new"]);
});
test("canonical world route skips retired renderer and stale jobs are guarded",()=>{
 assert.ok(app.includes('panel==="worlds" && !this.__cherriftCarouselWorldRoute'));
 assert.ok(app.includes('lifecycle.cancel("gear-refresh")'));
 assert.ok(app.includes('lifecycle.cancel("arsenal-shell")'));
 assert.ok(app.includes('runtime.economyRoute!==route'));
 assert.ok(!app.includes("function openMobileV051("));
 assert.ok(!app.includes("setTimeout(renderGear, 0)"));
});

test("lifecycle cancellation also wins during the same frame flush",()=>{const window={},frames=new Map();let seq=0;const start=app.indexOf("/* SWIFT_BLOOM_UI_LIFECYCLE_BEGIN */"),end=app.indexOf("/* SWIFT_BLOOM_UI_LIFECYCLE_END */");vm.runInNewContext(app.slice(start,end),{window,document:{getElementById:()=>null},console,requestAnimationFrame:cb=>{frames.set(++seq,cb);return seq;},cancelAnimationFrame:id=>frames.delete(id)});const l=window.CHERRIFT_UI_LIFECYCLE,log=[];l.schedule("first",()=>{log.push("first");l.cancel("second");l.schedule("third",()=>log.push("new"));});l.schedule("second",()=>log.push("bad"));l.schedule("third",()=>log.push("old"));const run=()=>{const [id,cb]=frames.entries().next().value;frames.delete(id);cb();};run();assert.deepEqual(log,["first"]);assert.equal(frames.size,1);run();assert.deepEqual(log,["first","new"]);assert.equal(frames.size,0);});

test("economy selection is direct, validated and occurs before the canonical render",()=>{const from=app.indexOf("function selectHubTab("),to=app.indexOf("function renderHub()",from);assert.ok(from>=0&&to>from);const panel={dataset:{}},view={tab:"gacha",reward:"old"};let renders=0;const api=vm.runInNewContext(app.slice(from,to)+"\nselectHubTab",{view,id:()=>panel,renderHub:()=>renders++});assert.equal(api("bag",false),true);assert.equal(view.tab,"bag");assert.equal(view.reward,null);assert.equal(panel.dataset.themeEconomyRoute,"bag");assert.equal(renders,0);assert.equal(api("shop"),true);assert.equal(renders,1);assert.equal(api("invalid"),false);assert.equal(view.tab,"shop");assert.match(app,/setEconomyRoute\(economyRoute\);\s*result=previousOpen\("chests"/);assert.ok(!app.includes('q(`[data-v080-tab="${tab}"]`)?.click()'));});

test("identical markup keeps native node identity; replacement and force invalidate",()=>{const window={};const start=app.indexOf("/* SWIFT_BLOOM_UI_LIFECYCLE_BEGIN */"),end=app.indexOf("/* SWIFT_BLOOM_UI_LIFECYCLE_END */");vm.runInNewContext(app.slice(start,end),{window,document:{getElementById:()=>null},console});const l=window.CHERRIFT_UI_LIFECYCLE;let marker=null,writes=0;const host={querySelector:()=>marker,set innerHTML(value){writes++;marker={value};}};assert.equal(l.replaceMarkup(host,"one",".native"),true);const original=marker;assert.equal(l.replaceMarkup(host,"one",".native"),false);assert.equal(marker,original);assert.equal(writes,1);marker={external:true};assert.equal(l.replaceMarkup(host,"one",".native"),true);assert.equal(l.replaceMarkup(host,"one",".native",true),true);assert.equal(l.replaceMarkup(host,"two",".native"),true);assert.equal(writes,4);});
