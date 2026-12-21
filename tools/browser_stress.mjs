// Real Chromium rendering, isolated local fixture. No live Supabase writes.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,stat,mkdir,writeFile} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {applyGameAction,prepareSave,CHERRIFT_GEAR_REWORK as gear} from "../supabase/functions/_shared/gameplay.mjs";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const name=process.argv.find(x=>x.startsWith("--case="))?.slice(7)||"pc";
const profiles={pc:{width:1440,height:900,dpr:1,mobile:false,cpu:1},portrait:{width:390,height:844,dpr:2,mobile:true,cpu:4},landscape:{width:844,height:390,dpr:2,mobile:true,cpu:4}};
assert(profiles[name],"Unknown stress profile");const profile=profiles[name];
const {chromium}=await import(process.env.CHERRIFT_PLAYWRIGHT_MODULE?pathToFileURL(process.env.CHERRIFT_PLAYWRIGHT_MODULE).href:"playwright");
const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".svg":"image/svg+xml",".woff2":"font/woff2",".ogg":"audio/ogg",".mp3":"audio/mpeg",".wav":"audio/wav"};
const missing=new Set();
const phase01=process.argv.includes("--phase01");
const localOnly="default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' data: blob:; form-action 'none'; object-src 'none'";
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  const target=path.resolve(root,"."+ (pathname==="/"?"/index.html":pathname));
  if(!target.startsWith(root+path.sep))throw Error("path");
  const info=await stat(target);if(!info.isFile())throw Error("file");
  if(phase01)res.setHeader("Content-Security-Policy",localOnly);
  res.writeHead(200,{"content-type":mime[path.extname(target)]||"application/octet-stream","cache-control":"public, max-age=300"});res.end(await readFile(target));
 }catch{missing.add(new URL(req.url,"http://localhost").pathname);res.writeHead(404);res.end("Not found");}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const report={schema:1,profile:name,settings:profile,environment:profile.mobile?"Headless Chromium, mobile viewport/touch/CPU throttle, not physical Android":"Headless Chromium, desktop",nav:[],runs:[],network:{},errors:[],missing:[],warnings:[]};
let browser,context,save,revision=0;
const counts={};
const log=message=>console.log("[stress "+name+"] "+message);
const percent=(xs,p)=>xs.length?xs.slice().sort((a,b)=>a-b)[Math.min(xs.length-1,Math.ceil(xs.length*p)-1)]:null;
const summary=xs=>({count:xs.length,median:percent(xs,.5),p95:percent(xs,.95),p99:percent(xs,.99),max:xs.length?Math.max(...xs):null});
const out=path.resolve(process.env.CHERRIFT_STRESS_DIR||path.join(root,"stress-results"),name+".json");
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHERRIFT_BROWSER||undefined,args:["--disable-dev-shm-usage",...(phase01?["--proxy-server=http://127.0.0.1:1"]:[])]});
 report.browser=browser.version();
 context=await browser.newContext({viewport:{width:profile.width,height:profile.height},deviceScaleFactor:profile.dpr,isMobile:profile.mobile,hasTouch:profile.mobile,screen:{width:profile.width,height:profile.height},...(profile.mobile?{userAgent:"Mozilla/5.0 (Linux; Android 13; SM-A225F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36"}:{}),serviceWorkers:"block"});
 const page=await context.newPage();page.setDefaultTimeout(45000);
 const localRequests = new Map();
 if(phase01) page.on("request",r=>{
  if(r.url().startsWith(origin+"/"))localRequests.set(r.url(),(localRequests.get(r.url())||0)+1);
 });
 page.on("pageerror",error=>report.errors.push(String(error.message).slice(0,300)));
 // Never permit a nonlocal network request (even if a future script adds one).
 // Playwright routing turns off the HTTP cache. The cache benchmark uses
 // a same-origin CSP plus an unreachable local proxy for non-loopback hosts.
 if(phase01)await page.addInitScript(()=>{
  performance.setResourceTimingBufferSize(4000);
  const nativeFetch=window.fetch;
  window.fetch=(input,init)=>{
   const url=new URL(input.url||input,location.href);
   if(url.pathname.endsWith("/functions/v1/event-feed"))return Promise.resolve(Response.json({server_time:new Date().toISOString(),next_transition:null,events:[]}));
   if(url.origin!==location.origin)return Promise.reject(new Error("Fixture blocks external fetch"));
   return nativeFetch(input,init);
  };
 });
 else await context.route("**/*",route=>{
  const u=new URL(route.request().url());
  if(u.origin===origin)return route.continue();
  if(u.pathname.endsWith("/functions/v1/event-feed"))return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({server_time:new Date().toISOString(),next_transition:null,events:[]})});
  return route.abort();
 });
 await page.exposeFunction("__stressApi",async(body,defaults)=>{
  const action=String(body.action||"");counts[action]=(counts[action]||0)+1;
  if(action==="bootstrap_save"){
   if(!save){
    save=prepareSave({...defaults,coins:500,energy:100,selectedStageId:"world_1_1",selectedSkin:"cherry_default",unlockedSkins:["cherry_default"],unlockedStages:["world_1_1","world_6_5"],profile:{...defaults.profile,activeTitle:"head_gm"},ownedTitles:["head_gm"],security:{accountOwnerId:"stress-player"}});
   }
   if(phase01 && revision===0){
    save.inventory=Array.from({length:70},(_,i)=>gear.assign({id:"bench-"+i,slot:gear.slots[i%7],rarity:"Common",itemLevel:1,stats:{damage:i+1}},1));
    save.equipped={};
   }
   return {gameplay_policy:"online-v1",save_data:save,updated_at:"r"+(++revision)};
  }
  if(action==="save_progress"){
   // Only presentation settings are accepted by this test fixture.
   for(const key of ["settings","selectedStageId","selectedSkin"])if(body.save_data?.[key]!==undefined)save[key]=structuredClone(body.save_data[key]);
   return {ok:true,save_data:save,updated_at:"r"+(++revision)};
  }
  if(action==="game_action"){
   const result=applyGameAction(save,body.operation,body.params);
   save=result.save;return {ok:true,save_data:save,rewards:result.rewards,updated_at:"r"+(++revision)};
  }
  if(action==="list_mail")return {messages:[]};
  if(action==="reward_catalog")return {resources:[]};
  return {ok:true};
 });
 await page.addInitScript(({mobile})=>{
  const session={access_token:"fixture-only",refresh_token:"fixture-only",expires_in:3600,token_type:"bearer",user:{id:"stress-player",email:"stress@example.invalid",user_metadata:{full_name:"Stress Fixture"},identities:[{provider:"discord",identity_data:{provider_id:"987654321",full_name:"Stress Fixture"}}]}};
  if(mobile){Object.defineProperty(navigator,"deviceMemory",{configurable:true,value:4});Object.defineProperty(navigator,"hardwareConcurrency",{configurable:true,value:4});}
  const result=(data=null)=>({data,error:null});
  const query=()=>{const q={};for(const k of ["select","insert","upsert","update","delete","eq","neq","in","is","order","limit","range"])q[k]=()=>q;q.maybeSingle=q.single=async()=>result();q.then=(a,b)=>Promise.resolve(result([])).then(a,b);return q;};
  const client={auth:{getSession:async()=>result({session}),getUser:async()=>result({user:session.user}),onAuthStateChange(fn){queueMicrotask(()=>fn("INITIAL_SESSION",session));return {data:{subscription:{unsubscribe(){}}}};},signOut:async()=>result()},functions:{async invoke(_name,{body}={}){try{return result(await window.__stressApi(body||{},window.CherriftStorage?.defaults?.()||{}));}catch(error){return {data:null,error:{message:String(error.message||error)}};}}},from:query,rpc:async()=>result(),channel(){const c={on:()=>c,subscribe:fn=>{if(typeof fn==="function")queueMicrotask(()=>fn("SUBSCRIBED"));return c;},unsubscribe:async()=>"ok"};return c;},removeChannel:async()=>"ok",storage:{from:()=>({getPublicUrl:()=>result({publicUrl:""}),upload:async()=>result(),download:async()=>result()})}};
  const factory=()=>client;window.__CHERRIFT_SUPABASE_FACTORY__=factory;
  let namespace={createClient:factory};Object.defineProperty(window,"supabase",{configurable:true,get:()=>namespace,set:value=>{namespace={...value,createClient:factory};}});
 },{mobile:profile.mobile});
 const cdp=await context.newCDPSession(page);
 if(phase01){
  await cdp.send("Performance.enable");
 }
 const orient=async(w,h)=>{await cdp.send("Emulation.setDeviceMetricsOverride",{width:w,height:h,screenWidth:w,screenHeight:h,deviceScaleFactor:profile.dpr,mobile:true,screenOrientation:{type:w>h?"landscapePrimary":"portraitPrimary",angle:w>h?90:0}});};
 if(profile.mobile){await orient(profile.width,profile.height);await cdp.send("Emulation.setCPUThrottlingRate",{rate:profile.cpu});}
 log("cold boot");const start=Date.now();await page.goto(origin+"/?perf=1",{waitUntil:"domcontentloaded",timeout:60000});
 await page.waitForFunction(()=>window.CHERRIFT_BOOT?.getState?.().phase==="start"&&window.CHERRIFT_BOOT.getState().stable&&window.CHERRIFT_AUTH?.getState?.().mode==="discord"&&window.CHERRIFT_AUTH.getState().cloudReady,{},{timeout:90000});
 report.bootReadyMs=Date.now()-start;
 await page.locator("#bootStartV096").click();
 await page.waitForFunction(()=>!document.getElementById("bootV060"),{},{timeout:45000});
 assert.equal(counts.bootstrap_save,1,"one account bootstrap");
 await page.evaluate(()=>window.UI.game.assetReady);
 const snapshot=()=>page.evaluate(()=>window.CHERRIFT_PERF.snapshot());
 report.initial=await snapshot();
 if(phase01){
  const {measureLocalMenus}=await import("./helpers/phase01.mjs");
  if(process.argv.includes("--cpu")){
   await cdp.send("Profiler.enable");
   await cdp.send("Profiler.start");
  }
  report.phase01=await measureLocalMenus(page,cdp,summary);
  if(process.argv.includes("--cpu")){
   const {profile:cpu}=await cdp.send("Profiler.stop");
   await mkdir(path.dirname(out),{recursive:true});
   await writeFile(path.join(path.dirname(out),name+".cpuprofile"),JSON.stringify(cpu));
  }
  log(JSON.stringify(report.phase01.summary));
  if(!profile.mobile){
   report.tour=await page.evaluate(async()=>{
    const rows=[];
    for(let i=0;i<2;i++)for(const [route,marker] of Object.entries({
     profileV082:"crystal-profile",mailV063:"crystal-mail",collectionV082:"rift-gallery",
     shopV082:"blossom-shop",dailyQuests:"blossom-missions",weeklyV082:"blossom-missions",
     loginRewards:"crystal-login",socialV082:"crystal-social",achievements:"",menu:"crystal-lobby"
    })){
     const t=performance.now();UI.open(route);
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     rows.push({route,cycle:i,ms:performance.now()-t,visible:marker?document.body.classList.contains(marker):!!document.querySelector("#achievements:not(.hidden) .tg-chrome")});
    }
    return rows;
   });
   for(const row of report.tour)if(!row.visible)report.warnings.push("Check tour route: "+row.route);
  }
 }
 report.layout=await page.evaluate(()=>({phone:CHERRIFT_LAYOUT.isPhone,android:CHERRIFT_LAYOUT.isAndroid,desktop:CHERRIFT_LAYOUT.phoneDesktop,viewport:{width:innerWidth,height:innerHeight}}));
 assert.equal(report.layout.phone,profile.mobile,"physical device classification");
 if(profile.mobile){assert(report.layout.android,"Android-specific runtime active");assert.equal(report.layout.desktop,profile.width>profile.height,"initial orientation");}
 log("World Select ↔ Rift Gallery");
 await page.evaluate(()=>UI.open("worlds"));
 const worldSelect=page.locator(".rw-screen");
 const chapterSelect=page.locator(".rg-screen");
 const selectedWorld=await worldSelect.locator('[data-wg-pick][aria-pressed="true"]').getAttribute("data-wg-pick");
 await worldSelect.locator("[data-wg-action]").click();
 await page.waitForFunction(()=>{
  const activeRift=document.querySelector(".rg-screen .rg-active");
  const opening=activeRift?.querySelector(".rg-hero-opening");
  const effects=activeRift?.querySelector(".rg-hero-effects");
  return opening && getComputedStyle(opening).maskImage.includes("hero-opening.webp") && effects?.width>300;
 });
 await chapterSelect.locator(".rg-play").click({trial:true});
 await chapterSelect.locator(".rg-back").click();
 assert.equal(await worldSelect.locator('[data-wg-pick][aria-pressed="true"]').getAttribute("data-wg-pick"),selectedWorld);
 await page.evaluate(()=>UI.open("menu"));
 const routes=[["settings","settings"],["gear","gear"],["skins","skins"],["gachaV082","gachaChestOnlyV12"],["playerUpgrade","playerUpgrade"],["worlds","worldSelectorV0942"],["menu","menu"]];
 log("repeated navigation");
 for(let cycle=0;cycle<4;cycle++){
  for(const [route,id] of routes){
   const value=await page.evaluate(async({route,id})=>{
    const before=CHERRIFT_PERF.snapshot().observerTotals,start=performance.now();window.UI.open(route);
    const sync=performance.now()-start;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const el=document.getElementById(id);
    const after=CHERRIFT_PERF.snapshot().observerTotals;
    return {syncMs:sync,twoFrameMs:performance.now()-start,observerCallbacks:after.callbacks-before.callbacks,observerMs:after.observerMs-before.observerMs,visible:!!el&&!el.hidden&&!el.classList.contains("hidden")&&getComputedStyle(el).display!=="none"};
   },{route,id});
   assert(value.visible,"route not shown: "+route);report.nav.push({route,cycle,...value});
  }
 }
 report.navigation={warm:summary(report.nav.filter(x=>x.cycle>0).map(x=>x.twoFrameMs)),sync:summary(report.nav.map(x=>x.syncMs)),byRoute:routes.map(([route])=>({route,...summary(report.nav.filter(x=>x.route===route&&x.cycle>0).map(x=>x.twoFrameMs)),observerMs:report.nav.filter(x=>x.route===route).reduce((s,x)=>s+x.observerMs,0)}))};
 log("Settings tabs");
 report.settingsTabs=await page.evaluate(async()=>{
  UI.open("settings");
  // Allow the native desktop presentation to restore its default tab before
  // simulating a user selecting a different, now-interactive tab.
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const times=[];
  for(let i=0;i<3;i++)for(const tab of ["general","audio","display","controls","account"]){
   const button=document.querySelector('#settings [data-v060-settings="'+tab+'"]');if(!button)throw Error("missing Settings tab "+tab);
   const start=performance.now();button.click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   if(document.querySelector("#settings [data-v060-settings-page].active")?.dataset.v060SettingsPage!==tab)throw Error("wrong Settings tab "+tab);
   times.push(performance.now()-start);
  }UI.open("menu");return times;
 });
 report.settingsSummary=summary(report.settingsTabs);
 if(profile.mobile){
  log("rotation round-trip");
  const baseline=await page.evaluate(()=>({generation:CHERRIFT_AUTH.captureAccount().generation,boot:performance.timeOrigin}));
  report.rotation=[];
  for(const [w,h] of [[profile.height,profile.width],[profile.width,profile.height]]){
   const start=Date.now();await orient(w,h);
   await page.waitForFunction(desktop=>CHERRIFT_LAYOUT.phoneDesktop===desktop,w>h,{timeout:15000});
   const next=await page.evaluate(()=>({generation:CHERRIFT_AUTH.captureAccount().generation,boot:performance.timeOrigin,desktop:CHERRIFT_LAYOUT.phoneDesktop}));
   assert.equal(next.generation,baseline.generation);assert.equal(next.boot,baseline.boot,"rotation must not reload the page");report.rotation.push({width:w,height:h,ms:Date.now()-start,desktop:next.desktop});
  }
 }
 // Use normal authorized run lifecycle with a fake server, real assets and canvas.
 for(const stage of ["world_1_1","world_6_5","world_1_1"]){
  log("start "+stage);const t=Date.now();
  await page.evaluate(async(stage)=>{
   UI.save.selectedStageId=stage;UI.save.settings.effectQuality="low";UI.save.settings.fpsLimit=60;
   CherriftStorage.save(UI.save);await CHERRIFT_AUTH.flushCloudSave();
   const ok=await UI.game.start();if(ok===false)throw Error("fixture run rejected "+stage);
  },stage);
  await page.waitForFunction(()=>UI.game.mode==="playing"&&!UI.game.__cherriftRunStart&&document.body.classList.contains("is-playing"),{},{timeout:45000});
  assert.equal(await page.evaluate(()=>UI.game.stage.id),stage,"selected world must match running stage");
  const run={stage,loadMs:Date.now()-t,before:await snapshot()};
  // Normal gameplay cadence before adding the synthetic stress wave.
  const normal=await page.evaluate(async()=>{
   const g=UI.game,original=g.render,intervals=[];let last=null;
   g.render=function(...args){const result=original.apply(this,args);const end=performance.now();if(last!==null)intervals.push(end-last);last=end;return result;};
   try{await new Promise(r=>setTimeout(r,3000));}finally{g.render=original;}return {intervals,mode:g.mode};
  });
  assert.equal(normal.mode,"playing");run.normalRenderIntervals=summary(normal.intervals);run.normalRenderFps=normal.intervals.length?1000/(normal.intervals.reduce((s,x)=>s+x,0)/normal.intervals.length):null;
  const metrics=await page.evaluate(async()=>{
   const g=UI.game,original=g.render;
   const frames=[],raf=[],counts=[];let last=null,lastRaf=null;
   // Raise only the in-memory synthetic scenario cap. No persistent progress is modified.
   g.stage={...g.stage,goalKills:Math.max(300,g.stage.goalKills||0),maxEnemies:100};
   g.player.hp=g.player.maxHp=1000000;g.player.invuln=30;g.player.damage=1;
   g.enemies.length=0;g.stageState.spawnedCount=0;
   for(let i=0;i<64;i++){if(g.spawnEnemy()===false)break;const e=g.enemies.at(-1);e.x=g.player.x+(i%8-3.5)*82;e.y=g.player.y+(Math.floor(i/8)-3.5)*82;e.hp=e.maxHp=100000;e.speed=0;}
   if(g.enemies.length<16)throw Error("dense enemy fixture did not spawn");
   CHERRIFT_GENERAL_SKILLS.setLevel(g.player,"piercing_shot",1);
   const oldUpdate=g.update;g.update=function(dt){
    const missing=Math.max(0,48-this.bullets.length);for(let i=0;i<missing;i++)this.bullets.push({x:g.player.x-120,y:g.player.y+(i%8-3.5)*35,vx:260,vy:0,r:5,dmg:1,life:1.2,style:"base_petal_trace"});
    return oldUpdate.call(this,dt);
   };
   g.render=function(...args){const start=performance.now();const value=original.apply(this,args);const end=performance.now();if(last!==null)frames.push({interval:end-last,renderMs:end-start});last=end;counts.push({enemies:g.enemies.length,bullets:g.bullets.length,effects:g.effects.length});return value;};
   try{
    await new Promise(resolve=>{const start=performance.now();function tick(t){if(lastRaf!==null)raf.push(t-lastRaf);lastRaf=t;if(performance.now()-start>=6000)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
   }finally{g.render=original;g.update=oldUpdate;}
   return {mode:g.mode,frames,raf,counts,canvas:{width:g.canvas.width,height:g.canvas.height},collision:CHERRIFT_GENERAL_SKILLS.collisionStats(g)};
  });
  assert.equal(metrics.mode,"playing");assert(metrics.frames.length>=5,"game renderer stalled");assert(metrics.canvas.width>0&&metrics.canvas.height>0,"real canvas dimensions");
  run.renderIntervals=summary(metrics.frames.map(x=>x.interval));run.renderCpuMs=summary(metrics.frames.map(x=>x.renderMs));run.rafIntervals=summary(metrics.raf);
  run.renderFps=metrics.frames.length?1000/(metrics.frames.reduce((s,x)=>s+x.interval,0)/metrics.frames.length):null;
  run.maxEntities={enemies:Math.max(...metrics.counts.map(x=>x.enemies)),bullets:Math.max(...metrics.counts.map(x=>x.bullets)),effects:Math.max(...metrics.counts.map(x=>x.effects))};
  run.collision=metrics.collision;run.active=await snapshot();
  assert(run.maxEntities.enemies>=16,"dense wave retained");assert(run.collision?.indexedQueries>0,"grid exercised");
  await page.evaluate(()=>UI.pause());
  await page.waitForFunction(()=>UI.game.mode==="paused");
  await page.evaluate(()=>UI.resume());
  await page.waitForFunction(()=>UI.game.mode==="playing");
  await page.evaluate(()=>UI.quit());
  await page.waitForFunction(()=>UI.game.mode==="menu"&&!document.body.classList.contains("cr-run-active")&&UI.save.security?.online?.run?.ended,{},{timeout:45000});
  await page.evaluate(()=>CHERRIFT_AUTH.flushCloudSave());
  run.after=await snapshot();const after=run.after.combatCounts;assert.equal(after.enemies+after.bullets+after.effects+after.pickups,0,"run objects released");
  const cache=run.active.imageCache;assert(cache.peakConcurrentLoads<=cache.maxConcurrentLoads,"image queue capacity");
  if(run.renderFps<30)report.warnings.push(stage+" render rate below 30fps in CI emulation");
  report.runs.push(run);log(JSON.stringify({stage,loadMs:run.loadMs,fps:run.renderFps,p95:run.renderIntervals.p95,maxEntities:run.maxEntities,cache:run.after.imageCache}));
 }
 log("mail single-flight");const before=counts.list_mail||0;
 await page.evaluate(()=>Promise.all(Array.from({length:10},()=>CHERRIFT_LIVE_SERVICES.refreshMail({silent:true}))));
 report.mailRequests=(counts.list_mail||0)-before;assert(report.mailRequests<=1,"mail single flight");
 report.final=await snapshot();assert.equal(report.errors.length,0,"uncaught browser errors: "+report.errors.join("; "));
 assert.equal([...missing].filter(x=>x!=="/favicon.ico").length,0,"missing local runtime asset");
 if(phase01){
  report.requests={unique:localRequests.size,total:[...localRequests.values()].reduce((a,b)=>a+b,0)};
  const warm=Date.now();
  await page.goto(origin+"/?perf=1&warm=1",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.CHERRIFT_BOOT?.getState?.().phase==="start"&&CHERRIFT_BOOT.getState().stable&&window.CHERRIFT_AUTH?.getState?.().cloudReady);
  report.reloadReadyMs=Date.now()-warm;
  report.reloadResources=await page.evaluate(()=>{
   const entries=performance.getEntriesByType("resource").filter(x=>x.name.startsWith(location.origin+"/"));
   return {total:entries.length,cached:entries.filter(x=>!x.transferSize&&x.decodedBodySize>0).length};
  });
  assert.equal(report.errors.length,0);
 }
 report.status="pass";
}catch(error){report.status="fail";report.failure=String(error.stack||error).slice(0,4000);console.error(report.failure);process.exitCode=1;}
finally{
 report.network=counts;report.missing=[...missing];await mkdir(path.dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2));
 console.log("[stress-report] "+JSON.stringify({profile:name,status:report.status,bootReadyMs:report.bootReadyMs,navigation:report.navigation,layout:report.layout,settings:report.settingsSummary,rotation:report.rotation,runs:report.runs.map(x=>({stage:x.stage,loadMs:x.loadMs,normalFps:x.normalRenderFps,renderFps:x.renderFps,renderP95:x.renderIntervals.p95,maxEntities:x.maxEntities,cacheAfter:x.after.imageCache})),network:counts,mailRequests:report.mailRequests,errors:report.errors,warnings:report.warnings,missing:report.missing}));
 await context?.close();await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));
}
