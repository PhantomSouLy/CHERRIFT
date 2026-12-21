import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_battle_overlay.js',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setTimeout(resolve,0));
function fixture(){
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const dom=new JSDOM(html,{runScripts:'outside-only'});
 const w=dom.window,d=w.document,q=s=>d.querySelector(s),calls=[];
 const save={settings:{language:'en'},selectedStageId:'world_1_2',energy:20,coins:100,blossomGems:10,chests:{common:1},bag:{materials:{gearScrap:1}}};
 const game={mode:'paused',stage:{id:'world_1_1',world:1,index:1,title:'Blooming Meadow',firstClearReward:{coins:5}},stageState:{},save,time:40,runCoins:0,runStatsV089:{damage:100},__runEscrowV0931:{currentStar:0,committed:JSON.parse(JSON.stringify(save))},async start(){calls.push('start:'+save.selectedStageId);this.mode='playing';return true;}};
 w.UI={game,save,fmt:()=> '00:40',quit(){calls.push('quit');game.mode='menu';q('#pauseModal').classList.add('hidden')},hideStageClear(){q('#stageClearModal').classList.add('hidden')}};
 for(const selector of ['worldSelectorV0942','chapterSelectorV0942']){
  if(!q('#'+selector))q('#app').insertAdjacentHTML('beforeend','<section id="'+selector+'"></section>');
 }
 q('#pauseModal').classList.remove('hidden');
 let clock=0;
 Object.defineProperty(w.performance,'now',{value:()=>clock});
 const advance=()=>{clock+=1200;};
 const definitions=[
  ['currency:coins','Coin','Common',s=>s.coins],
  ['currency:bloomGems','Bloom Gem','Rare',s=>s.blossomGems],
  ['chest:common','Common Chest','Common',s=>s.chests?.common],
  ['chest:legendary','Legendary Chest','Legendary',s=>s.chests?.legendary]
 ];
 w.CHERRIFT_OBTAINED={
  snapshot:save=>Object.fromEntries(definitions.map(([key,,,count])=>[key,count(save)||0])),
  collect:(before,after)=>definitions.flatMap(([key,name,rarity])=>{
   const amount=(after?.[key]||0)-(before?.[key]||0);
   return amount>0?[{key,name,rarity,amount}]:[];
  })
 };
 w.CHERRIFT_V0931={rollbackUnsecured(){calls.push('rollback')}};
 w.eval(source);
 // Let JSDOM dispatch its real DOMContentLoaded event, exactly once.
 return {w,d,q,game,save,calls,advance,close:async()=>{
   // Drain queued MutationObserver callbacks and the overlay's microtask sync
   // while the window and document are still alive.
   await flush();
   dom.window.close();
 }};
}
test('return to lobby requires confirmation and cancel retains paused run',async()=>{
 const f=fixture();try{await flush();f.q('#quit').click();assert.equal(f.q('#boConfirm').hidden,false);assert.deepEqual(f.calls,[]);f.q('[data-bo-cancel]').click();assert.equal(f.q('#boConfirm').hidden,true);assert.equal(f.game.mode,'paused');f.q('#quit').click();f.q('[data-bo-accept]').click();assert.deepEqual(f.calls,['quit']);}finally{await f.close();}
});
for(const [mode,modal,button] of [['stageclear','stageClearModal','replayStageBtn'],['gameover','gameOver','retry']]){
 test(mode+' releases modal input on retry and supports Escape with confirmation',async()=>{
  const f=fixture();
  try{
   const proto=f.w.HTMLDialogElement.prototype;
   proto.showModal=function(){this.open=true;};
   proto.close=function(){this.open=false;};
   await flush();
   f.q('#pauseModal').classList.add('hidden');
   const panel=f.q('#'+modal);
   panel.inert=true;
   f.game.mode=mode;
   const api=f.w.CHERRIFT_BATTLE_OVERLAY;
   api.showIntro(mode==='stageclear');f.advance();
   api.showResult(f.game,mode==='stageclear');await flush();
   assert.equal(panel.open,true);
   assert.equal(panel.inert,false);
   const escape=()=>f.w.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape'}));
   escape();assert.equal(f.q('#boConfirm').open,true);
   escape();assert.equal(f.q('#boConfirm').open,false);
   assert.equal(panel.inert,false);
   f.q('#'+button).click();await flush();
   assert.equal(panel.open,false);
   assert.deepEqual(f.calls,['start:world_1_1']);
  }finally{await f.close();}
 });
}
test('settings leaves pause visible and does not change run state',async()=>{
 const f=fixture();try{await flush();f.d.body.classList.add('ingame-settings-open');f.q('#settings').classList.remove('hidden');await flush();assert.equal(f.q('#pauseModal').classList.contains('hidden'),false);assert.equal(f.q('#pauseModal').inert,true);assert.equal(f.game.mode,'paused');f.d.body.classList.remove('ingame-settings-open');await flush();assert.equal(f.q('#pauseModal').inert,false);}finally{await f.close();}
});
test('pause retry confirms, rolls back and restarts the same stage',async()=>{
 const f=fixture();try{await flush();f.q('#pauseRetry').click();assert.deepEqual(f.calls,[]);f.q('[data-bo-accept]').click();await flush();assert.deepEqual(f.calls,['rollback','start:world_1_1']);assert.equal(f.game.mode,'playing');}finally{await f.close();}
});
test('victory waits for the server receipt and splits first rewards without duplicating them',async()=>{
 const f=fixture();try{
  await flush();
  const api=f.w.CHERRIFT_BATTLE_OVERLAY;
  f.w.dispatchEvent(new f.w.Event('cherrift:run-enter'));
  f.game.mode='stageclear';
  f.q('#pauseModal').classList.add('hidden');
  let settle;
  f.game.__cherriftBattleReceipt={stageState:f.game.stageState,promise:new Promise(resolve=>{settle=resolve;})};
  api.showIntro(true);
  assert.equal(f.q('#battleResultIntro').textContent,'Victory');
  assert.equal(f.q('#battleResultIntro').hidden,false);
  f.advance();
  api.showResult(f.game,true);
  await flush();
  assert.equal(f.q('#stageClearModal').classList.contains('hidden'),true);
  const items=[
   {key:'chest:common',name:'Common Chest',rarity:'Common',amount:1},
   {key:'currency:coins',name:'Coin',rarity:'Common',amount:23},
   {key:'chest:legendary',name:'Legendary Chest',rarity:'Legendary',amount:2},
   {key:'currency:bloomGems',name:'Bloom Gem',rarity:'Rare',amount:2},
   ...Array.from({length:7},(_,i)=>({key:'gear:'+i,name:'Gear '+i,rarity:'Epic',amount:1}))
  ];
  const before=JSON.stringify(f.save);
  settle({items,xp:90,firstClear:true,stars:3,confirmed:true});
  await flush();
  const [main,first]=f.d.querySelectorAll('#stageClearModal .bo-rewards');
  const names=[...main.querySelectorAll('.bo-reward-name')].map(n=>n.textContent);
  assert.deepEqual(names.slice(0,3),['Coin','XP','Legendary Chest']);
  assert.deepEqual(names.slice(-2),['Bloom Gem','Common Chest']);
  assert.equal(main.dataset.density,'dense');
  assert.deepEqual([...main.querySelectorAll('.bo-reward-count')].slice(0,2).map(n=>n.textContent),['× 18','× 90']);
  assert.equal(first.textContent.replace('◇',''),'Coin× 5');
  assert.equal(f.q('#battleResultIntro').hidden,true);
  assert.equal(f.q('#stageClearModal .bo-result-meta').textContent,'Game ModeRift ExploreWorld / Chapter1 · 1 · Blooming Meadow');
  assert.equal(f.q('#stageClearModal .bo-actions').children.length,2);
  assert.equal(JSON.stringify(f.save),before);
  f.q('#replayStageBtn').click();
  await flush();
  assert.deepEqual(f.calls,['start:world_1_1']);
 }finally{await f.close();}
});
test('defeat shows confirmed checkpoint loot and numeric stats including zero',async()=>{
 const f=fixture();try{
  await flush();
  const api=f.w.CHERRIFT_BATTLE_OVERLAY;
  f.w.dispatchEvent(new f.w.Event('cherrift:run-enter'));
  f.game.__runEscrowV0931.currentStar=1;
  f.game.__runEscrowV0931.committed.coins=112;
  f.save.coins=999;
  f.game.mode='gameover';
  f.q('#pauseModal').classList.add('hidden');
  api.showResult(f.game,false);
  assert.equal(f.q('#battleResultIntro').textContent,'Defeat');
  f.advance();
  await flush();
  assert.match(f.q('#gameOver .bo-rewards').textContent,/Coin× 12/);
  assert.equal(f.d.querySelectorAll('#gameOver .bo-rewards').length,1);
  assert.equal(f.q('#gameOver .bo-stars').textContent,'★☆☆');
  assert.match(f.q('#gameOver .bo-scroll').textContent,/Kills0Damage100Bosses Killed0/);
 }finally{await f.close();}
});
test('online settlement sends the result panel server rewards and consumes the duplicate popup',async()=>{
 const f=fixture();try{
  await flush();
  const api=f.w.CHERRIFT_BATTLE_OVERLAY;
  const actions=[];
  const ticket={id:'run-one',stageId:f.game.stage.id,star:0,ended:false};
  const serverStart={coins:100,account:{totalXp:10},chests:{common:1},security:{online:{run:ticket}}};
  const serverEnd={
   ...serverStart,coins:140,account:{totalXp:35},chests:{common:2},
   firstClearClaimed:{[f.game.stage.id]:true},
   security:{online:{run:{...ticket,star:3,ended:true}}}
  };
  let settle;
  f.w.CHERRIFT_AUTH={
   getState:()=>({mode:'discord',cloudReady:true,onlinePolicy:true}),
   captureAccount:()=>({userId:'player'}),
   isCurrentAccount:context=>context?.userId==='player',
   gameAction(operation){
    actions.push(operation);
    if(operation==='start_run')return {save_data:serverStart};
    if(operation==='end_run')return new Promise(resolve=>{settle=()=>resolve({save_data:serverEnd});});
    assert.fail(operation);
   }
  };
  let popups=0;
  f.w.CHERRIFT_OBTAINED.show=()=>{popups++;return true;};
  f.w.CherriftStorage={save(){}};
  f.w.CherriftGame=class {
   async start(){this.mode='playing';return true;}
   getSelectedStage(){return this.stage;}
   stageClear(){this.mode='stageclear';api.showResult(this,true);}
  };
  delete f.game.start;
  Object.setPrototypeOf(f.game,f.w.CherriftGame.prototype);
  f.w.eval(readFileSync(new URL('../src/cherrift_online.js',import.meta.url),'utf8'));
  f.w.dispatchEvent(new f.w.Event('cherrift:runtime-clean-ready'));
  await f.game.start();
  f.q('#pauseModal').classList.add('hidden');
  f.save.coins=9999;
  f.game.stageClear();
  f.advance();
  await flush();
  assert.deepEqual(actions,['start_run','end_run']);
  assert.equal(f.q('#stageClearModal').classList.contains('hidden'),true);
  settle();
  await flush();
  assert.match(f.q('#stageClearModal .bo-rewards').textContent,/Coin× 35XP× 25/);
  assert.match(f.d.querySelectorAll('#stageClearModal .bo-rewards')[1].textContent,/Coin× 5/);
  assert.equal(popups,0);
 }finally{await f.close();}
});
test('slow settlement leaves lobby available and late rewards preserve confirmation',async()=>{
 const f=fixture();try{
  await flush();
  const proto=f.w.HTMLDialogElement.prototype;
  proto.showModal=function(){this.open=true;};
  proto.close=function(){this.open=false;};
  const later=f.w.setTimeout.bind(f.w);
  f.w.setTimeout=(fn,ms,...rest)=>later(fn,ms===8000?0:ms,...rest);
  f.game.mode='stageclear';
  f.q('#pauseModal').classList.add('hidden');
  let settle;
  f.game.__cherriftBattleReceipt={stageState:f.game.stageState,promise:new Promise(resolve=>settle=resolve)};
  const api=f.w.CHERRIFT_BATTLE_OVERLAY;
  api.showIntro(true);f.advance();api.showResult(f.game,true);
  await flush();await flush();
  assert.equal(f.q('#stageClearModal').open,true);
  assert.equal(f.q('#replayStageBtn').disabled,true);
  assert.match(f.q('.bo-result-status').textContent,/pending/);
  f.q('#stageClearToMenuBtn').click();
  settle({items:[],stars:3,xp:75,confirmed:true});
  await flush();
  assert.equal(f.q('#replayStageBtn').disabled,false);
  assert.equal(f.q('#boConfirm').open,true);
  assert.equal(f.q('#stageClearModal').inert,true);
  assert.equal(f.q('.bo-result-status'),null);
  assert.match(f.q('#stageClearModal').textContent,/75/);
  f.q('[data-bo-cancel]').click();
  assert.equal(f.q('#stageClearModal').inert,false);
 }finally{await f.close();}
});
test('retry is exclusive and recovers after a refused start',async()=>{
 const f=fixture();try{
  await flush();let finish,starts=0;
  f.game.mode='gameover';
  f.q('#pauseModal').classList.add('hidden');
  f.q('#gameOver').classList.remove('hidden');
  f.game.start=()=>{starts++;return new Promise(resolve=>finish=resolve)};
  f.q('#retry').click();f.q('#retry').click();f.q('#toMenu').click();
  assert.equal(starts,1);assert.equal(f.q('#toMenu').disabled,true);
  finish(false);await flush();
  assert.equal(f.q('#retry').disabled,false);assert.equal(f.q('#toMenu').disabled,false);
  assert.ok(!f.q('#gameOver').classList.contains('hidden'));
 }finally{await f.close();}
});
test('a late result cannot reopen the panel after the run exits',async()=>{
 const f=fixture();try{
  await flush();
  const api=f.w.CHERRIFT_BATTLE_OVERLAY;
  f.game.mode='gameover';
  let settle;
  f.game.__cherriftBattleReceipt={stageState:f.game.stageState,promise:new Promise(resolve=>{settle=resolve;})};
  api.showResult(f.game,false);
  await flush();
  f.game.mode='menu';
  f.w.dispatchEvent(new f.w.Event('cherrift:run-exit'));
  settle({items:[],stars:0,xp:0,confirmed:true});
  await flush();
  assert.equal(f.q('#battleResultIntro').hidden,true);
  assert.equal(f.q('#gameOver').classList.contains('hidden'),true);
 }finally{await f.close();}
});

test('battle backdrop excludes stale world and chapter routes through pause, settings and results',async()=>{
 const f=fixture();try{
  await flush();
  const selectors=['#worldSelectorV0942','#chapterSelectorV0942'];
  assert(selectors.every(s=>f.q(s).classList.contains('hidden')));
  const canvas=f.q('#game');
  for(const mode of ['playing','paused','level','stageclear','gameover']){
   f.game.mode=mode;
   for(const s of selectors)f.q(s).classList.remove('hidden');
   f.w.CHERRIFT_BATTLE_OVERLAY.sync();await flush();
   assert(selectors.every(s=>f.q(s).classList.contains('hidden')),mode);
   assert.equal(f.q('#game'),canvas);
  }
  f.game.mode='menu';f.q('#pauseModal').classList.add('hidden');
  f.q('#worldSelectorV0942').classList.remove('hidden');
  f.w.CHERRIFT_BATTLE_OVERLAY.sync();await flush();
  assert.equal(f.q('#worldSelectorV0942').classList.contains('hidden'),false);
 }finally{await f.close();}
});
test('battle blur isolates selector routes and preserves the actual canvas',()=>{
 const css=readFileSync(new URL('../assets/cherrift_battle_overlay.css',import.meta.url),'utf8');
 assert.match(css,/#app > :is\(#worldSelectorV0942,#chapterSelectorV0942,#worlds,#worldsV094\)/);
 assert.match(css,/#game\{\s*display:block!important;visibility:visible!important;opacity:1!important/);
 assert.match(css,/backdrop-filter:blur\(/);
});

test('pause is undecorated at the corners and resume text has no icon in either language',async()=>{
 const f=fixture();try{
  await flush();assert.equal(f.q('#pauseModal .bo-flower'),null);assert.equal(f.q('#resume').textContent,'Resume');
  f.save.settings.language='hu';f.w.CHERRIFT_BATTLE_OVERLAY.sync();await flush();
  assert.equal(f.q('#resume').textContent,'Vissza a játékba');assert.equal(f.q('#pauseSettings').textContent,'Beállítások');
 }finally{await f.close();}
});
test('retry and lobby confirmation headings are outside the ornate panel',async()=>{
 const f=fixture();try{
  await flush();for(const [selector,title] of [['#pauseRetry','RETRY STAGE?'],['#quit','RETURN TO LOBBY?']]){
   f.q(selector).click();const heading=f.q('#boConfirmTitle'),card=f.q('#boConfirm .bo-confirm-card');
   assert.equal(heading.textContent,title);assert.equal(heading.nextElementSibling,card);assert.equal(card.contains(heading),false);
   f.q('[data-bo-cancel]').click();assert.equal(f.game.mode,'paused');
  }
 }finally{await f.close();}
});
test('settings centers over the live backdrop instead of shifting pause left',()=>{
 const css=readFileSync(new URL('../assets/cherrift_battle_overlay.css',import.meta.url),'utf8');
 assert.match(css,/ingame-settings-open #app>#pauseModal\.battle-overlay>\.modal-card\{visibility:hidden!important/);
 assert.doesNotMatch(css,/translate[XY]\(-(?:27|30|28)v[wh]/);
 assert.match(css,/inset:0!important;width:min\(78vw,1100px\)!important;height:min\(84dvh,780px\)!important/);
 assert.match(css,/\.cs-tab-label\{[\s\S]*?text-overflow:clip!important/);
});
