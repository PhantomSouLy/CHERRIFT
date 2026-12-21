import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const code=readFileSync(new URL('../src/cherrift_desktop_collection.js',import.meta.url),'utf8');
function fixture(width=1920,height=1080,touch=false,initial='skins',localPreview=false){
 const dom=new JSDOM(`<style>.hidden{display:none}</style><body><main id="app"><section id="libraryV0551"><header class="panel-head"><button>Back</button></header><nav class="v0551-library-tabs">${['profile','stats','skins','gear','enemies','worlds'].map(k=>`<button data-library-tab="${k}" class="${k===initial?'active':''}"><span>◇</span><b>${k}</b></button>`).join('')}</nav><div id="libraryBodyV0551"></div></section></main><section id="collectionModalV084" class="hidden"><button data-v084-collection-close class="collection-modal-close-v084">Close</button><article id="collectionModalBodyV084"></article></section></body>`,{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,q=s=>w.document.querySelector(s),root=q('#libraryV0551'),modal=q('#collectionModalV084'),calls=[],observers=[];let closed=false;
 if(localPreview){dom.reconfigure({url:'http://127.0.0.1:5178/'});w.CHERRIFT_PREVIEW={};}
 Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=s=>({matches:s.includes('coarse')?touch:s.includes('reduced-motion')});
 w.queueMicrotask=fn=>Promise.resolve().then(()=>{if(!closed)fn();});const Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this);}};
 w.CHERRIFT_DATA={skins:[{id:'base',name:'Actual Base',rarity:'Common',splash:'base.png',weapon:'Orb',skill:'Dash'},{id:'locked',name:'Secret Locked',rarity:'Epic',splash:'secret.png'},{id:'archer',name:'Actual Archer',rarity:'Rare',splash:'archer.png',weapon:'Bow',skill:'Arrow'}]};
 w.UI={save:{settings:{language:'en'},unlockedSkins:['base','archer'],discoveredEnemies:{slime:true},inventory:[{rarity:'Rare',slot:'Weapon',itemLevel:3}],equipped:{},clearedStages:{one:true},stageStars:{one:2}},open:r=>{calls.push(r);root.classList.add('hidden');}};
 w.CHERRIFT_V040={enemies:{slime:{name:'Native Slime',hp:17,damage:3}},stages:[{id:'one',world:1},{id:'two',world:1}]};
 function render(){const tab=q('[data-library-tab].active').dataset.libraryTab,body=q('#libraryBodyV0551');
  if(tab==='skins')body.innerHTML='<div class="collection-grid-v084 skins-v084">'+w.CHERRIFT_DATA.skins.map(s=>{const owned=w.UI.save.unlockedSkins.includes(s.id);return `<button class="collection-card-v084 ${owned?'':'locked'}" ${owned?`data-v084-skin="${s.id}"`:'disabled'}><span>?</span><b>${owned?s.name:'Not unlocked yet'}</b><small>${owned?s.rarity:'Locked'}</small></button>`;}).join('')+'</div>';
  else if(tab==='gear')body.innerHTML='<div class="collection-grid-v084 gear-v084"><article class="collection-card-v084"><span>⚔</span><b>Rare Weapon</b><small>Lv.3</small></article></div>';
  else if(tab==='worlds')body.innerHTML='<div class="collection-grid-v084 worlds-v084"><article class="collection-card-v084"><span>W1</span><b>World 1</b><small>1/2 · 2/6 ★</small></article></div>';
  else if(tab==='enemies')body.innerHTML='<div class="collection-grid-v084 enemies-v084"><button class="collection-card-v084" data-v084-enemy="slime"><span>◈</span><b>Native Slime</b><small>HP 17</small></button></div>';
  else body.innerHTML='<div>Native Profile</div>';
 }
 w.CHERRIFT_V084={renderCollection:render};render();
 w.document.addEventListener('click',e=>{const tab=e.target.closest('[data-library-tab]');if(tab){for(const b of root.querySelectorAll('[data-library-tab]'))b.classList.toggle('active',b===tab);render();}const card=e.target.closest('[data-v084-skin],[data-v084-enemy]');if(card){calls.push(card.dataset.v084Skin||card.dataset.v084Enemy);q('#collectionModalBodyV084').textContent=card.querySelector('b').textContent;modal.classList.remove('hidden');}if(e.target.closest('[data-v084-collection-close]'))modal.classList.add('hidden');},true);
 const before=root.innerHTML,save=JSON.stringify(w.UI.save),native=q('[data-v084-skin=base]');w.eval(code);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return{w,q,root,modal,calls,before,save,native,render,sync:()=>w.CHERRIFT_DESKTOP_COLLECTION.sync(),close:()=>{closed=true;observers.forEach(o=>o.disconnect());w.close();}};
}
test('PC Local separates the preview action from scrollable details and keeps native previews',()=>{
 const f=fixture(1920,920,false,'skins',true);
 try{
  f.w.CHERRIFT_LOCALIZATION={t:key=>key==='skins.archer.desc'?'Helyi leírás':key};
  f.q('[data-v084-skin=archer]').click();
  assert(f.w.document.body.classList.contains('rg-local'));
  assert(f.q('.rg-workspace'));
  assert.equal(f.q('.rg-information p').textContent,'Helyi leírás');
  assert.equal(f.q('[data-rg-preview]').parentElement,f.q('.rg-showcase'));
  assert.equal(f.q('.rg-nav-icon svg'),null);
  f.q('[data-rg-preview]').click();
  assert.deepEqual(f.calls,['archer']);
  f.w.innerWidth=390;f.sync();
  assert.equal(f.root.innerHTML,f.before);
  assert(!f.w.document.body.classList.contains('rg-local'));
 }finally{f.close();}
});
test('mobile, touch landscape and tablet preserve original Collection markup and save',()=>{for(const args of [[390,844,true],[844,390,true],[820,1180,false]]){const f=fixture(...args);try{assert.equal(f.root.innerHTML,f.before);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.equal(f.q('[data-rg-owned]'),null);}finally{f.close();}}});
test('gallery uses actual ownership, art, native nodes and counts without opening previews',async()=>{const f=fixture();try{f.sync();await new Promise(r=>setTimeout(r,20));assert.equal(f.q('[data-v084-skin=base]'),f.native);assert.equal(f.q('.rg-progress b').textContent,'2 / 3');assert.equal(f.root.querySelectorAll('.rg-card-art').length,2);assert.equal(f.q('.rg-showcase h2').textContent,'Actual Base');assert.deepEqual(f.calls,[]);assert.equal(JSON.stringify(f.w.UI.save),f.save);assert.equal(f.root.querySelectorAll('.rg-chrome').length,1);}finally{f.close();}});
test('default native profile tab switches to skins through native category controls',()=>{const f=fixture(1920,1080,false,'profile');try{assert(f.q('[data-library-tab=skins]').classList.contains('active'));assert.equal(f.q('.rg-progress b').textContent,'2 / 3');assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('card selection is read-only and PREVIEW invokes the original owned card handler',()=>{const f=fixture();try{f.q('[data-v084-skin=archer]').click();assert.equal(f.q('.rg-showcase h2').textContent,'Actual Archer');assert.deepEqual(f.calls,[]);assert(f.modal.classList.contains('hidden'));f.q('[data-rg-preview]').click();assert.deepEqual(f.calls,['archer']);assert.equal(f.q('#collectionModalBodyV084').textContent,'Actual Archer');assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('locked skins stay disabled, keep hidden identities and cannot be previewed',()=>{const f=fixture();try{const locked=f.q('.collection-card-v084.locked');locked.click();assert(locked.disabled);assert.equal(locked.querySelector('.rg-card-art'),null);assert(!locked.textContent.includes('Secret Locked'));assert.deepEqual(f.calls,[]);f.q('[data-rg-filter=locked]').click();assert(f.native.hidden);assert(!locked.hidden);assert.equal(f.q('[data-rg-preview]'),null);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('ownership and rarity filters preserve the native catalogue and display a no-match state',()=>{const f=fixture();try{f.q('[data-rg-filter=owned]').click();assert(f.q('.locked').hidden);const select=f.q('[data-rg-rarity]');select.value='Rare';select.dispatchEvent(new f.w.Event('change',{bubbles:true}));assert(f.native.hidden);assert(!f.q('[data-v084-skin=archer]').hidden);assert.equal(f.q('.rg-showcase h2').textContent,'Actual Archer');f.q('[data-rg-filter=locked]').click();assert(!f.q('.rg-empty').hidden);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('gear, enemies and worlds retain their native content and preview availability',()=>{const f=fixture();try{for(const tab of ['gear','worlds','enemies']){f.q(`[data-library-tab=${tab}]`).click();f.sync();assert(f.q(`.collection-grid-v084.${tab}-v084`));if(tab==='worlds'){assert.equal(f.q('.rg-progress b').textContent,'0 / 1');assert.equal(f.q('.rg-information p').textContent,'1/2 · 2/6 ★');}if(tab==='gear')assert.equal(f.q('.rg-information h2').textContent,'Rare Weapon');}f.q('[data-rg-preview]').click();assert.equal(f.calls.at(-1),'slime');assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('native rerender keeps selection and actual unlock changes refresh progress',()=>{const f=fixture();try{f.q('[data-v084-skin=archer]').click();f.q('#libraryBodyV0551').scrollTop=120;f.q('#libraryBodyV0551').dispatchEvent(new f.w.Event('scroll'));f.w.UI.save.unlockedSkins.push('locked');f.render();f.sync();assert.equal(f.q('.rg-progress b').textContent,'3 / 3');assert.equal(f.q('.rg-showcase h2').textContent,'Actual Archer');assert.equal(f.root.querySelectorAll('.rg-card-art').length,3);assert.equal(f.root.querySelectorAll('.rg-chrome').length,1);}finally{f.close();}});
test('native detail dialog keeps focus and Escape closes it before returning to gallery',()=>{const f=fixture();try{const preview=f.q('[data-rg-preview]');preview.focus();preview.click();assert(f.root.hasAttribute('inert'));assert(f.modal.contains(f.w.document.activeElement));f.w.document.activeElement.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert(f.modal.classList.contains('hidden'));assert(!f.root.hasAttribute('inert'));assert.equal(f.w.document.activeElement,preview);assert.deepEqual(f.calls,['base']);}finally{f.close();}});
test('desktop-to-mobile exactly restores native gallery markup and keeps native open preview',()=>{const f=fixture();try{f.q('[data-rg-preview]').click();f.w.innerWidth=390;f.sync();assert.equal(f.root.innerHTML,f.before);assert(!f.modal.classList.contains('hidden'));assert.equal(f.modal.getAttribute('role'),null);assert.equal(f.q('[data-rg-owned]'),null);assert.equal(JSON.stringify(f.w.UI.save),f.save);}finally{f.close();}});
test('keyboard navigation skips locked entries and back closes native preview and presentation',()=>{const f=fixture();try{f.native.focus();f.native.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(f.w.document.activeElement,f.q('[data-v084-skin=archer]'));assert.equal(f.q('.rg-showcase h2').textContent,'Actual Archer');f.q('[data-rg-preview]').click();f.q('[data-rg-back]').click();assert.equal(f.calls.at(-1),'menu');assert(f.modal.classList.contains('hidden'));assert.equal(f.root.innerHTML,f.before);}finally{f.close();}});
test('language changes translate added controls without changing collection data',()=>{const f=fixture();try{f.w.UI.save.settings.language='hu';f.sync();assert.equal(f.q('.rg-chrome h1').textContent,'GYŰJTEMÉNY');assert.equal(f.q('[data-rg-filter=owned]').textContent,'MEGSZERZETT');assert.equal(f.q('.rg-progress b').textContent,'2 / 3');assert.deepEqual(f.w.UI.save.unlockedSkins,['base','archer']);}finally{f.close();}});

test('collection uses each available cutout and preserves the splash of legacy skins',()=>{
 const f=fixture();try{
 f.w.CHERRIFT_SKIN_UI={assetsForSkin:skin=>skin.id==='archer'?{cutout:'archer-cutout.webp'}:null};
 f.q('[data-v084-skin=archer]').click();
 const image=f.q('.rg-hero img');assert.equal(image.getAttribute('src'),'archer-cutout.webp');assert(image.classList.contains('rg-cutout'));
 f.q('[data-v084-skin=base]').click();assert.equal(f.q('.rg-hero img').getAttribute('src'),f.w.CHERRIFT_DATA.skins[0].splash);assert(f.q('.rg-hero img').classList.contains('rg-splash'));
 }finally{f.close();}
});

test('missing showcase cutouts fall back once to the skin illustration',()=>{
 const f=fixture();
 try{
  f.w.CHERRIFT_SKIN_UI={assetsForSkin:()=>({cutout:'missing.webp',splash:'portrait.webp'})};
  f.q('[data-v084-skin=archer]').click();
  const image=f.q('.rg-hero img');
  image.dispatchEvent(new f.w.Event('error'));
  assert.equal(image.getAttribute('src'),'portrait.webp');
  assert(image.classList.contains('rg-splash'));
  image.dispatchEvent(new f.w.Event('error'));
  assert(image.hidden);assert.equal(image.onerror,null);
 }finally{f.close();}
});
