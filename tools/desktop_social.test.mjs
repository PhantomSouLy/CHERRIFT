import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const code=readFileSync(new URL('../src/cherrift_desktop_social.js',import.meta.url),'utf8');
const tick=()=>new Promise(r=>setTimeout(r,0));
function fixture(width=1920,height=1080,touch=false,localPreview=false){
 const d=new JSDOM('<style>.hidden{display:none}</style><main id="app"><section id="socialV082" class="panel"><div class="prebeta-shell"><header class="prebeta-head">Social</header><nav class="prebeta-social-tabs"><button data-prebeta-social-tab="friends" class="primary">Friends</button><button data-prebeta-social-tab="blocked">Blocked</button></nav><section class="prebeta-social-toolbar"><input id="prebetaSocialSearch"><button data-prebeta-search>Search</button></section><div id="prebetaSocialList"></div></div></section><section id="menu" class="hidden"></section></main>',{runScripts:'outside-only',pretendToBeVisual:true,url:localPreview?'http://127.0.0.1:5178/':'about:blank'});
 const w=d.window,q=s=>w.document.querySelector(s),calls=[],observers=[];let account='a',closed=false,handler=null,invoke=async(a,p)=>({profile:{user_id:p.target_user_id,display_name:p.target_user_id==='a'?'Alice':'Bob',level:12,power:1500}}),tab='friends';
 if(localPreview)w.CHERRIFT_PREVIEW={};
 Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=()=>({matches:touch});w.queueMicrotask=fn=>Promise.resolve().then(()=>{if(!closed)fn()});
 const O=w.MutationObserver;w.MutationObserver=class extends O{constructor(cb){super(cb);observers.push(this)}};
 let players=[{id:'a',display_name:'Alice',public_code:'CODE',level:10,power:1000},{id:'b',display_name:'Bob',level:4,power:100}];
 w.CHERRIFT_RUNTIME={};w.CHERRIFT_AUTH={captureAccount:()=>account,isCurrentAccount:c=>c===account};w.CHERRIFT_PREBETA={socialSnapshot:()=>({tab,players:players.map(p=>({...p}))})};w.CHERRIFT_LIVE_SERVICES={invoke:(...a)=>{calls.push(a);return invoke(...a)},onChange:h=>handler=h};
 w.UI={save:{settings:{language:'en'}},open:route=>{q('#socialV082').classList.toggle('hidden',route!=='socialV082');q('#menu').classList.toggle('hidden',route!=='menu')}};
 function render(){q('#prebetaSocialList').innerHTML=players.map(p=>`<article class="prebeta-player-row"><div class="prebeta-avatar"><img src="avatar.png"></div><div><h3>${p.id}</h3></div><div class="prebeta-player-actions"><button data-prebeta-view-player="${p.id}">Profile</button><button data-prebeta-block="${p.id}">Block</button></div></article>`).join('')}
 render();const before=q('#app').innerHTML,native=q('[data-prebeta-block]');w.eval(code);w.addEventListener('click',e=>{const b=e.target.closest('[data-prebeta-view-player],[data-prebeta-block]');if(b){calls.push(['native',b.dataset.prebetaViewPlayer||b.dataset.prebetaBlock]);e.stopImmediatePropagation()}},true);
 return{w,q,calls,before,native,sync:()=>w.CHERRIFT_DESKTOP_SOCIAL.sync(),invoke:fn=>invoke=fn,account:v=>account=v,session:()=>handler({type:'session'}),players:v=>{players=v;render()},close:()=>{closed=true;observers.forEach(o=>o.disconnect());w.close()}};
}
test('mobile and touch landscape remain byte-identical, without preview requests',()=>{for(const args of [[390,844,true],[844,390,true],[820,1080,false]]){const f=fixture(...args);try{assert.equal(f.q('#app').innerHTML,f.before);assert.equal(f.calls.length,0)}finally{f.close()}}});
test('original buttons retain identity and each native action fires once',async()=>{const f=fixture();try{await tick();assert.equal(f.q('[data-prebeta-block]'),f.native);f.native.click();assert.equal(f.calls.filter(c=>c[0]==='native').length,1);f.q('.cs-view').click();assert.equal(f.calls.filter(c=>c[0]==='native').length,2);assert.equal(f.q('.cs-preview h2').textContent,'Alice');assert.equal(f.q('[data-cs-power]').textContent,'1,500')}finally{f.close()}});
test('a later selection wins over a delayed previous profile response',async()=>{const f=fixture();try{await tick();let resolve;f.invoke(()=>new Promise(r=>resolve=r));f.q('[data-cs-select=b]').click();f.q('[data-cs-select=a]').click();resolve({profile:{user_id:'b',display_name:'Wrong late player'}});await tick();assert.notEqual(f.q('.cs-preview h2').textContent,'Wrong late player');assert.equal(f.q('[data-cs-select=a]').getAttribute('aria-pressed'),'true')}finally{f.close()}});
test('partial profile responses preserve list data and render names as text',async()=>{const f=fixture();try{await tick();f.invoke(async()=>({profile:{user_id:'b',display_name:'<img onerror=alert(1)>'}}));f.q('[data-cs-select=b]').click();await tick();assert.equal(f.q('.cs-preview h2').textContent,'<img onerror=alert(1)>');assert.equal(f.q('.cs-preview h2 img'),null);assert.equal(f.q('[data-cs-level]').textContent,'4')}finally{f.close()}});
test('failed or mismatched profiles keep native list data and report failure',async()=>{for(const result of [()=>Promise.reject(new Error('offline')),async()=>({profile:{user_id:'other'}})]){const f=fixture();try{await tick();f.invoke(result);f.q('[data-cs-select=b]').click();await tick();assert.equal(f.q('.cs-preview h2').textContent,'Bob');assert.match(f.q('.cs-status').textContent,/unavailable|Could not/)}finally{f.close()}}});
test('resizing restores native markup exactly and removes added controls',()=>{const f=fixture();try{f.w.innerWidth=390;f.sync();assert.equal(f.q('#app').innerHTML,f.before);assert.equal(f.q('[data-cs-owned]'),null)}finally{f.close()}});
test('account change cancels old data and disables preview until refresh',async()=>{const f=fixture();try{await tick();let resolve;f.invoke(()=>new Promise(r=>resolve=r));f.q('[data-cs-select=b]').click();f.account('b');f.session();f.sync();resolve({profile:{user_id:'b',display_name:'Previous account'}});await tick();assert.equal(f.q('.cs-preview h2').textContent,'Select a player');assert.equal(f.q('.cs-view').disabled,true)}finally{f.close()}});
test('removed rows clear preview and repeated sync never duplicates chrome',async()=>{const f=fixture();try{await tick();f.players([]);f.sync();f.sync();assert.equal(f.w.document.querySelectorAll('.cs-chrome').length,1);assert.equal(f.q('.cs-view').disabled,true);assert.equal(f.q('.cs-preview h2').textContent,'Select a player')}finally{f.close()}});
test('sidebar keyboard supports extension and Escape respects native modal',()=>{const f=fixture();try{const first=f.q('[data-prebeta-social-tab=friends]');first.focus();first.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'End',bubbles:true}));assert.equal(f.w.document.activeElement.dataset.prebetaOpen,'rankingPrebeta');const modal=f.w.document.createElement('div');modal.className='prebeta-frame-modal';f.w.document.body.append(modal);first.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert(f.q('.cs-chrome'));modal.remove();first.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(f.q('.cs-chrome'),null)}finally{f.close()}});
test('pending profile cannot recreate desktop UI after route exit or mobile resize',async()=>{for(const reason of ['route','mobile']){const f=fixture();try{await tick();let resolve;f.invoke(()=>new Promise(r=>resolve=r));f.q('[data-cs-select=b]').click();if(reason==='route')f.w.UI.open('menu');else f.w.innerWidth=390;f.sync();resolve({profile:{user_id:'b',display_name:'Late'}});await tick();assert.equal(f.q('[data-cs-owned]'),null);assert.equal(f.w.document.body.classList.contains('crystal-social'),false)}finally{f.close()}}});
test('Enter forwards search to the original native button once',()=>{const f=fixture();try{let hits=0;f.q('[data-prebeta-search]').addEventListener('click',()=>hits++);f.q('#prebetaSocialSearch').dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));assert.equal(hits,1)}finally{f.close()}});

test('Sakura social uses manifest assets for all qualities, real row counts and native add navigation',async()=>{const f=fixture();try{await tick();assert.equal(f.q('.cs-count').textContent,'Friends: 2');assert.equal(f.q('.cs-add').dataset.prebetaSocialTab,'search');assert.equal(f.q('[data-prebeta-block]').getAttribute('data-cs-label'),'Block');assert.equal(f.q('[data-prebeta-social-tab=friends]').getAttribute('aria-current'),'page');f.w.UI.save.settings.language='hu';f.sync();assert.equal(f.q('.cs-count').textContent,'Barátok: 2');assert.equal(f.q('.cs-add').textContent,'Barát hozzáadása');assert.equal(f.q('[data-prebeta-block]').getAttribute('data-cs-label'),'Tiltás');const css=readFileSync(new URL('../assets/cherrift_desktop_social.css',import.meta.url),'utf8');const pack=JSON.parse(readFileSync(new URL('../assets/ui/sakura-elegance/manifest.json',import.meta.url),'utf8'));for(const name of ['nav-back','panel-plain','panel-tall','panel-card','pill-active','pill-inactive','button-confirm','button-cancel','input-text','icon-round-heart','icon-round-mail','icon-square-search','icon-square-shield','icon-square-trophy','divider-blossom','scroll-track-vertical','scroll-thumb-vertical'])for(const tier of ['low','medium','high'])assert(css.includes(pack.assets[name].files[tier].path.slice('assets/'.length)));assert(!css.includes('crystal-identity-pc.webp'));assert(!css.includes('crystal-play-pc.webp'));f.w.innerWidth=390;f.sync();assert.equal(f.q('#app').innerHTML,f.before)}finally{f.close()}});

test('PC Local updates native labels in place and switches the profile empty state',()=>{
 const f=fixture(1920,920,false,true);
 try{
  const search=f.q('[data-prebeta-search]');
  f.w.UI.save.settings.language='hu';
  f.sync();
  assert(f.w.document.body.classList.contains('cs-local'));
  assert.equal(f.q('[data-prebeta-search]'),search);
  assert.equal(search.textContent,'Keresés');
  assert.equal(f.q('[data-prebeta-social-tab=friends]').textContent,'Barátok');
  assert.equal(f.native.textContent,'Tiltás');
  assert(!f.q('.cs-preview').hasAttribute('data-cs-empty'));
  f.players([]);f.sync();
  assert(f.q('.cs-preview').hasAttribute('data-cs-empty'));
  assert(f.q('.cs-view').disabled);
  f.w.innerWidth=390;f.sync();
  assert.equal(search.textContent,'Search');
  assert(!f.w.document.body.classList.contains('cs-local'));
 }finally{f.close();}
});
