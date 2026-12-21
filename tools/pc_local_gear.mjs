// PC Local Preview only. Each run gets a fresh browser profile and a disposable save.
import {spawn} from "node:child_process";
import {once} from "node:events";
import {fileURLToPath,pathToFileURL} from "node:url";
import {mkdir,writeFile} from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import {CHERRIFT_GEAR_REWORK as gear} from "../supabase/functions/_shared/gameplay.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const out=path.join(root,"audit-output/phase01/pc-local");
const tag=process.argv[2]||"repeat";
assert(/^[a-z0-9-]+$/.test(tag));
const trace=process.argv.includes("--trace");
const {chromium}=await import(process.env.CHERRIFT_PLAYWRIGHT_MODULE?pathToFileURL(process.env.CHERRIFT_PLAYWRIGHT_MODULE).href:"playwright");
const port="28157",origin="http://127.0.0.1:"+port;
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,["local-preview/preview-server.mjs"],{cwd:root,windowsHide:true,env:{...process.env,CHERRIFT_PREVIEW_NO_BROWSER:"1",CHERRIFT_PREVIEW_PORT:port}});
server.stderr.pipe(process.stderr);
let browser;
const report={tag,trace,rounds:[],errors:[],missing:[]};
try{
 await Promise.race([once(server.stdout,"data"),once(server,"exit").then(()=>{throw Error("Preview unavailable");})]);
 browser=await chromium.launch({executablePath:process.env.CHERRIFT_BROWSER||undefined,headless:true});
 report.version=browser.version();
 const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:"block"});
 await context.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const page=await context.newPage();
 const cdp=await context.newCDPSession(page);
 await cdp.send("Performance.enable");
 const metrics=async()=>Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(m=>[m.name,m.value]));
 page.on("pageerror",err=>report.errors.push(err.message));
 page.on("response",r=>{if(r.status()>=400)report.missing.push(r.url().slice(origin.length));});
 const start=Date.now();
 await page.goto(origin+"/?perf=1",{waitUntil:"domcontentloaded",timeout:120000});
 await page.waitForFunction(()=>window.CHERRIFT_PREVIEW&&window.UI?.save&&!document.getElementById("bootV060")&&document.body.classList.contains("crystal-lobby"),null,{timeout:60000});
 report.bootMs=Date.now()-start;
 const items=Array.from({length:70},(_,i)=>gear.assign({id:"bench-"+i,slot:gear.slots[i%7],rarity:"Common",itemLevel:1,stats:{damage:i+1}},1));
 await page.evaluate(items=>CHERRIFT_PREVIEW_EDIT_SAVE(s=>{s.inventory=items;s.equipped={};}),items);
 await page.waitForTimeout(1800);
 const events=[];
 if(trace){
  cdp.on("Tracing.dataCollected",e=>events.push(...e.value));
  await cdp.send("Tracing.start",{categories:"devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.stack,disabled-by-default-blink.debug"});
 }
 for(let cycle=0;cycle<(trace?3:9);cycle++){
  for(const route of ["gear","menu"]){
   const before=await metrics();
   const result=await page.evaluate(async route=>{
    const old=CHERRIFT_PERF.snapshot().observerTotals;
    performance.clearResourceTimings();
    const start=performance.now();
    performance.mark("enter-"+route);
    UI.open(route);
    const sync=performance.now()-start;
    const frame=()=>new Promise(r=>requestAnimationFrame(()=>r(performance.now()-start)));
    const first=await frame(),second=await frame();
    performance.mark("end-"+route);
    const root=document.getElementById(route);
    const now=CHERRIFT_PERF.snapshot().observerTotals;
    return {sync,first,second,shown:!root.classList.contains("hidden"),cards:document.querySelectorAll("#gearInventoryGridV0560 [data-v0560-item-id]").length,
     observerMs:now.observerMs-old.observerMs,records:now.records-old.records};
   },route);
   const after=await metrics();
   assert(result.shown);
   if(route==="gear")assert.equal(result.cards,70);
   await page.waitForTimeout(420);
   const resources=await page.evaluate(()=>performance.getEntriesByType("resource").map(x=>x.name.slice(location.origin.length)));
   const delta=Object.fromEntries(["LayoutCount","LayoutDuration","RecalcStyleCount","RecalcStyleDuration","ScriptDuration","TaskDuration"].map(k=>[k,after[k]-before[k]]));
   report.rounds.push({cycle,route,...result,...delta,resources});
   console.log(cycle,route,Math.round(result.second),"ms",delta.LayoutCount,"layouts",Math.round(delta.RecalcStyleDuration*1000),"ms styles",resources.length,"requests");
  }
 }
 if(trace){
  const done=once(cdp,"Tracing.tracingComplete");await cdp.send("Tracing.end");await done;
  await writeFile(path.join(out,tag+".trace.json"),JSON.stringify(events.filter(x=>x.dur>500||/^(enter|end)-|SelectorStats/.test(x.name))));
 }
 assert.deepEqual(report.errors,[]);
 assert.deepEqual(report.missing.filter(x=>x!=="/favicon.ico"),[]);
}finally{
 await browser?.close();
 server.kill();
 await writeFile(path.join(out,tag+".json"),JSON.stringify(report,null,2));
}
