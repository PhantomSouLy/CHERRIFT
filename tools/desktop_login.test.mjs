import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const code=readFileSync(new URL('../src/cherrift_desktop_login.js',import.meta.url),'utf8');
const online=readFileSync(new URL('../src/cherrift_online.js',import.meta.url),'utf8');
const tick=()=>new Promise(r=>setTimeout(r,0));
function fixture({width=1920,height=1080,touch=false,day=2,claimed=false,server=false,localPreview=false}={}){
 const dom=new JSDOM('<style>.hidden{display:none}</style><body><main id="app"><section id="loginRewards" class="panel"><header class="panel-head">Native header</header><div id="loginListV055" class="v055-login-grid"></div></section><section id="menu" class="hidden"></section></main></body>',{runScripts:'outside-only',pretendToBeVisual:true,url:localPreview?'http://127.0.0.1:5178/':'about:blank'});
 const w=dom.window,q=s=>w.document.querySelector(s),calls=[],observers=[];let closed=false,account='a',isOnline=true;const intervals=[];
 if(localPreview)w.CHERRIFT_PREVIEW={};
 Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=()=>({matches:touch});w.queueMicrotask=fn=>Promise.resolve().then(()=>{if(!closed)fn()});w.setInterval=fn=>{intervals.push(fn);return intervals.length};
 const O=w.MutationObserver;w.MutationObserver=class extends O{constructor(cb){super(cb);observers.push(this)}};
 const now=new Date().toISOString().slice(0,10),key=i=>new Date(Date.parse(now+'T00:00:00Z')+(i-day)*86400000).toISOString().slice(0,10);
 w.UI={save:{settings:{language:'en'},coins:500,login:{firstDay:key(0),claimed:{[key(0)]:true,...(claimed?{[now]:true}:{})}}},open:route=>{calls.push(['route',route]);q('#loginRewards').classList.toggle('hidden',route!=='loginRewards');q('#menu').classList.toggle('hidden',route!=='menu');if(route==='loginRewards')render()},toast:v=>calls.push(['toast',v]),refreshMenu:()=>{}};
 const rewards=['300 🪙','1 🟢 Chest','400 🪙 🧪 small','10 💎','600 🪙','1 🔵 Chest','1000 🪙 20 💎 🧪 standard'];
 function render(){q('#loginListV055').innerHTML=rewards.map((reward,i)=>`<article class="glass v055-login ${i===day?'today':''}"><span>DAY ${i+1}</span><b>${reward}</b><button data-login-day="${i}" ${i!==day||w.UI.save.login.claimed[now]?'disabled':''}>${i===day?(w.UI.save.login.claimed[now]?'CLAIMED':'CLAIM'):'LOCKED'}</button></article>`).join('')}
 let perform=async(op)=>{calls.push(['server',op]);w.UI.save.login.claimed[now]=true;w.UI.save.coins+=400;return{ok:true}};
 w.CHERRIFT_AUTH={captureAccount:()=>account,isCurrentAccount:c=>account===c,getState:()=>({mode:isOnline?'discord':'guest',cloudReady:isOnline,onlinePolicy:isOnline}),gameAction:(...a)=>perform(...a)};
 if(server)w.eval(online);else w.addEventListener('click',e=>{const b=e.target.closest('[data-login-day]');if(b&&!b.disabled)calls.push(['native',b.dataset.loginDay])},true);
 render();const before=q('#app').innerHTML,save=JSON.stringify(w.UI.save),native=q(`[data-login-day="${day}"]`);w.CHERRIFT_RUNTIME={};w.eval(code);
 return{w,q,calls,before,save,native,render,sync:()=>w.CHERRIFT_DESKTOP_LOGIN.sync(),day:v=>day=v,account:v=>account=v,offline:()=>isOnline=false,perform:fn=>perform=fn,timer:()=>intervals.forEach(fn=>fn()),close:()=>{closed=true;observers.forEach(o=>o.disconnect());w.close()}};
}
test('PC Local keeps the featured reward and original claim action while spacing reward descriptions',()=>{
 const f=fixture({localPreview:true,day:6});
 try{
  assert(f.w.document.body.classList.contains('lr-local'));
  assert.equal(f.q('.lr-chrome .lr-progress').textContent,'7 / 7');
  assert.equal(f.q('[data-lr-day="7"] .lr-reward-label').textContent,'1000 CCoin · 20 Bloom Shard · Medium Energy Drink');
  assert.equal(f.q('[data-lr-day="7"]>b').textContent,'1000 🪙 20 💎 🧪 standard');
  assert.equal(f.q('.lr-action button'),f.native);
  f.native.click();
  assert.deepEqual(f.calls,[['native','6']]);
  assert.equal(JSON.stringify(f.w.UI.save),f.save);
  f.w.innerWidth=390;f.sync();
  assert.equal(f.q('#app').innerHTML,f.before);
  assert(!f.w.document.body.classList.contains('lr-local'));
 }finally{f.close()}
});
test('mobile and short touch landscape are unchanged and retain the native claim button',()=>{for(const args of [{width:390,height:844,touch:true},{width:844,height:390,touch:true},{width:820,height:1080}]){const f=fixture(args);try{assert.equal(f.q('#app').innerHTML,f.before);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.equal(f.q('[data-login-day="2"]'),f.native)}finally{f.close()}}});
test('calendar uses native reward labels, actual claim history and original current-day action',()=>{const f=fixture();try{assert.equal(f.q('.lr-action button'),f.native);f.native.click();assert.deepEqual(f.calls,[['native','2']]);assert.equal(f.q('[data-lr-day="1"]').dataset.lrState,'claimed');assert.equal(f.q('[data-lr-day="2"]').dataset.lrState,'missed');assert.equal(f.q('[data-lr-day="3"]').dataset.lrState,'available');assert.equal(f.q('[data-lr-day="7"]').dataset.lrState,'locked');assert.equal(f.q('[data-lr-day="7"]>b').textContent,'1000 🪙 20 💎 🧪 standard');assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
test('claimed current day stays disabled with one main action',()=>{const f=fixture({claimed:true});try{assert.equal(f.q('.lr-action button').disabled,true);assert.equal(f.q('[data-lr-day="3"]').dataset.lrState,'claimed');assert.equal(f.q('.lr-action button').getAttribute('data-lr-label'),'ALREADY CLAIMED TODAY');assert.equal(f.w.document.querySelectorAll('.lr-action [data-login-day]').length,1);f.native.click();assert.equal(f.calls.length,0)}finally{f.close()}});
test('rerender and date changes swap the current native button without duplicate layers',async()=>{const f=fixture();try{f.day(6);f.render();f.sync();await tick();assert.equal(f.q('.lr-action button').dataset.loginDay,'6');assert.equal(f.native.isConnected,false);assert.equal(f.w.document.querySelectorAll('.lr-chrome').length,1);assert.equal(f.w.document.querySelectorAll('[data-login-day]').length,7);assert.equal(f.q('.lr-progress').textContent,'7 / 7')}finally{f.close()}});
test('leaving desktop restores the exact original DOM and handlers',()=>{const f=fixture();try{f.w.innerWidth=390;f.sync();assert.equal(f.q('#app').innerHTML,f.before);assert.equal(f.q('[data-login-day="2"]'),f.native);assert.equal(f.q('[data-lr-owned]'),null);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
test('escape respects native dialogs, and back restores original markup',()=>{const f=fixture();try{const dialog=f.w.document.createElement('div');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');f.w.document.body.append(dialog);f.w.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert(f.q('.lr-chrome'));dialog.remove();f.q('[data-lr-back]').click();assert.equal(f.q('[data-lr-owned]'),null);assert.deepEqual(f.calls,[['route','menu']])}finally{f.close()}});
test('countdown has an explicit UTC basis and does not modify the save',()=>{const f=fixture();try{f.timer();assert.match(f.q('.lr-reset time').textContent,/^\d{2}:\d{2}:\d{2}$/);assert.match(f.q('.lr-reset').textContent,/UTC/);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
test('real online capture owns claims, serializes double clicks and refreshes native state',async()=>{const f=fixture({server:true});try{let resolve;f.perform(op=>{f.calls.push(['server',op]);return new Promise(r=>resolve=r)});f.native.click();f.native.click();await tick();assert.deepEqual(f.calls,[['server','claim_login']]);f.w.UI.save.login.claimed[new Date().toISOString().slice(0,10)]=true;resolve({ok:true});await tick();assert(f.q('.lr-action button').disabled);assert.equal(f.q('[data-lr-day="3"]').dataset.lrState,'claimed')}finally{f.close()}});
test('real guest/offline guard prevents local rewards and native legacy fallback',async()=>{const f=fixture({server:true});try{f.offline();f.native.click();await tick();assert.equal(f.calls.filter(c=>c[0]==='server').length,0);assert.equal(f.calls.filter(c=>c[0]==='toast').length,1);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
test('server rejection leaves the original button available and grants nothing',async()=>{const f=fixture({server:true});try{f.perform(async()=>{throw new Error('offline')});f.native.click();await tick();assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.equal(f.q('.lr-action button').disabled,false);assert(f.calls.some(c=>c[0]==='toast'))}finally{f.close()}});
test('native disabled state updates while its unchanged button lives in the footer',async()=>{const f=fixture();try{f.native.disabled=true;await tick();assert.equal(f.q('[data-lr-day="3"]').dataset.lrState,'claimed');assert.equal(f.q('.lr-action button'),f.native)}finally{f.close()}});
test('changing accounts with a different first day requests the native calendar renderer',async()=>{const f=fixture();try{f.w.UI.save.login={firstDay:'2026-01-01',claimed:{}};f.sync();await tick();assert.deepEqual(f.calls,[['route','loginRewards']]);assert.equal(f.w.document.querySelectorAll('.lr-chrome').length,1);assert.equal(f.w.document.querySelectorAll('[data-login-day]').length,7)}finally{f.close()}});
test('UTC midnight requests native date eligibility instead of enabling an old day locally',async()=>{const f=fixture();try{const Original=f.w.Date,now=Date.now();f.w.Date=class extends Original{constructor(...args){super(...(args.length?args:[now+86400000]))}static now(){return now+86400000}};f.timer();await tick();assert(f.calls.some(c=>c[0]==='route'&&c[1]==='loginRewards'));assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});

test('calendar heading follows language changes without replacing the claim action',()=>{
 const f=fixture({localPreview:true});
 try{
  const header=f.q('.lr-chrome h1'),claim=f.q('.lr-action button');
  assert.equal(header.textContent,'LOGIN REWARDS');
  f.w.UI.save.settings.language='hu';f.sync();
  assert.equal(header.textContent,'BELÉPÉSI JUTALMAK');
  assert.equal(f.q('.lr-action button'),claim);
 }finally{f.close();}
});
