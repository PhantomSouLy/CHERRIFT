import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const flush=()=>new Promise(resolve=>setTimeout(resolve,0));

function setup(t,overlay=false) {
  const dom=new JSDOM(read('index.html'),{runScripts:'outside-only'});
  const w=dom.window,d=w.document,q=s=>d.querySelector(s);
  t.after(async()=>{await flush();dom.window.close();});
  const save={settings:{language:'hu'},selectedStageId:'world_1_1',inventory:[],keys:0};
  const stage={id:'world_1_1',world:1,index:1,title:'Blooming Meadow',goalKills:120};
  const g={mode:'playing',player:{level:1,damage:20},stage,stageState:{},time:17,kills:0,input:{skillQueued:false},save};
  let now=0;
  Object.defineProperty(w.performance,'now',{value:()=>now});
  w.UI={game:g,save,fmt:()=> '00:17'};
  w.eval(read('src/cherrift_run_scene.js'));
  if(overlay)w.eval(read('src/cherrift_battle_overlay.js'));
  return {w,d,q,g,scene:w.CHERRIFT_RUN_SCENE,advance:()=>{now+=1500;}};
}

test('arrival draws the actual player only on emergence, holds time and releases on skip or timeout',t=>{
  const {w,g,scene,q}=setup(t);
  scene.begin(g);
  assert.match(q('.rs-heading').textContent,/Blooming Meadow/);
  assert.match(q('.rs-goal').textContent,/120/);
  let drew=0;
  g.drawPlayer=()=>drew++;
  assert.equal(scene.hold(g,100),true);
  assert.equal(scene.emergence(g),0);
  assert.equal(scene.drawCherry(g,{},g.player),true);
  assert.equal(drew,0);
  assert.equal(scene.hold(g,860),true);
  assert.ok(scene.emergence(g)>0 && scene.emergence(g)<1);
  scene.drawCherry(g,{save(){},restore(){},translate(){},scale(){}},g.player);
  assert.equal(drew,1);
  assert.equal(g.time,17);
  g.input.skillQueued=true;
  w.dispatchEvent(new w.KeyboardEvent('keydown',{key:' '}));
  assert.equal(g.input.skillQueued,false);
  assert.equal(scene.hold(g,960),false);
  assert.equal(scene.emergence(g),1);
  assert.equal(q('.rs-scene'),null);
  scene.begin(g);
  assert.equal(scene.hold(g,1901),false);
  assert.equal(scene.arriving(g),false);
});

test('static arrival, pause interruption and opt-in countdown are bound to a single run',t=>{
  const {g,q,scene}=setup(t);
  g.save.settings.reducedMotion=true;
  scene.begin(g);
  assert.ok(q('.rs-static'));
  g.mode='paused';
  assert.equal(scene.hold(g,500),false);
  scene.pause(g,q('#pauseModal'));
  g.mode='playing';
  scene.resume(g);
  assert.equal(q('.rs-count'),null);
  assert.equal(q('#pauseModal input'),null);
  const control=q('#settings').ownerDocument.createElement('input');
  control.id='resumeCountdown';control.type='checkbox';
  q('#settings').append(control);
  control.click();
  scene.resume(g);
  for(const [ms,n] of [[0,'3'],[1100,'2'],[2200,'1'],[3100,'Rajta!']]){
    assert.equal(scene.hold(g,ms),true);
    assert.equal(q('.rs-count').textContent,n);
  }
  assert.equal(scene.hold(g,3400),false);
  scene.begin(g);
  g.stageState={};
  assert.equal(scene.hold(g,500),false);
  assert.equal(q('.rs-scene'),null);
});

test('pause lists learned skills below the controls in category order with accessible descriptions',t=>{
  const {w,g,scene,q,d}=setup(t);
  w.CHERRIFT_GENERAL_SKILLS={definitions:{second_chance:{max:1}}};
  w.CHERRIFT_UI={hint(node,text){node.dataset.cuTip=text;}};
  for(const name of ['hud','skill_selection'])w.eval(read('src/cherrift_'+name+'.js'));
  const up={id:'damage_core',name:'Bloom Force',desc:'+15% damage'};
  for(const skill of [
    {id:'elemental_blaze_fireball',elementalSkill:'blaze_fireball',name:'Fireball',desc:'Launch a fireball'},
    {id:'second_chance',name:'Second Chance',desc:'Revive once'},up,up
  ])w.CHERRIFT_HUD.learn(g,skill);
  scene.pause(g,q('#pauseModal'));
  assert.ok(q('#quit + .rs-build'));
  assert.deepEqual([...d.querySelectorAll('.rs-group strong')].map(n=>n.textContent),['Passzív','Egyedi','Elemi']);
  assert.equal(q('.rs-passive b').textContent,'2');
  assert.match(q('.rs-unique .rs-badge').dataset.cuTip,/Revive once/);
  assert.match(q('.rs-elemental .rs-badge').dataset.cuTip,/Fireball/);
  g.player={level:1};
  scene.pause(g,q('#pauseModal'));
  assert.equal(q('.rs-build'),null);
});

test('pickup bursts merge, preserve native alerts, respect the cap, and clear on exit',t=>{
  const {g,w,scene,q,d}=setup(t);
  scene.track(g);
  g.runCoins=3;scene.track(g);
  g.runCoins=9;scene.track(g);
  assert.equal(q('.rs-coins').textContent,'+9 érme');
  assert.equal(scene.pickup('Inventory full'),false);
  assert.equal(scene.pickup('+3 HP'),true);
  g.save.keys++;g.player.soulShield=4;scene.track(g);
  assert.equal(d.querySelectorAll('.rs-note').length,3);
  w.dispatchEvent(new w.Event('cherrift:run-exit'));
  assert.equal(q('.rs-feed'),null);
});

test('defeat uses secured progress and the timed first star, without displaying a next stage',async t=>{
  const {g,w,q,advance}=setup(t,true);
  await flush();
  g.mode='gameover';
  w.CHERRIFT_BATTLE_OVERLAY.showResult(g,false);
  advance();await flush();
  assert.match(q('.rs-record').textContent,/43 mp/);
  assert.equal(q('#rsNext'),null);
});

for(const [confirmed,unlocked] of [[true,true],[false,true],[true,false]]){
  test('next stage requires both receipt and unlock '+[confirmed,unlocked],async t=>{
    const {g,w,d,q,advance}=setup(t,true);
    await flush();
    const next={id:'world_1_2',world:1,index:2,title:'Petal Trail'};
    w.CHERRIFT_V040={stages:[g.stage,next]};
    w.CHERRIFT_PREBETA={isStageUnlocked:()=>unlocked};
    g.mode='stageclear';
    const items=['a','b','c'].map(key=>({key:'gear:'+key,name:'Boots',amount:1}));
    g.save.inventory=['a','b','c'].map(id=>({id,def:id==='b'?7:9}));
    g.__cherriftBattleReceipt={stageState:g.stageState,promise:Promise.resolve({items,confirmed,stars:3,xp:5})};
    w.CHERRIFT_BATTLE_OVERLAY.showResult(g,true);
    advance();await flush();
    assert.equal(d.querySelectorAll('.bo-reward').length,4);
    assert.equal(!!q('#rsNext'),confirmed&&unlocked);
    if(!q('#rsNext'))return;
    let selected;
    g.start=async()=>{selected=g.save.selectedStageId;return false;};
    q('#rsNext').click();await flush();
    assert.equal(selected,next.id);
    assert.equal(g.save.selectedStageId,g.stage.id);
    assert.equal(q('#rsNext').disabled,false);
  });
}

