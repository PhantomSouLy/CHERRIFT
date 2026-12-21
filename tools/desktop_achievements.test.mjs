import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const code=['cherrift_rank_art','cherrift_desktop_achievements'].map(name=>readFileSync(new URL('../src/'+name+'.js',import.meta.url),'utf8')).join('\n');
function fixture(width=1920,height=1080,touch=false,unique=false){
 const dom=new JSDOM('<style>.hidden{display:none}</style><body><main id="app"><section id="achievements"></section><section id="menu" class="hidden"></section></main></body>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,q=s=>w.document.querySelector(s),calls=[],observers=[];let closed=false,filter='all',account='a';
 Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=s=>({matches:s.includes('coarse')?touch:false});w.queueMicrotask=fn=>Promise.resolve().then(()=>{if(!closed)fn()});
 const Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this)}};
 const definitions=Array.from({length:5},(_,i)=>({id:'a'+i,tier:i%3+1,name:'Achievement '+i,desc:'Description '+i,test:s=>s.progress[i]>=10,progress:s=>i===4?(s.progress[i]>=10?'Found':'Not found'):`${s.progress[i]}/10`,reward:{coins:100+i,chests:{common:1}}}));
 if(unique)definitions.push({id:'special',tier:'unique',score:27,name:'Special',desc:'Complete the special goal',test:()=>true,progress:()=> '1/1',reward:{}});
 w.UI={save:{settings:{language:'en'},coins:300,fixAchievementsClaimed:['a2'],progress:[10,10,0,3,0]},open:route=>{q('#achievements').classList.toggle('hidden',route!=='achievements');q('#menu').classList.toggle('hidden',route!=='menu')},toast:s=>calls.push(['toast',s])};w.CHERRIFT_RUNTIME={achievements:definitions};
 w.CHERRIFT_AUTH={captureAccount:()=>account,isCurrentAccount:c=>c===account};
 function render(){q('#achievements').innerHTML='<div class="cr-ach-shell"><header class="cr-ach-head"><button data-cr-ach-back>Back</button></header><nav class="cr-ach-filter">'+['all','3','2','1','unique'].map(x=>`<button data-cr-ach-filter="${x}" class="${x===filter?'active':''}">${x}</button>`).join('')+'</nav><div class="cr-ach-grid">'+definitions.filter(d=>filter==='all'||String(d.tier)===filter).map(d=>`<article class="cr-ach-card"><div class="cr-ach-tier"><img src="native.png"></div><div class="cr-ach-copy"><h3>${d.name}</h3><p>${d.desc}</p><small>${d.progress(w.UI.save)}</small><small class="reward">100 Coins</small></div><button data-cr-ach-claim="${d.id}" ${!d.test(w.UI.save)||w.UI.save.fixAchievementsClaimed.includes(d.id)?'disabled':''}>Claim</button></article>`).join('')+'</div></div>';}
 async function perform(op,args){calls.push([op,args.achievement_id]);w.UI.save.fixAchievementsClaimed.push(args.achievement_id);w.UI.save.coins+=100;render();return{ok:true};}
 w.CHERRIFT_ONLINE={online:()=>true,perform};
 w.document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-cr-ach-back')){calls.push(['back']);w.UI.open('menu')}if(b.dataset.crAchFilter){filter=b.dataset.crAchFilter;render()}if(b.dataset.crAchClaim)calls.push(['native',b.dataset.crAchClaim]);});
 render();const before=q('#app').innerHTML,save=JSON.stringify(w.UI.save),native=q('[data-cr-ach-claim=a0]');w.eval(code);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return {w,q,calls,save,before,native,render,perform,account:v=>account=v,sync:()=>w.CHERRIFT_DESKTOP_ACHIEVEMENTS.sync(),close:()=>{closed=true;observers.forEach(o=>o.disconnect());w.close()}};
}
const tick=()=>new Promise(r=>setTimeout(r,0));
test('mobile and touch landscape show the same score and retain native actions',()=>{
 for(const args of [[390,844,true],[844,390,true],[820,1080,false]]){
  const f=fixture(...args);
  try{
   assert.equal(f.q('.tg-score b').textContent,'5');
   assert.equal(f.q('.tg-overall b').textContent,'1 / 5');
   assert.equal(f.q('[data-cr-ach-claim=a0]'),f.native);
   assert.equal(JSON.stringify(f.w.UI.save),f.save);
  }finally{f.close()}
 }
});
test('score counts known claimed achievements and configurable Unique points exactly once',()=>{
 const f=fixture(1920,1080,false,true);
 try{
  const sheet=f.w.CHERRIFT_DESKTOP_ACHIEVEMENTS;
  const summary=sheet.summarize({fixAchievementsClaimed:['a0','a1','a2','special','special','old-unknown']});
  assert.equal(summary.score,57);
  assert.equal(summary.obtained,4);
  assert.equal(summary.total,6);
  assert.equal(summary.breakdown.unique.obtained,1);
  assert.equal(summary.breakdown.unique.total,1);
  assert.equal(f.q('[data-tg-count=unique] dd').textContent,'0 / 1');
  f.q('[data-cr-ach-filter=unique]').click();
  f.sync();
  const card=f.q('.cr-ach-card');
  assert.equal(card.dataset.tgTier,'unique');
  assert.equal(card.querySelector('.tg-points').textContent,'+27');
  assert.equal(f.q('.cr-ach-grid').children.length,1);
  assert.equal(f.q('.tg-rank-levels').children.length,4);
  assert.equal(JSON.stringify(f.w.UI.save),f.save);
 }finally{f.close()}
});
test('presentation retains original actions and derives real progress, reward and ownership',()=>{const f=fixture();try{assert.equal(f.q('[data-cr-ach-claim=a0]'),f.native);assert.equal(f.q('.tg-overall b').textContent,'1 / 5');assert.equal(f.q('[data-cr-ach-claim=a3]').closest('article').dataset.tgState,'progress');assert.equal(f.q('[data-cr-ach-claim=a4]').closest('article').querySelector('[role=progressbar]').getAttribute('aria-valuenow'),'0');assert.equal(f.q('.tg-rewards b').textContent,'100');f.native.click();assert.deepEqual(f.calls,[['native','a0']]);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
test('status and native category filters survive native rerenders without duplicate chrome',()=>{const f=fixture();try{const select=f.q('[data-tg-status]');select.value='ready';select.dispatchEvent(new f.w.Event('change',{bubbles:true}));assert.equal(f.q('.cr-ach-grid').querySelectorAll('[data-tg-filtered=false]').length,2);f.q('[data-cr-ach-filter="1"]').click();f.sync();assert.equal(f.q('[data-tg-status]').value,'ready');assert.equal(f.q('.cr-ach-grid').children.length,2);assert.equal(f.w.document.activeElement.dataset.crAchFilter,'1');f.render();f.sync();assert.equal(f.q('#achievements').querySelectorAll('.tg-chrome').length,1);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
test('batch claims serialize existing server action, including ready entries outside selected category',async()=>{const f=fixture();try{f.q('[data-cr-ach-filter="1"]').click();f.sync();let concurrent=0,max=0;f.w.CHERRIFT_ONLINE.perform=async(...args)=>{concurrent++;max=Math.max(max,concurrent);await tick();const result=await f.perform(...args);concurrent--;return result};f.q('[data-tg-claim-all]').click();f.q('[data-tg-claim-all]').click();await tick();await tick();await tick();assert.equal(max,1);assert.deepEqual(f.calls,[['claim_achievement','a0'],['claim_achievement','a1']]);assert.deepEqual(Array.from(f.w.UI.save.fixAchievementsClaimed),['a2','a0','a1']);assert.equal(f.w.UI.save.coins,500);assert.equal(f.q('.tg-score b').textContent,'30');assert(f.q('[data-tg-claim-all]').disabled)}finally{f.close()}});
test('a failed request stops the batch and does not grant local rewards',async()=>{const f=fixture();try{f.w.CHERRIFT_ONLINE.perform=async(op,args)=>{f.calls.push([op,args.achievement_id]);return null};f.q('[data-tg-claim-all]').click();await tick();assert.deepEqual(f.calls,[['claim_achievement','a0']]);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.equal(f.q('[data-tg-claim-all]').disabled,false)}finally{f.close()}});
test('pending batches stop on account change or route exit',async()=>{for(const reason of ['account','route']){const f=fixture();try{let resolve;f.w.CHERRIFT_ONLINE.perform=(op,args)=>{f.calls.push([op,args.achievement_id]);return new Promise(r=>resolve=r)};f.q('[data-tg-claim-all]').click();if(reason==='account')f.account('b');if(reason==='route')f.w.UI.open('menu');f.sync();resolve({ok:true});await tick();assert.deepEqual(f.calls,[['claim_achievement','a0']],reason);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}}});
test('offline claim-all forwards to original native sign-in guard',async()=>{const f=fixture();try{f.w.CHERRIFT_ONLINE.online=()=>false;f.q('[data-tg-claim-all]').click();await tick();assert.deepEqual(f.calls,[['native','a0']]);assert.equal(JSON.stringify(f.w.UI.save),f.save)}finally{f.close()}});
test('resizing keeps the gallery and leaving the route restores native markup',()=>{
 const f=fixture();
 try{
  const score=f.q('.tg-score');
  f.w.innerWidth=390;
  f.sync();
  assert.equal(f.q('.tg-score'),score);
  f.q('[data-tg-back]').click();
  f.w.UI.open('achievements');
  assert.equal(f.q('#achievements .cr-ach-shell').outerHTML,new f.w.DOMParser().parseFromString(f.before,'text/html').querySelector('.cr-ach-shell').outerHTML);
  assert.equal(JSON.stringify(f.w.UI.save),f.save);
 }finally{f.close()}
});
test('keyboard navigation expands with native categories and Escape respects modal ownership',()=>{const f=fixture();try{const first=f.q('[data-cr-ach-filter=all]');first.focus();first.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'End',bubbles:true}));assert.equal(f.w.document.activeElement.dataset.crAchFilter,'unique');const popup=f.w.document.createElement('div');popup.setAttribute('role','dialog');popup.setAttribute('aria-modal','true');f.w.document.body.append(popup);f.w.document.activeElement.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.deepEqual(f.calls,[]);popup.remove();f.w.document.activeElement.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.deepEqual(f.calls,[['back']]);assert.equal(f.q('[data-tg-owned]'),null)}finally{f.close()}});

test('Achievements chrome uses only manifest-listed Sakura Elegance artwork for each quality',()=>{
 const css=readFileSync(new URL('../assets/cherrift_desktop_achievements.css',import.meta.url),'utf8');
 const shared=readFileSync(new URL('../assets/cherrift_cherry_crystal.css',import.meta.url),'utf8');
 const pack=JSON.parse(readFileSync(new URL('../assets/ui/sakura-elegance/manifest.json',import.meta.url),'utf8')).assets;
 const allowed=new Set(Object.values(pack).flatMap(a=>Object.values(a.files).map(f=>f.path)));
 const urls=[...css.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)].map(m=>'assets/'+m[1]);
 for(const url of urls)if(!url.includes('/skin-selector-pc/'))assert(allowed.has(url),url);
 assert(!css.includes('--cc-'),'no legacy pack variables in achievement styles');
 assert(!/\.tg-chrome>button|\[data-tg-claim-all\]|\.cr-ach-action|\.cr-ach-filter/.test(shared),'no generic legacy art assignments to achievement controls');
 for(const quality of ['low','medium','high'])for(const asset of ['panel-tall','panel-card','panel-plain','button-confirm','button-cancel','input-text','tab-active','tab-inactive','badge-counter','scroll-thumb-vertical'])assert(urls.includes(pack[asset].files[quality].path),quality+' '+asset);
});

test('card progress is a full-width grid child without replacing native claim controls',()=>{
 const f=fixture();try{
  const card=f.native.closest('article'),meter=card.querySelector('.tg-progress');
  assert.equal(meter.parentElement,card);
  assert.equal(meter.getAttribute('aria-valuenow'),'10');
  assert.equal(meter.firstElementChild.style.width,'100%');
  f.sync();assert.equal(card.querySelector('.tg-progress'),meter);
  assert.equal(card.querySelector('[data-cr-ach-claim]'),f.native);
  assert.equal(JSON.stringify(f.w.UI.save),f.save);
 }finally{f.close()}
});

test('generated rank medals occupy the left achievement icon slot, without a second rank badge',()=>{
 const f=fixture(1920,1080,false,true);try{
  const names={bronze:'bronze',silver:'silver',gold:'gold',unique:'platinum'};
  for(const [tier,name] of Object.entries(names)){
   const src='assets/ui/achievements/rank-medals/'+name+'.webp';
   const asset=readFileSync(new URL('../'+src,import.meta.url));
   assert.equal(asset.toString('ascii',0,4),'RIFF');
   assert.equal(asset.toString('ascii',8,12),'WEBP');
   const card=f.q('.cr-ach-card[data-tg-tier='+tier+']');
   const image=card.querySelector('.cr-ach-tier .tg-medal');
   assert.equal(image.getAttribute('src'),src);
   assert(image.alt);
   assert.equal(card.querySelector('.tg-tier-medal'),null);
   assert.equal(card.querySelector('.tg-tier-label'),null);
   assert.equal(card.querySelectorAll('.tg-medal').length,1);
   assert.equal(f.q('[data-tg-count='+tier+'] img').getAttribute('src'),src);
  }
  assert.equal(JSON.stringify(f.w.UI.save),f.save);
 }finally{f.close()}
});

test('only the large rank emblem uses achievement rank art',()=>{
 const f=fixture();try{
  const emblem=f.q('.tg-rank .tg-trophy');
  assert.equal(emblem.alt,'Copper');
  assert.equal(f.q('.tg-next-rank').textContent,'Bronze · 10 points to go');
  f.w.UI.save.fixAchievementsClaimed.push('a1');f.sync();
  assert.equal(emblem.getAttribute('src'),'assets/ui/ranks/Rank/medium/bronze.webp');
  assert.equal(f.w.document.querySelectorAll('img[src*="/ui/ranks/"]').length,1);
  f.w.UI.save.fixAchievementsClaimed=[];f.sync();
  assert.equal(emblem.alt,'Unranked');
  assert.equal(f.q('.tg-next-rank').textContent,'Copper · 5 points to go');
  const {progress,describe}=f.w.CHERRIFT_RANK_ART;
  const scores=[0,5,15,25,40,55,70,90,110,130,155,180,205,235,265];
  for(const [i,score] of scores.entries()){
    const rank=progress(score);
    if(i)assert.equal(progress(score-1).next,rank.name);
    assert.equal(rank.remaining,(scores[i+1]??score)-score);
  }
  assert.equal(progress(265).name,'Nexus');
  assert.equal(describe(progress(300),hu=>hu),'Legmagasabb rang');
 }finally{f.close()}
});
