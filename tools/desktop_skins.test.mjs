import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_desktop_skins.js',import.meta.url),'utf8');
const markup=()=>`<header class="panel-head"><button data-v093-back>←</button></header><section class="skin-selector-v093"><nav class="skin-list-v093"><button class="skin-icon-v093 active" data-v093-skin="cherry_default" aria-label="Base Cherry"><img src="base.png"><em class="skin-equipped-v093">Equipped</em></button><button class="skin-icon-v093 locked" data-v093-skin="other" aria-label="Other"><img src="other.png"><i class="skin-lock-v093">🔒</i></button></nav><article class="skin-showcase-v093"><div class="skin-view-tabs-v093" role="tablist"><button class="active" data-v093-skin-view="splash">Splash art</button></div><div class="skin-art-v093"></div></article><aside class="skin-details-v093"><button data-v093-equip disabled>Equipped</button></aside></section>`;
function fixture(width=1920,height=1080,touch=false,localPreview=false,phone=false){
 const dom=new JSDOM(`<style>.hidden{display:none}</style><body><main id="app"><section id="menu" class="screen hidden"></section><section id="skins" class="panel">${markup()}</section></main></body>`,{runScripts:'outside-only',pretendToBeVisual:true,url:localPreview?'http://127.0.0.1:5178/':'https://phantomsouly.github.io/CHERRIFT/'});
 const w=dom.window,observers=[],calls=[];const Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this);}};
 if(localPreview)w.CHERRIFT_PREVIEW={};
 if(phone)w.CHERRIFT_LAYOUT={isPhone:true};
 Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});
 w.matchMedia=q=>({matches:q.includes('min-width')?w.innerWidth>=821:q.includes('pointer:coarse')?touch:q.includes('reduced-motion')});
 const skins=[{id:'cherry_default',name:'Base Cherry',weapon:'Actual weapon',rarity:'Common',splash:'base.png'},{id:'other',name:'Other',weapon:'Other weapon',rarity:'Rare',splash:'other.png'}];
 w.UI={save:{selectedSkin:'cherry_default',unlockedSkins:['cherry_default'],settings:{language:'en'}},open:r=>calls.push(r)};
 w.CHERRIFT_DATA={skins};w.CHERRIFT_SKIN_UI={selectedSkin:()=>skins[0],skinElement:()=>({icon:'element.png'})};
 const root=w.document.getElementById('skins'),before=root.innerHTML;
 w.eval(source);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return{w,root,before,calls,close:()=>{observers.forEach(o=>o.disconnect());dom.window.close();}};
}
test('portrait and touch-landscape skin selectors are untouched',()=>{
 for(const args of [[390,844,true],[844,390,true],[820,1180,false]]){const f=fixture(...args);try{assert.equal(f.root.innerHTML,f.before);assert.equal(f.root.querySelectorAll('[data-sp-owned]').length,0);assert(!f.w.document.body.classList.contains('sakura-skins'));}finally{f.close();}}
});
test('desktop presentation keeps native buttons, lock state and save data',()=>{
 const f=fixture();try{
 const save=JSON.stringify(f.w.UI.save);const equip=f.root.querySelector('[data-v093-equip]');assert(equip.disabled);
 assert.equal(f.root.querySelectorAll('[data-v093-skin]').length,2);assert.equal(f.root.querySelector('.sp-weapon>b').textContent,'Actual weapon');assert.equal(f.root.querySelectorAll('.sp-card-label').length,2);
 f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(f.root.querySelectorAll('.sp-chrome').length,1);assert.equal(f.root.querySelectorAll('.sp-card-label').length,2);assert.equal(f.root.querySelector('[data-v093-equip]'),equip);assert.equal(JSON.stringify(f.w.UI.save),save);
 }finally{f.close();}
});
test('desktop to mobile removes every added element and restores native markup',()=>{
 const f=fixture();try{f.w.innerWidth=390;f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(f.root.innerHTML,f.before);assert(!f.w.document.body.classList.contains('sakura-skins'));f.w.innerWidth=1920;f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(f.root.querySelectorAll('.sp-chrome').length,1);}finally{f.close();}
});
test('native rerender can be decorated without accumulating controls',()=>{
 const f=fixture();try{f.root.innerHTML=markup();f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(f.root.querySelectorAll('.sp-chrome').length,1);assert.equal(f.root.querySelectorAll('[data-sp-step]').length,2);assert.equal(f.root.querySelectorAll('.sp-card-label').length,2);}finally{f.close();}
});
test('back uses the original lobby route and disappears when the route closes',async()=>{
 const f=fixture();try{f.root.querySelector('.sp-back').click();await new Promise(r=>setTimeout(r,10));assert.equal(f.calls.at(-1),'menu');f.root.classList.add('hidden');f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(f.root.querySelectorAll('[data-sp-owned]').length,0);}finally{f.close();}
});

test('new transparent art follows non-default skins and falls back to splash on load failure',()=>{
 const f=fixture();try{
 const entry=f.w.CHERRIFT_DATA.skins[1];
 f.w.CHERRIFT_SKIN_UI.selectedSkin=()=>entry;
 f.w.CHERRIFT_SKIN_UI.assetsForSkin=skin=>skin.id==='other'?{cutout:'new-cutout.webp',splash:'new-splash.webp',thumbnail:'new-thumb.webp'}:null;
 f.w.CHERRIFT_DESKTOP_SKINS.sync();
 let image=f.root.querySelector('.sp-hero');
 assert.equal(image.getAttribute('src'),'new-cutout.webp');assert(image.classList.contains('sp-cutout'));
 image.dispatchEvent(new f.w.Event('error'));
 assert.equal(image.getAttribute('src'),'new-splash.webp');assert(image.classList.contains('sp-vignette'));
 f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(f.root.querySelector('.sp-hero'),image);
 f.w.CHERRIFT_SKIN_UI.selectedSkin=()=>f.w.CHERRIFT_DATA.skins[0];f.w.CHERRIFT_DESKTOP_SKINS.sync();
 assert.notEqual(f.root.querySelector('.sp-hero'),image);
 }finally{f.close();}
});

test('desktop skin cards load small thumbnails lazily and retain legacy splashes',()=>{
 const f=fixture();try{
 f.w.CHERRIFT_SKIN_UI.assetsForSkin=skin=>skin.id==='other'?{thumbnail:'tiny.webp',splash:'full.webp'}:null;
 f.root.innerHTML=markup();f.w.CHERRIFT_DESKTOP_SKINS.sync();
 const images=[...f.root.querySelectorAll('.sp-card-art img')];
 assert.equal(images[0].getAttribute('src'),'base.png');assert.equal(images[1].getAttribute('src'),'tiny.webp');
 assert.equal(images[1].loading,'lazy');
 }finally{f.close();}
});

test('Sakura roster filters native buttons and the separate Skin List dialog without changing saves',()=>{
 const f=fixture();try{
  const before=JSON.stringify(f.w.UI.save);
  f.root.querySelector('[data-sp-filter="rare"]').click();
  assert(f.root.querySelector('[data-v093-skin="cherry_default"]').hasAttribute('data-sp-filtered'));
  assert(!f.root.querySelector('[data-v093-skin="other"]').hasAttribute('data-sp-filtered'));
  f.root.querySelector('[data-sp-list]').click();
  const dialog=f.root.querySelector('.sp-list-dialog');
  assert(dialog.open);
  assert(dialog.querySelector('[data-sp-pick="cherry_default"]').hidden);
  assert(!dialog.querySelector('[data-sp-pick="other"]').hidden);
  const select=dialog.querySelector('select');select.value='all';select.dispatchEvent(new f.w.Event('change',{bubbles:true}));
  assert(!dialog.querySelector('[data-sp-pick="cherry_default"]').hidden);
  dialog.querySelector('[data-sp-list-close]').click();
  assert(!dialog.open);
  assert.equal(JSON.stringify(f.w.UI.save),before);
 }finally{f.close();}
});
test('Phone landscape Sakura details tabs and independent background do not replace the native equip action',()=>{
 const f=fixture(1024,680,true,false,true);try{
  const equip=f.root.querySelector('[data-v093-equip]');
  const scene=f.root.querySelector('.sp-scene-image');
  assert(scene);assert(!f.root.querySelector('.skin-art-v093').contains(scene));
  f.root.querySelector('[data-sp-tab-button="weapon"]').click();
  assert.equal(f.root.querySelector('.skin-details-v093').dataset.spTab,'weapon');
  assert.equal(f.root.querySelector('.sp-summary-value').textContent,'Actual weapon');
  assert.equal(f.root.querySelector('[data-v093-equip]'),equip);
  assert(equip.disabled);
 }finally{f.close();}
});

for(const preview of [true,false])test((preview?'PC Local':'GitHub Pages')+' shows fixed passive and active skill text and the three combat styles',()=>{
 const f=fixture(1863,880,false,preview);
 try{
  const {w,root}=f;
  const skin=w.CHERRIFT_DATA.skins[0];
  const equip=root.querySelector('[data-v093-equip]');
  const config={attackType:'ranged',meleeTriggerRange:158};
  w.CHERRIFT_CONFIG={player:{skins:{[skin.id]:config}}};
  const nativeInfo=w.document.createElement('section');
  nativeInfo.className='cr-desktop-skin-info';
  nativeInfo.innerHTML='<article class="cr-desktop-passive-card"><p>Localized passive</p></article><article class="cr-desktop-skill-card"><div class="cr-desktop-skill-title"><b>Crimson Hunger</b></div><p>Localized active skill</p></article>';
  root.querySelector('.skin-details-v093').append(nativeInfo);
  w.CHERRIFT_DESKTOP_SKINS.sync();
  const read=selector=>root.querySelector(selector).textContent;
  assert(root.hasAttribute('data-sp-local'));
  assert.equal(read('.sp-combat-style'),'Hybrid');
  assert.equal(read('.sp-description-title'),'Passive');
  assert.equal(read('.sp-description'),'Localized passive');
  assert.equal(read('.sp-summary-title'),'Skill · Crimson Hunger');
  assert.equal(read('.sp-summary-value'),'Localized active skill');
  const tabs=[...root.querySelectorAll('.sp-bottom-tabs button')];
  assert.deepEqual(tabs.map(button=>button.textContent),['Skin','Skin Dye','Skin Upgrade','Coming Soon...']);
  assert(tabs.slice(1).every(button=>button.disabled));
  tabs[1].click();
  assert.equal(read('.sp-summary-value'),'Localized active skill');
  delete config.meleeTriggerRange;
  w.CHERRIFT_DESKTOP_SKINS.sync();
  assert.equal(read('.sp-combat-style'),'Ranged');
  config.attackType='melee';
  w.CHERRIFT_DESKTOP_SKINS.sync();
  assert.equal(read('.sp-combat-style'),'Melee');
  assert.equal(root.querySelector('[data-v093-equip]'),equip);
  w.innerWidth=390;
  w.CHERRIFT_DESKTOP_SKINS.sync();
  assert(!root.hasAttribute('data-sp-local'));
 }finally{f.close();}
});

test('skin scenery follows preview affinity, rarity and graphics quality without equipping',()=>{
 const f=fixture();
 try {
  const {w,root}=f,skin=w.CHERRIFT_DATA.skins[1],scene=root.querySelector('.sp-scene-image');
  w.CHERRIFT_SKIN_UI.selectedSkin=()=>skin;
  w.CHERRIFT_SKIN_UI.skinElement=()=>({id:skin.elementalAffinity});
  const preview=(element,rarity,expected,quality='high')=>{
   Object.assign(skin,{elementalAffinity:element,rarity});
   w.UI.save.settings.effectQuality=quality;
   w.CHERRIFT_DESKTOP_SKINS.sync();
   assert.equal(scene.dataset.src,'assets/ui/skin-selector-pc/'+quality+'/elemental/'+expected+'.webp');
   assert.equal(w.UI.save.selectedSkin,'cherry_default');
   const bytes=readFileSync(new URL('../'+scene.dataset.src,import.meta.url));
   assert.equal(bytes.toString('ascii',8,12),'WEBP');
  };
  for(const quality of ['high','medium','low']){
   preview('cute','Uncommon','cherry',quality);
   for(const name of ['blaze','tidecall','stoneveil','windborne','celestial','abyssal']){
    preview(name,'Common',name,quality);
    preview(name,'Rare',name,quality);
   }
   preview('blaze','Epic','blaze-epic',quality);
   preview('abyssal','Epic','abyssal-epic',quality);
   preview('abyssal','Legendary','abyssal-legendary',quality);
   preview('celestial','Legendary','celestial-legendary',quality);
  }
 }finally{f.close();}
});
test('roster uses a centered banner ahead of the square icon',()=>{
 const f=fixture();
 try {
  f.w.CHERRIFT_SKIN_UI.assetsForSkin=()=>({banner:'face.webp',icon:'square.jpg'});
  f.root.innerHTML=markup();
  f.w.CHERRIFT_DESKTOP_SKINS.sync();
  const image=f.root.querySelector('.sp-card-art img');
  assert.equal(image.getAttribute('src'),'face.webp');
  assert.equal(image.style.objectPosition,'center');
 }finally{f.close();}
});
test('hover prepares and reuses the next landscape and cutout only when allowed',()=>{
 const f=fixture();
 try {
  const {w,root}=f,pending=[],button=root.querySelector('[data-v093-skin="other"]');
  const hover=()=>button.dispatchEvent(new w.MouseEvent('pointerover',{bubbles:true}));
  w.Image=function(){const img=w.document.createElement('img');pending.push(img);return img;};
  const other=w.CHERRIFT_DATA.skins[1];
  w.CHERRIFT_SKIN_UI.skinElement=skin=>({id:skin===other?'blaze':'cute'});
  w.CHERRIFT_SKIN_UI.assetsForSkin=skin=>skin===other?{cutout:'other-cutout.webp'}:{};
  w.UI.save.settings.preloadArtwork=false;hover();
  assert.equal(pending.length,0);
  w.UI.save.settings.preloadArtwork=true;hover();hover();
  assert.equal(pending.length,2);
  assert.match(pending[0].src,/elemental\/blaze\.webp$/);
  assert.equal(pending[1].getAttribute('src'),'other-cutout.webp');
  w.CHERRIFT_SKIN_UI.selectedSkin=()=>other;
  w.CHERRIFT_DESKTOP_SKINS.sync();
  pending[0].onload();
  assert.equal(root.querySelector('.sp-scene-image img'),pending[0]);
  assert.equal(root.querySelector('.sp-hero'),pending[1]);
 }finally{f.close();}
});
test('a late scenery load cannot replace a newer selection or a closed gallery',()=>{
 const f=fixture();
 try {
  const {w,root}=f,pending=[],scene=root.querySelector('.sp-scene-image');
  w.Image=function(){const img=w.document.createElement('img');pending.push(img);return img;};
  for(const id of ['blaze','windborne','windborne']){
   w.CHERRIFT_SKIN_UI.skinElement=()=>({id});
   w.CHERRIFT_DESKTOP_SKINS.sync();
  }
  assert.equal(pending.length,2);
  pending[1].onload();pending[0].onload();
  assert.equal(scene.childElementCount,1);
  assert.equal(scene.firstChild,pending[1]);
  w.CHERRIFT_SKIN_UI.skinElement=()=>({id:'stoneveil'});
  w.CHERRIFT_DESKTOP_SKINS.sync();
  root.classList.add('hidden');w.CHERRIFT_DESKTOP_SKINS.sync();
  pending[2].onload();
  assert.equal(scene.firstChild,pending[1]);
 }finally{f.close();}
});
test('selector has independent fixed room and movable window, no main menu foreground',()=>{
 const f=fixture();try{
  const room=f.root.querySelector('.sp-room'),scene=f.root.querySelector('.sp-scene');
  assert(room && scene);assert.equal(room.parentElement,f.root);assert.equal(scene.parentElement,f.root);
  assert(scene.querySelector('.sp-scene-image'));assert(!room.contains(scene));assert(!f.root.querySelector('.sp-trim'));
  f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(f.root.querySelectorAll('.sp-room').length,1);
  f.root.classList.add('hidden');f.w.CHERRIFT_DESKTOP_SKINS.sync();assert(!f.root.querySelector('.sp-room'));assert(!f.root.querySelector('.sp-scene'));
 }finally{f.close();}
 const css=readFileSync(new URL('../assets/cherrift_desktop_skins.css',import.meta.url),'utf8');
 assert(!css.includes('main-menu-quality/'));assert(!css.includes('--sp-trim'));assert(css.includes('skin-selector-pc/high/landscape.webp'));
 assert(css.includes('data-sp-quality="low"] .sp-scene-image{transform:none!important}'));
});

test('all artwork quality tiers exist and no CSS room is drawn',()=>{
 const css=readFileSync(new URL('../assets/cherrift_desktop_skins.css',import.meta.url),'utf8');
 assert(!css.includes('.sp-room::before'));assert(!css.includes('.sp-room::after'));assert(!css.includes('.sp-scene::after'));
 for(const tier of ['low','medium','high'])for(const kind of ['room','landscape']){
  const path='assets/ui/skin-selector-pc/'+tier+'/'+kind+'.webp';const bytes=readFileSync(new URL('../'+path,import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert(css.includes(path.replace('assets/','')));
 }
});

 test('polish: top controls removed and the scrolling roster has its own stationary frame',()=>{
 const f=fixture();try{
  assert(!f.root.querySelector('.sp-rarity-wrap'));assert(!f.root.querySelector('.sp-list-open'));assert(!f.root.querySelector('.sp-chrome .crystal-brand'));
  const select=f.root.querySelector('.sp-list-dialog select.sp-rarity-select');assert(select);assert.equal(select.value,'all');assert.equal(f.root.querySelectorAll('[data-sp-list]').length,1);
  assert.equal(f.root.querySelector('[data-v093-skin="cherry_default"]').dataset.spCard,'common');
  assert.equal(f.root.querySelector('[data-v093-skin="other"]').dataset.spCard,'rare');
  const frame=f.root.querySelector('.sp-list-frame'),list=f.root.querySelector('.skin-list-v093');assert(frame);assert.equal(frame.parentElement,f.root);assert(!list.contains(frame));assert.equal(frame.getAttribute('aria-hidden'),'true');
  select.value='rare';select.dispatchEvent(new f.w.Event('change',{bubbles:true}));assert(f.root.querySelector('[data-v093-skin="cherry_default"]').hasAttribute('data-sp-filtered'));
  f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(f.root.querySelectorAll('.sp-list-frame').length,1);assert.equal(f.root.querySelectorAll('.sp-roster-arrow').length,2);
  f.root.classList.add('hidden');f.w.CHERRIFT_DESKTOP_SKINS.sync();assert(!f.root.querySelector('.sp-list-frame'));assert(!f.root.querySelector('.sp-rarity-wrap'));
 }finally{f.close();}
 const css=readFileSync(new URL('../assets/cherrift_desktop_skins.css',import.meta.url),'utf8');assert(css.includes('text-align-last:center!important'));assert(css.includes('contain:paint;clip-path:inset(0 round .65vw)'));assert(!css.includes('--sp-left:'));assert(!css.includes('--sp-right:'));
});

test('legacy crystal panel frame does not apply to Sakura skins',()=>{
 const css=readFileSync(new URL('../assets/cherrift_cherry_crystal.css',import.meta.url),'utf8');assert(css.includes('body:not(.sakura-skins) #app #skins .skin-details-v093 {'));
});

 test('phone landscape summary has no duplicated native action and uses localized source text',()=>{
 const f=fixture(1024,680,true,false,true);try{const entry=f.w.CHERRIFT_DATA.skins[0];entry.desc='Short description';entry.passive='Actual passive';f.w.CHERRIFT_CONFIG={player:{skins:{cherry_default:{attackType:'ranged'}}}};f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(f.root.querySelector('.sp-description').textContent,'Short description');assert.equal(f.root.querySelector('.sp-combat-style').textContent,'Ranged combat');assert.equal(f.root.querySelector('.sp-summary-value').textContent,'Passive: Actual passive');assert.equal(f.root.querySelectorAll('[data-v093-equip]').length,1);}finally{f.close();}
 });

 test('cinematic roster keeps original portrait and left-side status without elemental icon',()=>{
 const f=fixture();try{
 const first=f.root.querySelector('[data-v093-skin="cherry_default"]'),second=f.root.querySelector('[data-v093-skin="other"]');
 assert.equal(first.querySelector('.sp-card-meta .sp-card-status').textContent,'Equipped');
 assert.equal(second.querySelector('.sp-card-meta .sp-card-status').textContent,'Locked');
 assert.equal(first.querySelector('.sp-card-art img').getAttribute('src'),'base.png');
 assert.equal(first.querySelectorAll('.sp-card-label').length,1);assert.equal(first.querySelectorAll('.sp-card-meta img').length,0);
 const native=first.querySelector('.skin-equipped-v093');native.remove();f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(first.querySelector('.sp-card-status').textContent,'Owned');
 f.w.CHERRIFT_DESKTOP_SKINS.sync();assert.equal(first.querySelectorAll('.sp-card-status').length,1);
 }finally{f.close();}
 const css=readFileSync(new URL('../assets/cherrift_desktop_skins.css',import.meta.url),'utf8');
 assert(css.includes('Sakura Cinematic roster'));assert(css.includes('inset:0 0 0 26%'));assert(css.includes('border-color:#ffc4f4!important'));assert(css.includes('skin-list-v093::-webkit-scrollbar-thumb'));
 });

 test('cinematic roster owns a single frame and global rarity artwork excludes it',()=>{
 const rarity=readFileSync(new URL('../assets/cherrift_sakura_rarity.css',import.meta.url),'utf8');
 const crystal=readFileSync(new URL('../assets/cherrift_cherry_crystal.css',import.meta.url),'utf8');
 const css=readFileSync(new URL('../assets/cherrift_desktop_skins.css',import.meta.url),'utf8');
 const selectors=rarity.split('\n').filter(line=>line.includes('.skin-icon-v093'));
 assert(selectors.length>0);for(const line of selectors)assert(line.includes('.skin-icon-v093:not([data-sp-card])'),'global rarity selector must exclude cinematic banners');
 assert(crystal.includes('.skin-icon-v093:not([data-sp-card])::after'));
 assert(css.includes('.skin-icon-v093[data-sp-card]::after{content:none!important;display:none!important'));
 const f=fixture();try{const card=f.root.querySelector('[data-v093-skin="cherry_default"]');assert(card.matches('[data-sp-card]'));assert(!card.matches('.skin-icon-v093:not([data-sp-card])'));f.w.innerWidth=390;f.w.CHERRIFT_DESKTOP_SKINS.sync();assert(card.matches('.skin-icon-v093:not([data-sp-card])'));}finally{f.close();}
 });

test('ownership and rarity intersect in the selector and the full roster without changing equipped skin',()=>{
  const f=fixture();
  try{
    const {w,root}=f, save=JSON.stringify(w.UI.save);
    const choose=(select,value)=>{select.value=value;select.dispatchEvent(new w.Event('change',{bubbles:true}));};
    choose(root.querySelector('.sp-ownership-bar select'),'locked');
    root.querySelector('[data-sp-filter=common]').click();
    assert.equal(root.querySelector('.sp-match-count').textContent,'0 / 2');
    assert.equal(root.querySelector('.sp-empty').hidden,false);
    root.querySelector('[data-sp-list]').click();
    const dialog=root.querySelector('.sp-list-dialog');
    assert.equal(dialog.querySelector('.sp-ownership').value,'locked');
    assert.equal(dialog.querySelector('.sp-dialog-empty').hidden,false);
    choose(dialog.querySelector('.sp-ownership'),'owned');
    assert.equal(dialog.querySelector('[data-sp-pick=cherry_default]').hidden,false);
    assert.equal(dialog.querySelector('[data-sp-pick=other]').hidden,true);
    assert.equal(JSON.stringify(w.UI.save),save);
  }finally{f.close();}
});

test('affinity, shop cost and both bonus deltas follow the inspected skin, including a locked one',()=>{
  const f=fixture();
  try{
    const {w,root}=f, [active,other]=w.CHERRIFT_DATA.skins;
    active.stats={damage:2,speed:5};other.stats={damage:4,speed:1};
    w.CHERRIFT_SKIN_UI.selectedSkin=()=>other;
    w.CHERRIFT_SKIN_UI.skinElement=()=>({id:'blaze',name:'Blaze'});
    w.CHERRIFT_BALANCE={gacha:{essenceShop:{Rare:300}}};
    w.CHERRIFT_DESKTOP_SKINS.sync();
    root.querySelector('[data-sp-compare]').click();
    assert.equal(root.dataset.spElement,'blaze');
    assert.equal(root.querySelector('.sp-damage em').textContent,'+2');
    assert.equal(root.querySelector('.sp-speed em').textContent,'-4');
    assert.match(root.querySelector('.sp-source').textContent,/300 Sakura Essence/);
    assert.equal(w.UI.save.selectedSkin,'cherry_default');
    assert.equal(root.querySelectorAll('.sp-bonuses').length,1);
  }finally{f.close();}
});

test('revealing a new skin keeps an already visible card in place and centres an offscreen pick',()=>{
  const f=fixture();
  try{
    const {w,root}=f,list=root.querySelector('.skin-list-v093');
    const cards=[...list.querySelectorAll('[data-v093-skin]')];
    Object.defineProperty(list,'clientHeight',{value:400});
    list.getBoundingClientRect=()=>({top:100,bottom:500});
    const choose=(index,top)=>{
      cards.forEach((card,i)=>card.classList.toggle('active',index===i));
      cards[index].getBoundingClientRect=()=>({top,bottom:top+60,height:60});
      w.CHERRIFT_SKIN_UI.selectedSkin=()=>w.CHERRIFT_DATA.skins[index];
      w.CHERRIFT_DESKTOP_SKINS.sync();
    };
    list.scrollTop=100;
    choose(1,370);
    assert.equal(list.scrollTop,100);
    choose(0,480);
    assert.equal(list.scrollTop,310);
  }finally{f.close();}
});

test('reopening the same roster leaves one keyboard handler and removes it on exit',()=>{
 const f=fixture();
 try{
  const {w,root}=f;
  const sync=()=>w.CHERRIFT_DESKTOP_SKINS.sync();
  const first=root.querySelector('[data-v093-skin=cherry_default]');
  let clicks=0;
  root.querySelector('[data-v093-skin=other]').addEventListener('click',()=>clicks++);
  const step=()=>first.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
  for(let i=0;i<4;i++){
   root.classList.add('hidden');sync();step();assert.equal(clicks,i);
   root.classList.remove('hidden');sync();step();assert.equal(clicks,i+1);
  }
 }finally{f.close();}
});
