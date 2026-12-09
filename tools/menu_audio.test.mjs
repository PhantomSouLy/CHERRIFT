import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_menu_audio.js',import.meta.url),'utf8');
function fixture() {
 const dom=new JSDOM(`<body><main id="app"><button id="play" class="crystal-play"><span>Play</span></button><button id="click">Settings</button><button id="back" data-sp-back>Back</button><button id="page" data-sp-step="1">Next</button><button id="skin" data-v093-skin="mage_cherry">Mage</button><button id="disabled" disabled>Disabled</button><button id="off" data-menu-sound="off">Silent</button><div hidden><button id="hidden">Hidden</button></div><button id="inert" inert>Inert</button></main><section id="pauseModal"><button id="pause-back" class="back">Resume</button></section></body>`,{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window, listeners=new Map(), sounds=[], played=[], timers=new Map();let clock=1000,id=0;
 const add=w.addEventListener.bind(w);w.addEventListener=(type,callback,options)=>{listeners.set(type,callback);add(type,callback,options)};
 Object.defineProperty(w.performance,'now',{value:()=>clock});
 w.setTimeout=(callback,delay)=>(timers.set(++id,{callback,delay}),id);w.clearTimeout=key=>timers.delete(key);
 w.Audio=class {constructor(src){this.src=src;this.paused=true;this.ended=false;sounds.push(this)}pause(){this.paused=true}play(){this.paused=false;played.push({src:this.src,volume:this.volume,time:clock});return Promise.resolve()}};
 w.UI={save:{settings:{volume:60}}};w.eval(source);
 const q=id=>w.document.getElementById(id);
 return {w,q,api:w.CHERRIFT_MENU_AUDIO,played,sounds,timers,
   clock:value=>{clock=value},send:(type,extra={})=>listeners.get(type)({isTrusted:true,target:q('click'),...extra}),
   hoverTick:()=>{const current=[...timers.values()];timers.clear();for(const timer of current)timer.callback()},close:()=>w.close()};
}

test('only the two uploaded MP3 derivatives are active and their bytes match the verified blobs',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../assets/audio/menu/manifest.json',import.meta.url),'utf8'));
 assert.deepEqual(manifest.assets.map(entry=>entry.kind),['click','hover']);
 assert.equal(manifest.format,'mp3');
 const f=fixture();try{
  assert.deepEqual([...new Set(Object.values(f.api.cues).map(c=>c.src))].sort(),
   ['assets/audio/menu/click.mp3','assets/audio/menu/hover.mp3']);
  for(const entry of manifest.assets){
   const mp3=readFileSync(new URL('../assets/audio/menu/'+entry.file,import.meta.url));
   assert.equal(mp3.length,entry.bytes);
   assert.equal(mp3[0],255);assert.equal(mp3[1]&224,224);
   assert.equal(createHash('sha1').update('blob '+mp3.length+'\0').update(mp3).digest('hex'),entry.gitBlobSha);
  }
 }finally{f.close()}
});

test('Play, normal buttons, back and skin navigation share the click cue without changing control actions',()=>{
 const f=fixture();try{
 for(const [id,kind] of [['play','play'],['click','click'],['back','back'],['page','slideRight'],['skin','slideRight']]){
  f.clock(1000+f.played.length*200);assert.equal(f.api.classifyControl(f.q(id)),kind);
  f.send('click',{target:f.q(id)});assert(f.played.at(-1).src.endsWith('click.mp3'));
 }
 const count=f.played.length;f.q('click').click();assert.equal(f.played.length,count,'synthetic rerender/keyboard clicks cannot duplicate trusted audio');
 assert.equal(f.api.classifyControl(f.q('off')),null);
 }finally{f.close()}
});

test('disabled, hidden, inert, silent and gameplay HUD controls do not emit UI audio',()=>{
 const f=fixture();try{
 for(const id of ['disabled','hidden','inert','off'])f.send('click',{target:f.q(id)});
 assert.equal(f.played.length,0);
 f.w.document.body.classList.add('is-playing');f.send('click');assert.equal(f.played.length,0);
 f.send('click',{target:f.q('pause-back')});assert(f.played[0].src.endsWith('click.mp3'));
 }finally{f.close()}
});

test('master volume, mute and per-kind throttling are applied without mutating saved settings',()=>{
 const f=fixture();try{
 f.w.UI.save.settings.volume=0;assert.equal(f.api.play('play'),false);assert.equal(f.sounds.length,0);
 f.w.UI.save.settings.volume=50;const saved=JSON.stringify(f.w.UI.save);f.api.play('click');assert.equal(f.played[0].volume,.275);
 assert.equal(f.api.play('click'),false);f.clock(1200);assert(f.api.play('click'));
 assert.equal(JSON.stringify(f.w.UI.save),saved);
 f.w.UI.save.settings.muted=true;assert.equal(f.api.play('back'),false);
 assert.equal(f.api.play('__proto__'),false);
 }finally{f.close()}
});

test('hover waits for a user gesture, ignores child transitions/touch and cancels on exit or click',()=>{
 const f=fixture();try{
 f.send('pointerover',{pointerType:'mouse',relatedTarget:null});assert.equal(f.timers.size,0);
 f.send('pointerdown');f.send('pointerover',{pointerType:'touch',relatedTarget:null});assert.equal(f.timers.size,0);
 f.send('pointerover',{pointerType:'mouse',relatedTarget:null});assert.equal(f.timers.size,1);
 f.hoverTick();assert(f.played[0].src.endsWith('hover.mp3'));assert.equal(f.played[0].volume,.51);
 f.send('pointerover',{pointerType:'mouse',relatedTarget:f.q('click')});assert.equal(f.timers.size,0);
 f.send('pointerover',{pointerType:'mouse',relatedTarget:null});f.send('pointerout',{relatedTarget:null});assert.equal(f.timers.size,0);
 f.send('pointerover',{pointerType:'mouse',relatedTarget:null});f.send('click');assert.equal(f.timers.size,0);
 assert(f.played.at(-1).src.endsWith('click.mp3'));
 }finally{f.close()}
});

test('rapid events are bounded to five voices and only handled keyboard navigation plays back/page',async()=>{
 const f=fixture();try{
 for(let i=0;i<12;i++){f.clock(1000+i*200);f.api.play(i%2?'page':'click')}
 assert(f.sounds.filter(sound=>!sound.paused).length<=5);
 let count=f.played.length;f.clock(5000);
 f.send('keydown',{key:'Escape',defaultPrevented:false});await Promise.resolve();assert.equal(f.played.length,count);
 f.send('keydown',{key:'Escape',defaultPrevented:true});await Promise.resolve();assert(f.played.at(-1).src.endsWith('click.mp3'));
 f.clock(5200);f.send('keydown',{target:f.q('skin'),key:'ArrowRight',defaultPrevented:true});await Promise.resolve();assert(f.played.at(-1).src.endsWith('click.mp3'));
 }finally{f.close()}
});


test('new desktop buttons remain audible inside pointer-transparent chrome and footers',()=>{
 const f=fixture();try{
  const layer=f.w.document.createElement('footer');layer.style.pointerEvents='none';
  layer.innerHTML='<button data-wg-action style="pointer-events:auto"><b>Play</b></button><button data-wg-back style="pointer-events:auto">Back</button><button data-sp-card="2" style="pointer-events:auto">Skin</button><button id="blocked-pointer">Blocked</button>';
  f.q('app').append(layer);
  for(const [selector,kind] of [['[data-wg-action]','play'],['[data-wg-back]','back'],['[data-sp-card]','page']]){
   f.clock(1000+f.played.length*200);const button=layer.querySelector(selector);
   f.send('click',{target:button.firstElementChild||button});
   assert(f.played.at(-1)?.src.endsWith('click.mp3'),selector+' emits '+kind);
  }
  const count=f.played.length;f.send('click',{target:layer.querySelector('#blocked-pointer')});assert.equal(f.played.length,count);
  f.send('pointerdown');f.send('pointerover',{target:layer.querySelector('[data-wg-action]'),pointerType:'mouse',relatedTarget:null});
  f.hoverTick();assert(f.played.at(-1).src.endsWith('hover.mp3'));
 }finally{f.close()}
});

test('trusted audio runs before online handlers consume persistent-action clicks',()=>{
 const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert(index.indexOf('src/cherrift_menu_audio.js')<index.indexOf('src/cherrift_online.js'));
 const f=fixture();try{f.w.UI.save.settings.soundEnabled=false;f.send('click');assert.equal(f.played.length,0)}finally{f.close()}
});


test('legacy action-specific cues are disabled and click aliases share a pool and throttle',()=>{
 const f=fixture();try{
  for(const kind of ['equip','sell','scrap','reward'])assert.equal(f.api.play(kind),false);
  assert.equal(f.played.length,0);
  assert(f.api.play('play'));assert.equal(f.api.play('slideLeft'),false);
  f.clock(1200);assert(f.api.play('back'));
  assert.equal(f.sounds.length,3);assert(f.played.every(cue=>cue.src.endsWith('click.mp3')));
 }finally{f.close()}
});


test('online responses do not play a second menu sound',async()=>{
 const f=fixture();try{
  let response={ok:true},current=true;const context={userId:'player'};
  f.w.CHERRIFT_AUTH={getState:()=>({mode:'discord',cloudReady:true,onlinePolicy:true}),
   captureAccount:()=>context,isCurrentAccount:()=>current,gameAction:async()=>{if(response instanceof Error)throw response;return response}};
  f.w.eval(readFileSync(new URL('../src/cherrift_online.js',import.meta.url),'utf8'));
  for(const op of ['equip','sell','dismantle','salvage_gear'])await f.w.CHERRIFT_ONLINE.perform(op);
  response={ok:true,rewards:[{kind:'coins',amount:1}]};await f.w.CHERRIFT_ONLINE.perform('claim_login');
  response=new Error('not_enough_coins');await f.w.CHERRIFT_ONLINE.perform('sell');
  response={ok:true,replayed:true};await f.w.CHERRIFT_ONLINE.perform('equip');
  f.w.CHERRIFT_AUTH.gameAction=async()=>{current=false;return {ok:true}};
  await f.w.CHERRIFT_ONLINE.perform('equip');assert.equal(f.played.length,0);
 }finally{f.close()}
});


test('skin, world and chapter arrows and cards use the actual slide direction',async()=>{
 const f=fixture();try{
  for(const attr of ['data-sp-step','data-wg-step','data-world-step','data-chapter-step','data-v093-world-step']){
   const b=f.w.document.createElement('button');f.q('app').append(b);
   for(const step of [-1,1]){b.setAttribute(attr,String(step));assert.equal(f.api.classifyControl(b),step<0?'slideLeft':'slideRight')}
   b.remove();
  }
  for(const attr of ['data-v093-skin','data-wg-card','data-wg-pick','data-world-index','data-chapter-index']){
   const group=f.w.document.createElement('nav');
   group.innerHTML=`<button ${attr}="0"></button><button ${attr}="1" aria-pressed="true"></button><button ${attr}="2"></button>`;f.q('app').append(group);
   assert.equal(f.api.classifyControl(group.children[0]),'slideLeft');
   assert.equal(f.api.classifyControl(group.children[1]),'click');
   assert.equal(f.api.classifyControl(group.children[2]),'slideRight');group.remove();
  }
  f.send('keydown',{target:f.q('skin'),key:'ArrowLeft',defaultPrevented:true});await Promise.resolve();
  assert(f.played.at(-1).src.endsWith('click.mp3'));
  f.clock(2000);f.api.slide(1);assert(f.played.at(-1).src.endsWith('click.mp3'));
  assert(Object.values(f.api.cues).every(cue=>!cue.src.includes('crystal-')));
 }finally{f.close()}
});
