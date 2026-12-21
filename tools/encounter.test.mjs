import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=name=>readFileSync(new URL('../src/cherrift_'+name+'.js',import.meta.url),'utf8');
const app=source('app');
function methods(start,end){
  const a=app.indexOf(start),b=app.indexOf(end,a);
  assert.ok(a>=0&&b>a);
  return app.slice(a,b);
}
function fixture(){
  const window={};
  const context=vm.createContext({window,UI:{toast(){}}});
  vm.runInContext(source('encounter'),context);
  const Native=vm.runInContext('(class Native {'+
    methods('  nearest(range=720)','  autoFire() {')+
    methods('  updateEnemies(dt) {','  gainXp(v) {')+
    '})',context);
  const g=Object.assign(new Native(),{stage:{id:'world_1_1',world:1,index:1,goalKills:120},
    stageState:{spawnTimer:.3},t:0,mode:'playing',zoom:1,camera:{x:0,y:0},w:960,h:540,kills:0,
    player:{x:0,y:0,hp:100,armor:0,r:16,pickup:95,level:1,xp:0},enemies:[],effects:[],pickups:[],
    save:{coins:0,keys:0},runCoins:0,gainXp(amount){this.player.xp+=amount;}});
  return {g,api:window.CHERRIFT_ENCOUNTER,context};
}
const enemy=(enemyType='pink_slime',x=90,y=0)=>({x,y,hp:40,maxHp:40,hit:0,r:20,speed:100,enemyType,phase:0,spec:{}});
test('wave layouts respect the rolled roster, arena camera, counts and stats',()=>{
  for(const [index,type] of ['surround','rush','heavy','mixed','elite'].entries()){
    const {g,api}=fixture();
    g.stage.index=index+1;
    g.enemies=Array.from({length:8},(_,i)=>enemy(i?'shadow_bat':'red_rock_golem'));
    g.enemies[0].r=33;
    if(type==='elite')g.enemies[1].eliteV088=true;
    const stats=()=>g.enemies.map(({x,y,rushUntil,...rest})=>rest);
    const before=stats();
    api.formation(g,0,true);
    assert.deepEqual(stats(),before);
    assert.equal(g.stageState.wave,type);
    assert.ok(g.stageState.spawnTimer>.3);
    assert.ok(api.title(g,true));
    for(const e of g.enemies)assert.equal(api.view(g,e,70),false);
  }
});
test('slime, snake and spider commit to their warning direction, and stun freezes progress',()=>{
  for(const type of ['slime','sand_snake','spider']){
    const {g}=fixture(),e=enemy(type,85);
    g.enemies=[e];g.updateEnemies(.02);
    assert.ok(e.actionE);
    g.player.y=230;e.fairyStunnedUntil=1;
    g.updateEnemies(.05);
    assert.equal(e.actionE.age,0);
    g.t=2;
    const strike=e.actionE.wind+e.actionE.active;
    for(let i=0;i<Math.ceil(strike/.05);i++)g.updateEnemies(.05);
    assert.equal(e.y,0);assert.ok(e.x<18);
    assert.equal(g.player.hp,100);
  }
});
test('area strike is escapable, respects invulnerability, and cannot damage during charge',()=>{
  for(const type of ['red_rock_golem','ancient_guardian']){
    const {g}=fixture();
    const e=enemy(type,70);
    g.enemies=[e];g.updateEnemies(.02);
    for(let i=0;i<12;i++)g.updateEnemies(.05);
    assert.equal(g.player.hp,100);
    g.player.invuln=1;
    for(let i=0;i<6;i++)g.updateEnemies(.05);
    assert.equal(g.player.hp,100);
    g.player.invuln=0;g.updateEnemies(.02);
    assert.ok(g.player.hp<100);
    const after=g.player.hp;
    g.player.x=300;g.updateEnemies(.02);
    assert.equal(g.player.hp,after);
  }
});
test('ranged wind-up locks its aim and only emits one live shot per cooldown',()=>{
  const {g,context}=fixture();
  context.proto=Object.getPrototypeOf(g);
  vm.runInContext('const oldUpdateEnemies=proto.updateEnemies;'+methods('proto.updateEnemies = function updateEnemiesV041e','const oldUpdate = proto.update;'),context);
  const e=enemy('angry_mushroom',230);
  e.spec.ranged=true;e.shootTimer=0;g.enemies=[e];g.updateEnemies(.02);
  assert.equal(g.effects.length,0);
  const ux=e.aimE.ux;
  g.player.y=180;
  for(let i=0;i<15;i++)g.updateEnemies(.04);
  assert.equal(g.effects.filter(o=>o.type==='enemyProjectile').length,1);
  assert.equal(g.effects[0].vx,ux*260);
  assert.equal(e.aimE,null);
});
test('ground movement steers around a solid and separates coincident units',()=>{
  const {g}=fixture();
  g.__cherriftCleanSolidObjects=[{x:100,y:0,rx:22,ry:27}];
  const a=enemy('angry_ent',180),b=enemy('angry_ent',180);
  g.enemies=[a,b];g.updateEnemies(.025);
  assert.notEqual(a.x,b.x);
  for(let i=0;i<115;i++){
    g.updateEnemies(.025);
    assert.ok(((a.x-100)/22)**2+(a.y/27)**2>=1);
  }
  assert.ok(a.x<60);
});
test('offscreen recovery requires a genuine stall and never relocates a visible enemy',()=>{
  const {g,api}=fixture();
  g.w=1800;
  const e=enemy('slime',680);
  g.enemies=[e];api.recover(g);g.t=4;api.recover(g);
  assert.equal(e.x,680);
  e.x=1200;api.recover(g);g.t=8;e.x=1100;api.recover(g);
  assert.equal(e.x,1100);
  g.t=12;api.recover(g);
  assert.notEqual(e.x,1100);
  assert.equal(api.view(g,e,70),false);
});

test('XP stacks conserve value. The final sweep only takes reachable loot, exactly once',()=>{
  const {g,api}=fixture();
  g.pickups=Array.from({length:45},(_,i)=>({type:'xp',x:200+i%8,y:4,value:3,r:10}));
  g.pickups.push({type:'key',x:33,y:20,value:1,r:8},{type:'coin',x:72,y:0,value:1,r:8},{type:'xp',x:85,y:0,value:7,r:13});
  api.gather(g);
  assert.equal(g.pickups.length,4);
  assert.equal(g.pickups[0].value,135);
  g.kills=120;
  api.finish(g);api.finish(g);
  assert.deepEqual([g.player.xp,g.save.keys,g.save.coins,g.pickups.length],[7,1,1,1]);
  assert.equal(g.pickups[0].value,135);
});
test('magnet curves inward, respects a reduced motion preset and preserves total XP',()=>{
  const {g,api,context}=fixture();
  const o={type:'xp',value:5,x:86,y:0,r:8};
  g.pickups.push(o);
  api.attract(g,o,86,.02);
  assert.ok(o.x<86&&o.y!==0);
  for(let i=0;i<20;i++)g.updatePickups(.016);
  assert.equal(g.player.xp,5);
  assert.equal(g.pickups.length,0);
  context.window.CHERRIFT_ENCOUNTER_ART={quiet:()=>true};
  const reduced={type:'xp',x:86,y:0};
  api.attract(g,reduced,86,.02);
  assert.equal(reduced.y,0);
});
test('large elite packs rotate formats and overlapping casters wait their turn',()=>{
  const {g,api}=fixture();
  g.enemies=[enemy('ancient_guardian',120),enemy('ancient_guardian',150)];
  g.enemies[0].eliteV088=true;
  api.formation(g,0,true);
  assert.equal(g.stageState.wave,'elite');
  api.formation(g,0,true);
  assert.notEqual(g.stageState.wave,'elite');
  g.enemies.forEach((e,i)=>{e.x=120+30*i;e.y=0;});
  g.updateEnemies(.02);
  assert.equal(g.enemies.filter(e=>e.actionE).length,1);
});
test('short turns preserve speed, while stops and reversals remain immediate',()=>{
  const {g,api}=fixture();
  api.steer(g,{x:1,y:0},.016);
  const a=api.steer(g,{x:0,y:1},.016);
  assert.ok(a.x>0&&a.y>0&&Math.abs(Math.hypot(a.x,a.y)-1)<1e-8);
  assert.equal(api.steer(g,{x:-1,y:0},.016).x,-1);
  assert.equal(api.steer(g,{x:0,y:0},.016).x,0);
});
test('retargeting rejects dead or out of range enemies, and limits near ties',()=>{
  const {g}=fixture();
  const a=enemy('bat',144),b=enemy('bat',145);
  g.enemies=[a,b];assert.equal(g.nearest(),a);
  b.x=142;assert.equal(g.nearest(),a);
  assert.equal(g.nearest(143),b);
  b.dead=true;assert.equal(g.nearest(),a);
  assert.equal(g.nearest(110),null);
});
test('bosses and training dummies are not repurposed as wave actors',()=>{
  const {g,api}=fixture();
  const boss={...enemy(),isBoss:true};
  assert.equal(api.advance(g,boss,.05,30,0,30),null);
  g.stage.training=true;
  const dummy=enemy();g.enemies=[dummy];
  api.formation(g,0,true);
  assert.equal(api.advance(g,dummy,.05,30,0,30),null);
  assert.equal(g.stageState.wave,undefined);
});

