import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_desktop_world.js',import.meta.url),'utf8');
function fixture(width=1920,height=1080,touch=false,gm=false){
 const markup='<div id="worldCardV0942"></div><nav id="worldDotsV0942"></nav><button data-world-back>Back</button><button data-world-start>Select</button>';
 const dom=new JSDOM(`<style>.hidden{display:none}</style><body><main id="app"><section id="worldSelectorV0942" class="panel">${markup}</section><section id="chapterSelectorV0942" class="panel hidden"></section></main></body>`,{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,observers=[],Observer=w.MutationObserver;w.MutationObserver=class extends Observer{constructor(cb){super(cb);observers.push(this);}};
 Object.defineProperty(w,'innerWidth',{value:width,writable:true});Object.defineProperty(w,'innerHeight',{value:height,writable:true});Object.defineProperty(w.navigator,'maxTouchPoints',{value:touch?1:0});w.matchMedia=q=>({matches:q.includes('coarse')?touch:q.includes('reduced-motion')});
 const q=s=>w.document.querySelector(s),roots={world:q('#worldSelectorV0942'),chapter:q('#chapterSelectorV0942')},calls=[];
 const save={selectedStageId:'world1_1',settings:{language:'en'},account:{level:1},stageStars:{world1_1:2}};w.UI={save,open:r=>calls.push(r)};
 let world=gm?1:0,chapter=0;
 const worlds=gm?['Training','Meadow','Night Bloom','Savanna','Red Desert','Sand Desert','Dark Ruins']:['Meadow','Night Bloom','Savanna','Red Desert','Sand Desert','Dark Ruins'];
 const nativePicks=[];
 function namesFor(mode){return mode==='world'?worlds:Array.from({length:5},(_,i)=>`Native chapter ${i+1}`);}
 w.CHERRIFT_WORLD_UI={galleryEntries:mode=>namesFor(mode).map((title,index)=>({
  index,title,label:`${mode} ${index+1}`,subtitle:`${mode} ${index+1}`,badge:gm&&mode==='world'?(index===0?'T':index):index+1,
  art:`native-${mode}-${index}.png`,stars:mode==='world'?'★ 2 / 15':'★★☆',
  locked:index>(gm&&mode==='world'?1:0),note:index>(gm&&mode==='world'?1:0)?'Native locked text':'',summary:[{label:'REWARD',value:'90 Coin'},{label:'ENERGY',value:'⚡ 5'}]
 })),
  chapterSelection:()=>({world:world+1,title:worlds[world],index:chapter}),
  setChapterIndex:index=>{chapter=index;nativePicks.push(index);},
  playSelectedChapter:()=>calls.push('native-play'),
  backFromChapter:()=>show('world')
 };
 function renderWorld(){
  q('#worldDotsV0942').innerHTML=worlds.map((title,i)=>`<button data-world-index="${i}" class="${i===world?'active':''} ${i>0?'locked':''}" aria-label="${title}">${gm?(i===0?'T':i):i+1}</button>`).join('');
  q('[data-world-start]').disabled=world>(gm?1:0);
 }
 function show(mode){
  roots.world.classList.toggle('hidden',mode!=='world');
  roots.chapter.classList.toggle('hidden',mode!=='chapter');
  if(mode==='world')renderWorld();
 }
 roots.world.addEventListener('click',e=>{
  const dot=e.target.closest('[data-world-index]');
  if(dot){world=Number(dot.dataset.worldIndex);nativePicks.push(world);renderWorld();}
  if(e.target.closest('[data-world-start]')){if(gm&&world===0){calls.push('native-training-start');}else{calls.push('native-world-start');show('chapter');}}
  if(e.target.closest('[data-world-back]'))calls.push('native-lobby');
 });
 renderWorld();const before=Object.fromEntries(Object.entries(roots).map(([m,r])=>[m,r.innerHTML])),saved=JSON.stringify(save);
 w.eval(source);w.dispatchEvent(new w.Event('cherrift:runtime-clean-ready'));
 return{w,roots,calls,nativePicks,saved,before,show,selected:()=>({world,chapter}),sync:()=>w.CHERRIFT_DESKTOP_WORLD.sync(),close:()=>{observers.forEach(o=>o.disconnect());w.close();}};
}
test('compact layouts show the route and open the same Rift Gallery',()=>{
 for(const args of [[390,844,true],[844,390,true],[820,1180,false]]){
  const f=fixture(...args);
  try{
   assert(f.roots.world.querySelector('.rw-screen.rw-compact'));
   assert.equal(f.roots.chapter.innerHTML,f.before.chapter);
   f.roots.world.querySelector('[data-wg-action]').click();
   assert.equal(f.calls[0],'native-world-start');
   assert(f.roots.chapter.querySelector('.rg-screen'));
   assert.equal(JSON.stringify(f.w.UI.save),f.saved);
  }finally{f.close();}
 }
});
test('six real worlds are projected without changing original selection or account',()=>{const f=fixture();try{assert.equal(f.roots.world.querySelectorAll('[data-wg-pick]').length,6);assert.equal(f.roots.world.querySelectorAll('.rw-node').length,6);assert.equal(f.selected().world,0);assert.deepEqual(f.nativePicks,[]);assert.equal(JSON.stringify(f.w.UI.save),f.saved);assert.equal(f.roots.world.querySelector('.rw-title h2').textContent,'Meadow');f.sync();assert.equal(f.roots.world.querySelectorAll('.rw-screen').length,1);}finally{f.close();}});
test('locked world is previewable but cannot enter chapters',()=>{const f=fixture();try{f.roots.world.querySelector('[data-wg-pick="2"]').click();assert.equal(f.roots.world.querySelector('.rw-title h2').textContent,'Savanna');assert.deepEqual(f.nativePicks,[2]);assert.equal(f.roots.world.querySelector('.rw-title p').textContent,'★ 2 / 15');assert.equal(f.roots.world.querySelector('.rw-preview').dataset.locked,'true');assert.equal(f.roots.world.querySelector('.rw-preview .rg-hero-landscape').style.backgroundImage,'');const action=f.roots.world.querySelector('[data-wg-action]');assert(action.disabled);action.click();assert.equal(f.calls.length,0);assert.equal(JSON.stringify(f.w.UI.save),f.saved);}finally{f.close();}});
test('world action opens five native chapters and real summary; locked launch stays blocked',()=>{const f=fixture();try{assert.equal(f.roots.world.querySelector('[data-wg-action]').dataset.menuSound,'click');f.roots.world.querySelector('[data-wg-action]').click();f.sync();assert.equal(f.roots.chapter.querySelectorAll('[data-wg-pick]').length,5);assert.match(f.roots.chapter.querySelector('.wg-summary').textContent,/90 Coin/);assert.deepEqual(f.nativePicks,[]);assert.equal(f.calls[0],'native-world-start');assert.equal(f.roots.chapter.querySelector('[data-wg-action]').dataset.menuSound,'play');f.roots.chapter.querySelector('[data-wg-pick="3"]').click();assert(f.roots.chapter.querySelector('[data-wg-action]').disabled);assert(!f.calls.includes('native-play'));assert.equal(JSON.stringify(f.w.UI.save),f.saved);}finally{f.close();}});
test('chapter Play delegates exactly once to the native launch and debounces a rapid repeat',()=>{const f=fixture();try{f.show('chapter');f.sync();const b=f.roots.chapter.querySelector('[data-wg-action]');b.click();b.click();assert.deepEqual(f.calls,['native-play']);assert(b.disabled);}finally{f.close();}});
test('arrow keys follow focus; all worlds including the final preview stay reachable',()=>{const f=fixture();try{const b=f.roots.world.querySelector('[data-wg-pick="2"]');b.focus();b.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));assert.equal(f.selected().world,3);f.w.document.activeElement.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));assert.equal(f.selected().world,5);assert.equal(f.roots.world.querySelectorAll('.rw-node').length,6);}finally{f.close();}});
test('resize retains the atlas and switches the chapter presentation without leaking nodes',()=>{const f=fixture();try{f.w.innerWidth=390;f.sync();assert(f.roots.world.querySelector('.rw-screen.rw-compact'));assert.equal(f.roots.chapter.innerHTML,f.before.chapter);f.w.innerWidth=1920;f.sync();assert.equal(f.roots.world.querySelectorAll('.rw-screen').length,1);assert(!f.roots.world.querySelector('.rw-screen.rw-compact'));assert.equal(JSON.stringify(f.w.UI.save),f.saved);}finally{f.close();}});
test('Escape returns chapter → world and then lobby via native controls',async()=>{const f=fixture();try{f.show('chapter');f.sync();f.w.document.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,10));f.sync();assert(!f.roots.world.classList.contains('hidden'));f.roots.world.querySelector('[data-wg-back]').click();await new Promise(r=>setTimeout(r,10));assert.equal(f.calls.at(-1),'native-lobby');}finally{f.close();}});
test('GM Test mode is first, uses existing stage art and delegates directly to native training',()=>{
 const f=fixture(1920,1080,false,true);
 try{
  const root=f.roots.world;
  const testButton=root.querySelector('.rw-test');
  assert.equal(root.querySelector('.rw-modes button'),testButton);
  assert.equal(root.querySelectorAll('.rw-node').length,6);
  assert.equal(root.querySelector('.rw-extra').children.length,0);
  assert.equal(testButton.textContent,'Test');
  const firstGate=root.querySelector('.rw-node');
  testButton.click();
  assert.equal(root.querySelector('.rw-title h2').textContent,'Test');
  assert.equal(root.querySelector('.rw-title small').textContent,'Test stage');
  assert.equal(root.querySelector('.rw-mode').getAttribute('aria-pressed'),'false');
  assert.equal(root.querySelector('.rw-preview .rg-hero').hidden,true);
  assert.match(root.querySelector('.rw-test-art').style.backgroundImage,/native-world-0/);
  assert.equal(root.querySelector('[data-wg-action] b').textContent,'Start');
  root.querySelector('.rw-mode').click();
  assert.equal(f.selected().world,1);
  assert.equal(root.querySelector('.rw-test-art').hidden,true);
  assert.equal(root.querySelector('.rw-preview .rg-hero').hidden,false);
  assert.equal(root.querySelector('.rw-node'),firstGate);
  testButton.click();
  root.querySelector('[data-wg-action]').click();
  assert.deepEqual(f.calls,['native-training-start']);
  assert.equal(f.roots.chapter.classList.contains('hidden'),true);
  assert.equal(JSON.stringify(f.w.UI.save),f.saved);
 }finally{f.close();}
});


test('Rift Gallery displays only adjacent chapters and clips art out of locked slots',()=>{
 const f=fixture();
 try{
  f.show('chapter');f.sync();
  const chapter=f.roots.chapter,q=s=>chapter.querySelector(s);
  assert(q('.rg-side[data-position="previous"]').hidden);
  assert(q('[data-wg-step="-1"]').disabled);
  assert.match(q('.rg-active .rg-hero-opening > .rg-hero-landscape').style.backgroundImage,/native-chapter-0/);
  assert(q('.rg-active .rg-hero-frame'));
  assert(q('.rg-active canvas.rg-hero-effects'));
  assert.equal(q('.selector-shell-v0942, .rw-rift-art, .rw-rift-edge, .rw-rift-surge'),null);
  assert.equal(chapter.querySelectorAll('canvas.rg-hero-effects').length,3);
  assert.equal(q('.rg-active .rg-hero-opening').style.backgroundImage,'');
  assert.equal(q('[data-wg-card="1"] .rg-hero-landscape').style.backgroundImage,'');
  q('[data-wg-card="1"]').click();
  assert.equal(f.selected().chapter,1);
  assert.equal(q('.rg-active').dataset.locked,'true');
  assert.match(q('.rg-condition').textContent,/Native locked text/);
  assert.match(q('[data-wg-card="0"] .rg-hero-landscape').style.backgroundImage,/native-chapter-0/);
  q('[data-wg-pick="3"]').click();
  q('[data-wg-step="1"]').click();
  assert.equal(f.selected().chapter,4);
  assert(q('.rg-side[data-position="next"]').hidden);
  assert(q('[data-wg-step="1"]').disabled);
 }finally{f.close();}
});

test('all map gates and preview reuse gallery artwork; tiers increase independently of selection',()=>{
 const f=fixture();
 try{
  const root=f.roots.world;
  const nodes=Array.from(root.querySelectorAll('.rw-node'));
  assert.equal(nodes.length,6);
  assert.equal(root.querySelectorAll('.rw-rift-art,.rw-rift-edge,.rw-rift-surge').length,0);
  assert.equal(root.querySelectorAll('.rg-hero-frame').length,7);
  assert.equal(root.querySelectorAll('canvas.rg-hero-effects').length,7);
  assert.deepEqual(nodes.map(n=>Number(n.dataset.riftTier)),[1,2,3,4,5,6]);
  assert.deepEqual(nodes.map(n=>Number(n.dataset.riftStrength)),[0,.2,.4,.6,.8,1]);
  assert.match(nodes[0].querySelector('.rg-hero-landscape').style.backgroundImage,/world-1.webp/);
  assert.equal(nodes[5].querySelector('.rg-hero-landscape').style.backgroundImage,'');
  nodes[5].click();
  assert.equal(root.querySelector('.rw-preview').dataset.riftStrength,'1');
  assert.equal(root.querySelector('.rw-preview').dataset.locked,'true');
  assert.equal(root.querySelectorAll('.rw-route path').length,2);
  assert.equal(JSON.stringify(f.w.UI.save),f.saved);
 }finally{f.close();}
});
test('gallery intensity follows chapter number, including locked previews and adjacent gates',()=>{
 const f=fixture();
 try{
  f.show('chapter');f.sync();
  const root=f.roots.chapter;
  const active=()=>root.querySelector('.rg-active');
  for(let i=0;i<5;i++){
   root.querySelector(`[data-wg-pick="${i}"]`).click();
   assert.equal(Number(active().dataset.riftTier),i+1);
   assert.equal(Number(active().dataset.riftStrength),i/4);
   assert(active().querySelector('canvas.rg-hero-effects'));
  }
  assert.equal(active().dataset.locked,'true');
  assert.equal(root.querySelector('[data-position="previous"]').dataset.riftStrength,'0.75');
  assert.equal(root.querySelector('[data-position="next"]').hidden,true);
  assert.equal(root.querySelector('[data-wg-action]').disabled,true);
 }finally{f.close();}
});

test('world back control keeps its accessible label with the skin-selector icon',()=>{
 const f=fixture(390,844,true);
 try{
  const back=f.roots.world.querySelector('.rw-back');
  assert.equal(back.getAttribute('aria-label'),'Back');
  assert.equal(back.textContent,'Back');
  back.click();assert.equal(f.calls.at(-1),'native-lobby');
 }finally{f.close();}
});

test('world map has no title banner or mode icon; map and route share scrollable content',()=>{
 const f=fixture();
 try{
  const root=f.roots.world;
  assert.equal(root.querySelector('.rw-map h1,.rw-mode-icon'),null);
  const scroll=root.querySelector('.rw-map-scroll');
  assert(scroll.querySelector('.rw-map-content > .rw-route'));
  assert.equal(scroll.querySelectorAll('.rw-map-content > .rw-nodes > .rw-node').length,6);
  assert(root.querySelector('.rw-test').hidden);
  assert.equal(root.querySelector('.rw-test').hasAttribute('data-wg-pick'),false);
  const gate=root.querySelector('.rw-node');
  root.querySelector('[data-wg-pick="2"]').click();
  assert.equal(root.querySelector('.rw-node'),gate);
 }finally{f.close();}
});

test('chapter footer displays chapter number, stars and grouped reward icons without chapter names',()=>{
 const f=fixture();
 try{
  f.show('chapter');f.sync();
  const root=f.roots.chapter;
  assert.equal(root.querySelector('.rg-back').textContent,'Back');
  assert.equal(root.querySelector('.rg-title h2').textContent,'chapter 1');
  assert.equal(root.querySelector('.rg-title h2 b'),null);
  assert.equal(root.querySelector('.rg-stars').textContent,'★★☆');
  assert(root.querySelector('.rg-rewards [data-summary-kind="reward"] [data-icon="coin"]'));
  assert(root.querySelector('.rg-requirements [data-summary-kind="energy"] [data-icon="energy"]'));
  assert.equal(root.querySelector('.rg-rewards dd').textContent,'90 Coin');
  assert(!root.querySelector('[data-wg-pick="0"]').getAttribute('aria-label').includes('Native chapter'));
 }finally{f.close();}
});

test('cinematic Void belongs only to Chapter Select and is preserved on chapter changes',()=>{
 const f=fixture();
 try{
  assert.equal(f.roots.world.querySelector('.rg-void-scene'),null);
  f.show('chapter');f.sync();
  const root=f.roots.chapter,scene=root.querySelector('.rg-void-scene');
  assert(scene);
  assert.equal(scene.getAttribute('aria-hidden'),'true');
  assert(scene.querySelector('.rg-void-drift'));
  assert(scene.querySelector('.rg-void-mist'));
  assert(scene.querySelector('.rg-void-pulse'));
  assert(scene.querySelector('.rg-void-canvas'));
  assert(root.querySelector('.rg-screen').hasAttribute('data-void-paused'));
  root.querySelector('[data-wg-pick="3"]').click();
  assert.equal(root.querySelector('.rg-void-scene'),scene);
  root.querySelector('.rg-back').click();f.sync();
  assert.equal(scene.isConnected,false);
  assert.equal(f.roots.world.querySelector('.rg-void-scene'),null);
  assert.equal(JSON.stringify(f.w.UI.save),f.saved);
 }finally{f.close();}
});

test('Void renders with the shared RAF and stops for reduced motion',async()=>{
 const f=fixture(844,390,true);
 try{
  const w=f.w, pending=new Map(), drawn=new Map();
  let next=0;
  w.matchMedia=q=>({matches:q.includes('coarse')});
  w.requestAnimationFrame=cb=>{pending.set(++next,cb);return next;};
  w.cancelAnimationFrame=id=>pending.delete(id);
  w.Image=class {set src(value){this.onload?.();}};
  w.HTMLCanvasElement.prototype.getContext=function(){
   const canvas=this;
   return {canvas,clearRect(){},save(){},restore(){},translate(){},rotate(){},
    drawImage(){drawn.set(canvas,(drawn.get(canvas)||0)+1);}};
  };
  w.UI.save.settings.effectQuality='low';
  f.show('chapter');f.sync();
  const screen=f.roots.chapter.querySelector('.rg-screen'), canvas=screen.querySelector('.rg-void-canvas');
  assert(screen.hasAttribute('data-void-compact'));
  assert.equal(screen.hasAttribute('data-void-paused'),false);
  assert.equal(Math.max(canvas.width,canvas.height),320);
  for(let i=0;i<8;i++) await Promise.resolve();
  assert.equal(pending.size,1);
  const step=[...pending.values()][0];pending.clear();step(1000);
  assert((drawn.get(canvas)||0)>0);
  assert.equal(pending.size,1);
  w.UI.save.settings.reducedMotion=true;f.sync();
  assert(screen.hasAttribute('data-void-paused'));
  assert.equal(pending.size,0);
 }finally{f.close();}
});

test('chapter transition closes and reopens the central hero and respects reduced motion',()=>{
 const f=fixture();
 try{
  f.show('chapter');f.sync();
  const root=f.roots.chapter,hero=root.querySelector('.rg-active .rg-hero');
  f.w.matchMedia=()=>({matches:false});
  f.w.HTMLCanvasElement.prototype.getContext=()=>null;
  const transitions=[];
  hero.animate=(frames,options)=>{transitions.push({frames,options});};
  root.querySelector('[data-wg-step="1"]').click();
  assert.equal(transitions.length,1);
  assert.match(transitions[0].frames[1].transform,/scaleY/);
  assert.equal(transitions[0].frames.at(-1).transform,'none');
  f.w.UI.save.settings.reducedMotion=true;
  root.querySelector('[data-wg-step="-1"]').click();
  assert.equal(f.selected().chapter,0);
  assert.equal(transitions.length,1);
 }finally{f.close();}
});
