import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_desktop_gacha.js',import.meta.url),'utf8');
const card=tier=>`<article class="gco-card ${tier}" data-gco-card><div class="gco-art"><img src="native-${tier}.png"></div><h3>${tier} Chest</h3><p class="gco-copy">Gear and skins</p><div class="gco-actions"><button data-gco-open="1">Open 1</button><button data-gco-open="10" disabled>Open 10</button></div></article>`;
function fixture(width=1920,height=1080,touch=false){
 const dom=new JSDOM(`<style>.hidden{display:none}</style><body><main id="app"><section id="gachaChestOnlyV12"><button data-gco-back>Back</button><div id="gcoCard">${card('common')}</div><nav id="gcoDots">${['common','rare','epic'].map(t=>`<button data-gco-tier="${t}" class="${t==='common'?'active':''}"></button>`).join('')}</nav><div id="gcoModal" class="hidden" role="dialog" aria-modal="true"></div></section></main></body>`,{pretendToBeVisual:true,runScripts:'outside-only'});
 const w=dom.window;Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=q=>({matches:q.includes('pointer:coarse')?touch:q.includes('reduced-motion')});
 const observers=[],Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this);}};
 w.UI={save:{settings:{language:'en'},chests:{common:3,rare:0,epic:0}}};w.CHERRIFT_DATA={skins:[]};const root=w.document.querySelector('#gachaChestOnlyV12'),before=root.innerHTML,save=JSON.stringify(w.UI.save),calls=[];
 root.addEventListener('click',event=>{const open=event.target.closest('[data-gco-open]');if(open)calls.push(Number(open.dataset.gcoOpen));});
 w.eval(source);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return{w,root,before,save,calls,close:()=>{observers.forEach(o=>o.disconnect());w.close();}};
}
test('mobile portrait and touch landscape leave all native markup and saves untouched',()=>{for(const args of [[390,844,true],[844,390,true],[820,1180,false]]){const f=fixture(...args);try{assert.equal(f.root.innerHTML,f.before);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert(!f.w.document.body.classList.contains('blossom-gacha'));}finally{f.close();}}});
test('desktop retains original action buttons and disabled state, with real stock',()=>{const f=fixture();try{const one=f.root.querySelector('[data-gco-open="1"]'),ten=f.root.querySelector('[data-gco-open="10"]');one.click();assert.deepEqual(f.calls,[1]);assert(ten.disabled);assert.equal(f.root.querySelector('[data-gco-tier="common"] .bs-tier-count').textContent,'Owned: 3');assert(f.root.querySelector('.gco-copy').hidden);assert.equal(f.root.querySelectorAll('[data-gco-tier]').length,3);assert.equal(JSON.stringify(f.w.UI.save),f.save);f.w.CHERRIFT_DESKTOP_GACHA.sync();assert.equal(f.root.querySelector('[data-gco-open="1"]'),one);assert.equal(f.root.querySelectorAll('.bs-stage').length,1);}finally{f.close();}});
test('desktop-to-mobile removes decorative art and restores native attributes exactly',()=>{const f=fixture();try{f.w.innerWidth=390;f.w.CHERRIFT_DESKTOP_GACHA.sync();assert.equal(f.root.innerHTML,f.before);f.w.innerWidth=1920;f.w.CHERRIFT_DESKTOP_GACHA.sync();assert.equal(f.root.querySelectorAll('.bs-stage').length,1);}finally{f.close();}});
test('native tier rerender updates decorative atlas and counts without touching PNG sources',()=>{const f=fixture();try{f.root.querySelector('#gcoCard').innerHTML=card('epic');f.w.CHERRIFT_DESKTOP_GACHA.sync();assert.equal(f.root.dataset.bsTier,'epic');assert.match(f.root.querySelector('.bs-chest').style.backgroundImage,/epic-states-pc.webp/);assert.equal(f.root.querySelector('.gco-art img').getAttribute('src'),'native-epic.png');assert.match(f.root.querySelector('[data-gco-tier="epic"] .bs-tier-count').textContent,/0$/);}finally{f.close();}});
test('Escape cannot leave an in-flight opening and focus is contained in its dialog',()=>{const f=fixture();try{const modal=f.root.querySelector('#gcoModal');modal.classList.remove('hidden');modal.innerHTML='<div class="gco-opening common" data-opening-phase="request"><img src="native-common.png"></div>';f.w.CHERRIFT_DESKTOP_GACHA.sync();assert.equal(f.w.document.activeElement,modal);assert.equal(modal.querySelectorAll('.bs-opening-chest').length,1);const e=new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true});modal.dispatchEvent(e);assert(e.defaultPrevented);assert(!modal.classList.contains('hidden'));f.w.innerWidth=390;f.w.CHERRIFT_DESKTOP_GACHA.sync();assert.equal(modal.querySelectorAll('[data-bs-owned]').length,0);assert.equal(modal.getAttribute('tabindex'),null);assert.equal(modal.querySelector('img').getAttribute('src'),'native-common.png');}finally{f.close();}});
test('closing the original result dialog restores focus to the original action',()=>{const f=fixture();try{const modal=f.root.querySelector('#gcoModal');modal.classList.remove('hidden');modal.innerHTML='<div class="gco-modal-card"><button class="gco-close">Close</button></div>';f.w.CHERRIFT_DESKTOP_GACHA.sync();assert.equal(f.w.document.activeElement,modal.querySelector('button'));modal.classList.add('hidden');f.w.CHERRIFT_DESKTOP_GACHA.sync();assert.equal(f.w.document.activeElement,f.root.querySelector('[data-gco-open="1"]'));}finally{f.close();}});

test('successive native skin reveal cards keep keyboard focus inside the new card',()=>{const f=fixture();try{const modal=f.root.querySelector('#gcoModal');modal.classList.remove('hidden');for(const name of ['First skin','Next skin']){modal.innerHTML=`<div class="gco-skin-reveal"><h3>${name}</h3><button class="gco-next">Continue</button></div>`;f.w.CHERRIFT_DESKTOP_GACHA.sync();assert.equal(f.w.document.activeElement,modal.querySelector('button'));}}finally{f.close();}});

 test('Sakura Gacha reskin uses existing quality artwork while leaving the opening stage transparent',()=>{
 const css=readFileSync(new URL('../assets/cherrift_desktop_gacha.css',import.meta.url),'utf8');
 for(const tier of ['low','medium','high']){assert(css.includes('sakura-elegance/'+tier+'/panels/panel-plain.webp'));assert(css.includes('sakura-elegance/'+tier+'/controls/progress-fill.webp'));assert(css.includes('sakura-elegance/'+tier+'/popups/popup-large.webp'));}
 assert(css.includes("ui/gacha/blossom-vault-pc.webp"));assert.match(css,/\.gco-opening\{[^}]*background:none!important/);assert(css.includes('@keyframes bs-open'));assert(!css.includes('ui/skins/panorama-action-pc.webp'));
 });

test('desktop cleanup removes duplicate labels and keeps the larger back control wired to native navigation',()=>{
 const f=fixture();try{
  for(const selector of ['.bs-logo','.bs-heading','.bs-owned','.bs-reward-caption','.bs-note'])assert.equal(f.root.querySelector(selector),null);
  assert.equal(f.root.querySelector('.bs-back').textContent,'‹ BACK');
  let backClicks=0;f.root.querySelector('[data-gco-back]').addEventListener('click',()=>backClicks++);
  f.root.querySelector('.bs-back').click();assert.equal(backClicks,1);
  f.w.UI.save.settings.language='hu';f.w.CHERRIFT_DESKTOP_GACHA.sync();
  assert.equal(f.root.querySelector('.bs-back').textContent,'‹ VISSZA');
  const css=readFileSync(new URL('../assets/cherrift_desktop_gacha.css',import.meta.url),'utf8');
  assert.match(css,/\.bs-chrome \.crystal-topbar\{[^}]*height:clamp\(40px,6\.1vh,70px\)!important/);
  assert.match(css,/#gcoProgression:has\(\[data-gco-upgrade\]:not\(:disabled\)\)/);
  assert.match(css,/\.gco-copy\{display:none!important\}/);
 }finally{f.close();}
});

test('native cinematic uses both atlas frames, waits for the server and keeps the open chest as the final frame',()=>{
 const native=readFileSync(new URL('../src/cherrift_gacha.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../assets/cherrift_desktop_gacha.css',import.meta.url),'utf8');
 assert.match(native,/OPENING_MS = Object.freeze\(\{common:1600, rare:1900, epic:2200\}\)/);
 for(const tier of ['common','rare','epic'])assert(native.includes('assets/ui/gacha/'+tier+'-states-pc.webp'));
 for(const layer of ['gco-atlas-closed','gco-atlas-lid','gco-atlas-base','gco-atlas-open'])assert(native.includes(layer));
 assert(native.indexOf('openingMarkup(tier, true)')<native.indexOf('await window.CHERRIFT_ONLINE.perform("open_chest"'));
 assert(native.indexOf('await window.CHERRIFT_ONLINE.perform("open_chest"')<native.indexOf('showOpening(tier,result.rewards'));
 assert.match(css,/@keyframes gco-open-final\{[^}]*\}80%,100%\{opacity:1\}/);
 assert(css.includes('prefers-reduced-motion:reduce'));
 assert.match(native,/gco-reward-cinematic/);assert.match(native,/gco-reward-icon/);
});
test('desktop sync does not create a second chest over the shared cinematic',()=>{
 const f=fixture();try{
  const modal=f.root.querySelector('#gcoModal');modal.classList.remove('hidden');
  modal.innerHTML='<div class="gco-opening common gco-cinematic-opening" data-opening-phase="release"><div class="gco-cinematic"><span class="gco-atlas-open"></span></div></div>';
  f.w.CHERRIFT_DESKTOP_GACHA.sync();f.w.CHERRIFT_DESKTOP_GACHA.sync();
  assert.equal(modal.querySelectorAll('.gco-cinematic').length,1);assert.equal(modal.querySelector('.bs-opening-chest'),null);
 }finally{f.close();}
});

test('generated image flipbooks use real WebP assets and two crossfading layers',()=>{
 const native=readFileSync(new URL('../src/cherrift_gacha.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../assets/cherrift_desktop_gacha.css',import.meta.url),'utf8');
 for(const tier of ['common','rare','epic']){
  const path='assets/ui/gacha/'+tier+'-opening-vfx.webp';
  const data=readFileSync(new URL('../'+path,import.meta.url));
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  assert(data.length<600000);assert(native.includes(path));
 }
 assert(native.includes('gco-vfx-even'));assert(native.includes('gco-vfx-odd'));
 assert(!native.includes('<svg class="gco-vfx"'));
 assert.match(css,/background-size:400% 200%!important/);
 assert(css.includes('@keyframes gco-sheet-even-opacity'));
 assert(css.includes('@keyframes gco-sheet-odd-opacity'));
 assert(native.includes('preloadOpeningFx(state.tier)'));
});

test('opening uses the selected sheet from the document path and bursts only after confirmation',async()=>{
 const native=readFileSync(new URL('../src/cherrift_gacha.js',import.meta.url),'utf8');
 for(const [tier,quality,reduced] of [['common','high',false],['rare','high',false],['epic','high',false],['epic','low',false],['rare','high',true]]){
  const {window:w}=new JSDOM('<main id="app"></main>',{runScripts:'outside-only',url:'https://example.test/game/'});
  try{
   w.UI={save:{settings:{effectQuality:quality,reducedMotion:reduced},chests:{[tier]:10}}};
   w.CherriftStorage={};w.CHERRIFT_DATA={};
   w.CHERRIFT_GEAR_REWORK={backfillRiftStones(){},gachaProgress:()=>({current:7})};
   w.matchMedia=()=>({matches:false});w.scrollTo=()=>{};
   w.__CHERRIFT_GACHA_OPENING_MS__=2000;
   let confirm;
   w.CHERRIFT_ONLINE={perform:()=>new Promise(resolve=>{confirm=resolve;})};
   w.eval(native);
   w.CHERRIFT_ECONOMY_V11.open(tier);
   const opening=w.CHERRIFT_ECONOMY_V11.openMany(10);
   const modal=w.document.querySelector('#gcoModal');
   assert(modal.querySelector('[data-opening-phase=request]'));
   assert.equal(modal.querySelector('.gco-burst'),null);
   confirm({rewards:[]});await opening;
   assert(modal.querySelector('[data-opening-phase=release]'));
   const frames=modal.querySelectorAll('.gco-vfx-frame');
   assert.equal(frames.length,2);
   for(const frame of frames){
    const path=frame.style.backgroundImage.match(/^url\(["']?([^"')]+)/)[1];
    assert.equal(new URL(path,w.document.baseURI).pathname,'/game/assets/ui/gacha/'+tier+'-opening-vfx.webp');
   }
   assert.equal(!!modal.querySelector('.gco-spark'),quality!=='low'&&!reduced);
   assert.equal(!!modal.querySelector('[data-gco-still]'),reduced);
  }finally{w.close();}
 }
});
