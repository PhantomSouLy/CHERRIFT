import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../src/cherrift_battle_overlay.js',import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setTimeout(resolve,0));
function fixture(){
 const dom=new JSDOM('<canvas id="game"></canvas><main id="app"><section id="worldSelectorV0942" class="panel"></section><section id="chapterSelectorV0942" class="panel"></section><section id="pauseModal" class="modal"><div class="modal-card"><h2>PAUSE</h2><button id="resume"></button><button id="pauseSettings"></button><button id="pauseRetry"></button><button id="quit"></button></div></section><section id="settings" class="hidden"></section><section id="gameOver" class="hidden"><div class="modal-card"><h2>RUN COMPLETE</h2><div id="runResult"></div><button id="retry"></button><button id="toMenu"></button></div></section><section id="stageClearModal" class="hidden"><div class="modal-card"><h2 id="stageClearTitle"></h2><div class="stage-clear-summary"></div><div class="stage-clear-actions"><button id="nextStageBtn"></button><button id="replayStageBtn"></button><button id="stageClearToMenuBtn"></button></div></div></section></main>',{runScripts:'outside-only'});
 const w=dom.window,d=w.document,q=s=>d.querySelector(s),calls=[];
 const save={settings:{language:'en'},selectedStageId:'world_1_2',energy:20,coins:100,blossomGems:10,chests:{common:1},bag:{materials:{gearScrap:1}}};
 const game={mode:'paused',stage:{id:'world_1_1'},stageState:{},save,time:40,runCoins:0,runStatsV089:{damage:100},__runEscrowV0931:{currentStar:0,committed:JSON.parse(JSON.stringify(save))},async start(){calls.push('start:'+save.selectedStageId);this.mode='playing';return true;}};
 w.UI={game,save,fmt:()=> '00:40',quit(){calls.push('quit');game.mode='menu';q('#pauseModal').classList.add('hidden')},hideStageClear(){q('#stageClearModal').classList.add('hidden')}};
 w.CHERRIFT_V0931={rollbackUnsecured(){calls.push('rollback')}};
 w.eval(source);
 // Let JSDOM dispatch its real DOMContentLoaded event, exactly once.
 return {w,d,q,game,save,calls,close:async()=>{
   // Drain queued MutationObserver callbacks and the overlay's microtask sync
   // while the window and document are still alive.
   await flush();
   dom.window.close();
 }};
}
test('return to lobby requires confirmation and cancel retains paused run',async()=>{
 const f=fixture();try{await flush();f.q('#quit').click();assert.equal(f.q('#boConfirm').hidden,false);assert.deepEqual(f.calls,[]);f.q('[data-bo-cancel]').click();assert.equal(f.q('#boConfirm').hidden,true);assert.equal(f.game.mode,'paused');f.q('#quit').click();f.q('[data-bo-accept]').click();assert.deepEqual(f.calls,['quit']);}finally{await f.close();}
});
test('settings leaves pause visible and does not change run state',async()=>{
 const f=fixture();try{await flush();f.d.body.classList.add('ingame-settings-open');f.q('#settings').classList.remove('hidden');await flush();assert.equal(f.q('#pauseModal').classList.contains('hidden'),false);assert.equal(f.q('#pauseModal').inert,true);assert.equal(f.game.mode,'paused');f.d.body.classList.remove('ingame-settings-open');await flush();assert.equal(f.q('#pauseModal').inert,false);}finally{await f.close();}
});
test('pause retry confirms, rolls back and restarts the same stage',async()=>{
 const f=fixture();try{await flush();f.q('#pauseRetry').click();assert.deepEqual(f.calls,[]);f.q('[data-bo-accept]').click();await flush();assert.deepEqual(f.calls,['rollback','start:world_1_1']);assert.equal(f.game.mode,'playing');}finally{await f.close();}
});
test('victory cards use current run deltas and never mutate save; no combo or loadout',async()=>{
 const f=fixture();try{await flush();f.w.dispatchEvent(new f.w.Event('cherrift:run-enter'));f.save.coins+=23;f.save.blossomGems+=2;f.save.chests.common++;f.game.mode='stageclear';f.q('#pauseModal').classList.add('hidden');f.q('#stageClearModal').classList.remove('hidden');const before=JSON.stringify(f.save);await flush();const cards=f.q('#stageClearModal .bo-rewards').textContent;assert.match(cards,/Coin× 23/);assert.match(cards,/Bloom Gem× 2/);assert.match(cards,/Common Chest× 1/);assert.doesNotMatch(f.q('#stageClearModal').textContent,/combo|loadout/i);assert.equal(JSON.stringify(f.save),before);f.q('#replayStageBtn').click();await flush();assert.deepEqual(f.calls,['start:world_1_1']);}finally{await f.close();}
});
test('defeat uses committed rewards instead of uncommitted current save',async()=>{
 const f=fixture();try{await flush();f.w.dispatchEvent(new f.w.Event('cherrift:run-enter'));f.game.__runEscrowV0931.currentStar=1;f.game.__runEscrowV0931.committed.coins=112;f.save.coins=999;f.game.mode='gameover';f.q('#pauseModal').classList.add('hidden');f.q('#gameOver').classList.remove('hidden');await flush();assert.match(f.q('#gameOver .bo-rewards').textContent,/Coin× 12/);assert.match(f.q('#gameOver .bo-stars').textContent,/★☆☆/);assert.doesNotMatch(f.q('#gameOver').textContent,/combo|loadout/i);}finally{await f.close();}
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
  await flush();assert.equal(f.q('#pauseModal .bo-flower'),null);assert.equal(f.q('#resume').textContent,'Continue');
  f.save.settings.language='hu';f.w.CHERRIFT_BATTLE_OVERLAY.sync();await flush();
  assert.equal(f.q('#resume').textContent,'Folytatás');assert.equal(f.q('#pauseSettings').textContent,'Beállítások');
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
