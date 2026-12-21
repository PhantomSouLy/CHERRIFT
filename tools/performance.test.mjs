import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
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

test("Inactive declared skin sprites release image and source references without dropping aliases",async()=>{
 const from=app.indexOf("class ImageAssets {"),to=app.indexOf("const MAGE_SPRITE_DIRECTIONS",from);
 assert.ok(from>=0&&to>from);
 let loads=0;class Image{naturalWidth=192;naturalHeight=192;set src(value){this.url=value;loads++;queueMicrotask(()=>this.onload?.());}}
 const Assets=vm.runInNewContext(app.slice(from,to)+"\nImageAssets",{Image,hasTieredMeadowArt:()=>false,setTimeout,clearTimeout,console});
 const assets=new Assets();
 for(const [key,owner,src] of [["player_old_idle_down","old","old.png"],["player_old_walk_down","old","shared.png"],["player_new_idle_down","new","shared.png"],["player_cherry_default_idle_down","cherry_default","base.png"]]){
  assets.runImages.set(key,{owner,src});await assets.loadImage(key,src);
 }
 assert.equal(loads,3);
 assets.releaseInactiveSkinSprites("new");
 assert.equal(assets.get("player_old_idle_down"),null);assert.equal(assets.get("player_old_walk_down"),null);
 assert.ok(assets.get("player_new_idle_down"));assert.ok(assets.get("player_cherry_default_idle_down"));
 assert.equal(assets.sources.has("old.png"),false);assert.equal(assets.sources.has("shared.png"),true);
 assert.equal(assets.cacheStats().uniqueImages,2);
 await assets.prepareSkin({id:"old",rarity:"Rare"});assert.equal(loads,4);
 assert.ok(assets.get("player_old_idle_down"));
});
test("Optimized skin art is complete without the original PNG masters",()=>{
 const root=new URL("../",import.meta.url),dir="assets/ui/skins/cherry_ui_skins/";
 const manifest=JSON.parse(readFileSync(new URL(dir+"optimized/manifest.json",root),"utf8"));
 const seen=new Set();
 for(const entry of manifest.assets){
  const bytes=readFileSync(new URL(dir+"optimized/"+entry.file,root));
  assert.equal(bytes.length,entry.bytes);
  assert.equal(bytes.toString("ascii",8,12),"WEBP");
  assert.equal(existsSync(new URL(dir+entry.source,root)),false);
  assert.equal(existsSync(new URL("unused/"+dir+entry.source,root)),false);
  assert.match(entry.sourceSha256,/^[a-f0-9]{64}$/);
  seen.add(entry.source);
 }
 assert.equal(seen.size,40);
});

test("Gear hover positions once per frame using the latest pointer and cancels on hide",()=>{
 const from=app.indexOf("let tooltipFrame ="),to=app.indexOf("function openModal(",from);
 assert.ok(from>=0&&to>from);
 const frames=new Map(),view={tooltipItemId:"gear-1"};
 let frameId=0,readCount=0;
 const tooltip={style:{},classList:{contains:()=>false,add:()=>{}},
  get offsetWidth(){readCount++;return 320;},offsetHeight:340};
 const {queueTooltipPosition,hideTooltip}=vm.runInNewContext(app.slice(from,to)+"\n({queueTooltipPosition,hideTooltip})",{
  view,id:()=>tooltip,innerWidth:1000,innerHeight:900,
  requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId;},
  cancelAnimationFrame:id=>frames.delete(id)
 });
 queueTooltipPosition(40,40);
 queueTooltipPosition(90,80);
 assert.equal(frames.size,1);
 assert.equal(readCount,0);
 const [id,position]=frames.entries().next().value;
 frames.delete(id);position();
 assert.equal(readCount,1);
 assert.equal(tooltip.style.left,"110px");
 assert.equal(tooltip.style.top,"98px");
 queueTooltipPosition(150,160);
 hideTooltip();
 assert.equal(frames.size,0);
 assert.equal(view.tooltipItemId,null);
});
test("Reward catalog refreshes coalesce by account generation, but a completed call can refresh again",async()=>{
 const code=readFileSync(new URL("../src/cherrift_live_services.js",import.meta.url),"utf8");
 const from=code.indexOf("  let catalogFlight = null;"),to=code.indexOf("  async function refreshCatalogNow()",from);
 assert.ok(from>=0&&to>from);
 const ctx={state:{session:{user:{id:"a"}}},window:{CHERRIFT_AUTH:{captureAccount:()=>({userId:"a",generation:1})}},calls:0,finish:null};
 ctx.refreshCatalogNow=()=>{ctx.calls++;return new Promise(resolve=>{ctx.finish=resolve;});};
 const refresh=vm.runInNewContext(code.slice(from,to)+"\nrefreshCatalog",ctx);
 const first=refresh(),second=refresh();assert.equal(first,second);assert.equal(ctx.calls,1);ctx.finish([]);await first;
 const third=refresh();assert.notEqual(third,first);assert.equal(ctx.calls,2);ctx.finish([]);await third;
});

test("Image loading is bounded on Android, aliases share requests and queue time is not a request timeout",async()=>{
 const from=app.indexOf("class ImageAssets {"),to=app.indexOf("const MAGE_SPRITE_DIRECTIONS",from);
 const waiting=[];let loads=0;class Image{naturalWidth=192;naturalHeight=192;set src(value){this.url=value;loads++;waiting.push(this);}}
 const Assets=vm.runInNewContext(app.slice(from,to)+"\nImageAssets",{Image,navigator:{userAgent:"Android"},hasTieredMeadowArt:()=>false,setTimeout,clearTimeout,console});
 const assets=new Assets(),jobs=Array.from({length:10},(_,i)=>assets.loadImage("key"+i,"img"+i));
 jobs.push(assets.loadImage("alias","img0"));
 assert.equal(loads,4);assert.equal(assets.cacheStats().queuedLoads,6);
 while(waiting.length){waiting.shift().onload();await Promise.resolve();await Promise.resolve();}
 assert.equal((await Promise.all(jobs)).every(Boolean),true);
 assert.equal(loads,10);assert.equal(assets.peakLoads,4);assert.equal(assets.activeLoads,0);
 assert.equal(assets.get("key0"),assets.get("alias"));
});
test("A superseded or released image cannot overwrite the current key",async()=>{
 const from=app.indexOf("class ImageAssets {"),to=app.indexOf("const MAGE_SPRITE_DIRECTIONS",from);
 const waiting=[];class Image{set src(value){this.url=value;waiting.push(this);}}
 const Assets=vm.runInNewContext(app.slice(from,to)+"\nImageAssets",{Image,hasTieredMeadowArt:()=>false,setTimeout,clearTimeout,console});
 const a=new Assets(),old=a.loadImage("k","old"),fresh=a.loadImage("k","fresh");
 waiting[1].onload();assert.equal(await fresh,true);
 waiting[0].onload();assert.equal(await old,false);assert.equal(a.get("k").url,"fresh");assert.equal(a.sources.has("old"),false);
 const late=a.loadImage("gone","late");a.releaseImageKeys(["gone"]);waiting[2].onload();
 assert.equal(await late,false);assert.equal(a.get("gone"),null);
 const stale=a.loadImage("again","same");a.releaseImageKeys(["again"]);const current=a.loadImage("again","same");
 waiting[3].onload();assert.equal(await stale,false);assert.equal(a.get("again"),null);
 waiting[4].onload();assert.equal(await current,true);assert.equal(a.get("again"),waiting[4]);
});
test("Released queued loads do not start a network image",async()=>{
 const from=app.indexOf("class ImageAssets {"),to=app.indexOf("const MAGE_SPRITE_DIRECTIONS",from);
 const waiting=[];class Image{set src(value){this.url=value;waiting.push(this);}}
 const Assets=vm.runInNewContext(app.slice(from,to)+"\nImageAssets",{Image,hasTieredMeadowArt:()=>false,setTimeout,clearTimeout,console});
 const a=new Assets();a.maxConcurrentLoads=1;
 const active=a.loadImage("active","active"),queued=a.loadImage("queued","queued");
 assert.equal(waiting.length,1);a.releaseImageKeys(["queued"]);assert.equal(await queued,false);
 waiting[0].onload();assert.equal(await active,true);await Promise.resolve();
 assert.equal(waiting.length,1);assert.equal(a.loadQueue.length,0);
});
test("Canonical enemy assets are prepared by chapter, not eagerly by the full catalogue",async()=>{
 const code=readFileSync(new URL("../src/cherrift_runtime.js",import.meta.url),"utf8");
 const from=code.indexOf("  const enemyAssetKey="),to=code.indexOf("  function drawEnemy(",from);
 assert.ok(from>=0&&to>from);
 const images=new Map(),calls=[],released=[];
 const game={assets:{get:k=>images.get(k),loadImage:async(k,src)=>{calls.push(k);images.set(k,src);return true;},releaseImageKeys:keys=>{for(const k of keys){released.push(k);images.delete(k);}}}};
 const api=vm.runInNewContext(code.slice(from,to)+"\n({prepareStageEnemyArt,releaseInactiveEnemyArt,requestEnemyArt})",{state:{enemyRequests:new WeakMap()},ENEMY_SHEETS:{pink:{src:"p"},blue:{src:"b"},boss:{src:"z"}},Date});
 assert.equal(calls.length,0);await api.prepareStageEnemyArt(game,{enemyPool:["pink","pink"],boss:"boss"});
 assert.deepEqual(calls,["runtime_enemy_pink","runtime_enemy_boss"]);
 await api.prepareStageEnemyArt(game,{enemyPool:["blue"]});api.releaseInactiveEnemyArt(game,{enemyPool:["blue"]});
 assert.equal(images.size,1);assert.equal(images.get("runtime_enemy_blue"),"b");assert.ok(released.includes("runtime_enemy_pink"));
 assert.ok(!code.includes("preload(sheet.src,state.enemyImages,key)"));
});
test("Legacy unused Base skill icon is archived and the active icon still exists",()=>{
 const root=new URL("../",import.meta.url),file=["assets","ui","skill_icons","01_default_cherry_skill_icon.png"].join("/");
 assert.equal(existsSync(new URL(file,root)),false);
 assert.ok(existsSync(new URL("unused/"+file,root)));
 assert.ok(existsSync(new URL("assets/ui/skill_icons/cherry_default_skill_icon.png",root)));
 assert.ok(!app.includes(file));
});

function liveNetworkFixture(){
 const code=readFileSync(new URL("../src/cherrift_live_services.js",import.meta.url),"utf8");
 let account={userId:"a",generation:1},timer=0;
 const timers=new Map(),calls=[],events=[];
 const doc={readyState:"loading",hidden:false,addEventListener(){}};
 const win={navigator:{onLine:true},CHERRIFT_AUTH:{captureAccount:()=>({...account}),isCurrentAccount:c=>c?.userId===account.userId&&c?.generation===account.generation},setTimeout:f=>{timers.set(++timer,f);return timer;},clearTimeout:id=>timers.delete(id),dispatchEvent:e=>events.push(e.type)};
 const ctx={window:win,document:doc,console,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}},Response:class{},structuredClone};
 const marker='  if (document.readyState === "loading") {';
 assert.ok(code.includes(marker));
 vm.runInNewContext(code.replace(marker,"  window.__test={state,updateSession};\n"+marker),ctx);
 win.__test.state.client={functions:{invoke:(_name,{body})=>new Promise(resolve=>calls.push({body,resolve}))}};
 function switchAccount(id,generation){account={userId:id,generation};win.__test.updateSession(id?{user:{id}}:null);}
 switchAccount("a",1);
 const reply=(call,data)=>call.resolve({data,error:null});
 return {api:win.CHERRIFT_LIVE_SERVICES,win,doc,calls,events,timers,switchAccount,reply,state:win.__test.state};
}
test("Mail requests coalesce per account, reuse fresh inbox data, and stop hidden polling",async()=>{
 const f=liveNetworkFixture(),requests=Array.from({length:10},()=>f.api.refreshMail({silent:true}));
 assert.ok(requests.every(x=>x===requests[0]));await Promise.resolve();assert.equal(f.calls.length,1);
 f.reply(f.calls[0],{messages:[{id:"mail-a",read:false,claimed:false}]});await Promise.all(requests);
 assert.equal(f.api.messages.length,1);
 await f.api.refreshMail({maxAge:10000});assert.equal(f.calls.length,1);
 assert.equal(f.api.networkStats().mailCoalesced,9);assert.equal(f.api.networkStats().mailCacheHits,1);
 f.doc.hidden=true;await f.api.refreshMail({automatic:true});
 assert.equal(f.calls.length,1);assert.equal(f.timers.size,0);
});
test("Mail responses and cached data cannot cross account generations",async()=>{
 const f=liveNetworkFixture(),old=f.api.refreshMail();await Promise.resolve();
 f.switchAccount("b",2);assert.equal(f.api.messages.length,0);
 const fresh=f.api.refreshMail();await Promise.resolve();assert.equal(f.calls.length,2);
 f.reply(f.calls[1],{messages:[{id:"mail-b"}]});await fresh;
 f.reply(f.calls[0],{messages:[{id:"private-a"}]});await old;
 assert.equal(f.api.messages.length,1);assert.equal(f.api.messages[0].id,"mail-b");
 assert.equal(f.api.networkStats().mailStaleDiscarded,1);
});
test("A stale mail list cannot undo an acknowledged mark-read or claim",async()=>{
 const f=liveNetworkFixture(),initial=f.api.refreshMail();await Promise.resolve();
 f.reply(f.calls[0],{messages:[{id:"m",read:false,claimed:false}]});await initial;
 const old=f.api.refreshMail();await Promise.resolve();
 const mark=f.api.markRead("m");assert.equal(f.calls[2].body.action,"mark_mail_read");
 f.reply(f.calls[2],{ok:true});await mark;
 f.reply(f.calls[1],{messages:[{id:"m",read:false,claimed:false}]});await old;
 assert.equal(f.api.messages[0].read,true);
 const stale=f.api.refreshMail();await Promise.resolve();
 const claim=f.api.claimMail("m");assert.equal(f.calls[4].body.action,"claim_mail");f.reply(f.calls[4],{ok:true,result:{}});
 for(let i=0;i<12&&f.calls.length<6;i++)await Promise.resolve();
 assert.equal(f.calls[5].body.action,"list_mail");
 f.reply(f.calls[5],{messages:[{id:"m",read:true,claimed:true}]});await claim;
 f.reply(f.calls[3],{messages:[{id:"m",read:false,claimed:false}]});await stale;
 assert.equal(f.api.messages[0].claimed,true);assert.equal(f.api.messages[0].read,true);
});

test("Batch claim keeps each transaction separate but does not reload the inbox after every item",async()=>{
 const f=liveNetworkFixture(),initial=f.api.refreshMail();await Promise.resolve();
 f.reply(f.calls[0],{messages:[{id:"first"},{id:"second"}]});await initial;
 const one=f.api.claimMail("first",{refresh:false});
 f.reply(f.calls[1],{ok:true,result:{}});await one;
 const two=f.api.claimMail("second",{refresh:false});
 f.reply(f.calls[2],{ok:true,result:{}});await two;
 assert.deepEqual(f.calls.map(c=>c.body.action),["list_mail","claim_mail","claim_mail"]);
 const final=f.api.refreshMail();await Promise.resolve();
 f.reply(f.calls[3],{messages:[{id:"first",claimed:true},{id:"second",claimed:true}]});await final;
 assert.equal(f.api.messages.filter(x=>x.claimed).length,2);
});
test("Claim-all stops when account context changes during a server transaction",async()=>{
 const code=readFileSync(new URL("../src/cherrift_account_mail.js",import.meta.url),"utf8");
 const from=code.indexOf("  async function claimAllMail("),to=code.indexOf("  function confirmAction(",from);
 assert.ok(from>=0&&to>from);
 let generation=1,claims=[],refreshes=0,toasts=0;
 const ctx={window:{CHERRIFT_AUTH:{captureAccount:()=>({userId:"a",generation}),isCurrentAccount:c=>c.generation===generation},CHERRIFT_LIVE_SERVICES:{refreshMail:()=>refreshes++}},allMails:()=>[{id:"first",type:"live",attachments:{coin:1}},{id:"second",type:"live",attachments:{coin:1}}],rewardParts:()=>["coin"],captureAcquisition:(_s,fn)=>fn(),claimOne:async m=>{claims.push(m.id);generation++;return true;},toast:()=>toasts++,t:x=>x,showMailList:()=>{},console};
 const claim=vm.runInNewContext(code.slice(from,to)+"\nclaimAllMail",ctx);
 await claim({disabled:false});assert.deepEqual(claims,["first"]);assert.equal(refreshes,0);assert.equal(toasts,0);
});

test("menu art uses the confirmed settings and processes one image at a time", async () => {
  const script=readFileSync(new URL("../src/cherrift_menu_preload.js",import.meta.url),"utf8");
  const events=new Map(),idle=[],images=[];
  const UI={save:{selectedSkin:"guest",settings:{effectQuality:"high"}}};
  const window={
    UI,CHERRIFT_LAYOUT:{isDesktop:()=>true},
    CHERRIFT_DATA:{skins:[{id:"guest",icon:"guest.webp"},{id:"active",icon:"active.webp"}]},
    CHERRIFT_DESKTOP_SKINS:{landscapeUrl:skin=>'elemental/'+skin.id+'.webp'},
    CHERRIFT_WORLD_UI:{previewArtwork:()=>["world.webp","next.webp","world.webp"]},
    addEventListener:(event,callback)=>events.set(event,callback),
    requestIdleCallback:callback=>idle.push(callback)
  };
  const navigator={connection:{saveData:false,effectiveType:"4g"}};
  const document={hidden:false,body:{classList:{contains:()=>false}},addEventListener(){}};
  class Image {
    naturalWidth=10;
    set src(path){this.path=path;images.push(this);}
    decode(){this.decoded=true;}
  }
  vm.runInNewContext(script,{window,document,navigator,Image,UI});
  events.get("cherrift:savechange")();
  assert.equal(idle.length,0);
  UI.save={selectedSkin:"active",settings:{effectQuality:"medium"}};
  events.get("cherrift:authgate")({detail:{mode:"discord"}});
  idle.shift()();
  events.get("cherrift:savechange")();
  assert.equal(idle.length,0);
  assert.equal(images[0].path,"active.webp");
  assert.equal(images[0].fetchPriority,"low");
  for(let i=0;i<10;i++){
    images[i].onload();
    await new Promise(resolve=>setImmediate(resolve));
    idle.shift()();
  }
  assert.equal(images.length,10);
  assert.equal(images[1].path,"elemental/active.webp");
  assert.equal(window.CHERRIFT_MENU_PRELOAD.take("active.webp"),images[0]);
  assert.equal(window.CHERRIFT_MENU_PRELOAD.take("active.webp"),undefined);
  assert.equal(window.CHERRIFT_MENU_PRELOAD.take("elemental/active.webp"),images[1]);
  assert(images.every(image=>image.decoded));
  assert(images.some(image=>image.path.endsWith("gear-selector-pc/medium/room.webp")));
  assert.equal(images.filter(image=>image.path==="world.webp").length,1);
  assert(!images.some(image=>image.path.includes("/high/")||image.path==="guest.webp"));
  UI.save.settings.effectQuality="high";
  navigator.connection.saveData=true;
  events.get("cherrift:savechange")();
  assert.equal(idle.length,0);
  navigator.connection.saveData=false;
  UI.save.settings.preloadArtwork=false;
  events.get("cherrift:savechange")();
  assert.equal(idle.length,0);
});

test("phones skip speculative menu artwork even in their desktop layout", () => {
  const script=readFileSync(new URL("../src/cherrift_menu_preload.js",import.meta.url),"utf8");
  for (const landscape of [false,true]) {
    const window={
      CHERRIFT_LAYOUT:{isPhone:true,isDesktop:()=>landscape},
      addEventListener:()=>assert.fail("Phone installed a preload listener"),
      requestIdleCallback:()=>assert.fail("Phone scheduled artwork")
    };
    vm.runInNewContext(script,{window,Image:class {
      constructor(){assert.fail("Phone requested speculative artwork");}
    }});
  }
});

test('profile preloading waits for intent and skips low quality, data saving and hidden pages',async()=>{
 const listeners=new Map(),idle=[],requested=[];
 const UI={save:{settings:{effectQuality:'medium'}}};
 const window={UI,CHERRIFT_LAYOUT:{isDesktop:()=>true},
   CHERRIFT_DATA:{skins:[{id:'one',icon:'skin.webp'}]},
   CHERRIFT_DESKTOP_PROFILE:{previewArtwork:()=>['scene.webp']},
   addEventListener:(type,fn)=>listeners.set(type,fn),requestIdleCallback:fn=>idle.push(fn)};
 const document={hidden:false,body:{classList:{contains:()=>false}},addEventListener:(type,fn)=>listeners.set(type,fn)};
 const navigator={connection:{saveData:false}};
 class Image {naturalWidth=1;set src(value){requested.push(value);this.onload();}}
 const code=readFileSync(new URL('../src/cherrift_menu_preload.js',import.meta.url),'utf8');
 vm.runInNewContext(code,{UI,window,document,navigator,Image});
 const run=async()=>{while(idle.length){idle.shift()();await new Promise(r=>setImmediate(r));}};
 const hover=()=>listeners.get('pointerover')({target:{closest:()=>({contains:()=>false})}});
 listeners.get('cherrift:authgate')({detail:{mode:'guest'}});await run();
 assert(!requested.includes('scene.webp'));
 UI.save.settings.effectQuality='low';hover();await run();
 UI.save.settings.effectQuality='medium';navigator.connection.saveData=true;hover();await run();
 navigator.connection.saveData=false;document.hidden=true;hover();await run();
 assert(!requested.includes('scene.webp'));
 document.hidden=false;hover();hover();await run();
 assert.equal(requested.filter(url=>url==='scene.webp').length,1);
});
