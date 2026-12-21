import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const source = name => readFileSync(new URL("../src/cherrift_"+name+".js",import.meta.url),"utf8");
const app=source("app"), beta=source("prebeta");
function section(start,end,src=app){
  const i=src.indexOf(start),j=src.indexOf(end,i);
  assert.ok(i>=0 && j>i,start);
  return src.slice(i,j);
}
function fixture(){
  const proto={
    updateEnemies(){},
    damageEnemy(e,n){e.hp-=n;this.effects.push({type:"damageText",t:0,value:Math.ceil(n)});},
    spawnEnemy(){this.enemies.push({hp:100,maxHp:100,speed:40,xp:4});return true;}
  };
  const context=vm.createContext({
    proto,window:{},playCue(){},stageWorld:s=>s.world,stageIndex:()=>1,
    B:{worlds:{1:{hp:1,damage:1,speed:1},2:{hp:1,damage:1.35,speed:1}}},
    NINJA_POISON_SECONDS:10,Math:Object.assign(Object.create(Math),{random:()=>0})
  });
  const run=code=>vm.runInContext("{"+code+"}",context);
  run("const oldUpdateEnemies=proto.updateEnemies;"+section("proto.updateEnemies = function updateEnemiesV041e","const oldUpdate = proto.update;"));
  run("const oldUpdateEnemies=proto.updateEnemies;"+section("proto.updateEnemies = function updateEnemiesV0553","const oldDrawBullet = proto.drawBullet;"));
  run("const damageEnemy=proto.damageEnemy;"+section("proto.damageEnemy=function damageEnemyV082","const stageClear=proto.stageClear;"));
  run(section("const debris = new Set(","const previousUpdate = proto.update;"));
  run("const previousDamageEnemy=proto.damageEnemy;"+section("proto.damageEnemy = function damageEnemyV085","const previousSkill = proto.skill;"));
  run("const previousSpawnEnemy=proto.spawnEnemy;"+section("proto.spawnEnemy=function spawnEnemyV088","const previousDamageEnemy=proto.damageEnemy;"));
  run(section("const spawn=proto.spawnEnemy; if(spawn)","const stageClear=proto.stageClear;",beta));
  return Object.assign(Object.create(proto),{player:{hp:100,r:18,x:0,y:0,damage:20},stage:{world:1},
    effects:[],enemies:[],t:0,mode:"playing",__v082Bonuses:{eliteDamage:.12},runStatsV089:{criticals:0}});
}
const shot=x=>({type:"enemyProjectile",x,y:0,vx:260,vy:0,t:0,life:3.2,dmg:10});
test("one projectile step and one ranged cooldown tick per frame",()=>{
  assert.equal((app.match(/fx\.x \+= fx\.vx \* dt/g)||[]).length,1);
  for(const fps of [30,60,120]){
    const g=fixture(),fx=shot(-420);
    g.effects.push(fx);
    g.enemies.push({x:420,y:0,shootTimer:2.4,spec:{ranged:true}});
    for(let i=0;i<fps/2;i++)g.updateEnemies(1/fps);
    assert.ok(Math.abs(fx.x+290)<1e-8);
    assert.ok(Math.abs(g.enemies[0].shootTimer-1.9)<1e-8);
  }
});
test("Soul Shield absorbs scaled projectiles and breaks on a larger boss hit",()=>{
  const g=fixture();
  g.stage.world=2;
  g.player.soulShield=15;
  g.effects.push(shot(-4));
  g.updateEnemies(1/60);
  assert.equal(g.player.hp,100);
  assert.equal(g.player.soulShield,1.5);
  g.stage.world=1;
  g.player.invuln=0;
  g.player.soulShield=15;
  g.enemies.push({isBoss:true,hp:100,maxHp:100,x:90,y:0,spec:{},__bossTelegraphV088:.01});
  g.updateEnemies(1/60);
  assert.equal(g.player.hp,91);
  assert.equal(g.player.soulShield,0);
  assert.ok(g.effects.some(f=>f.broken));
});
test("one elite multiplier, effective elite perk, distinct poison and direct crit labels",()=>{
  const g=fixture();
  g.spawnEnemy();
  const e=g.enemies[0];
  assert.equal(e.hp,165);
  e.spec={};
  e.poisonTimeV0553=10;
  g.damageEnemy(e,100);
  assert.ok(Math.abs(e.hp-53)<1e-8);
  assert.equal(g.effects[0].kindV085,"damage");
  g.updateEnemies(.05);
  g.updateEnemies(.05);
  assert.equal(g.effects.filter(f=>f.kindV085==="poison").length,1);
  e.__criticalHit=true;
  g.damageEnemy(e,3);
  assert.equal(g.effects.at(-1).kindV085,"crit");
  assert.equal(g.runStatsV089.criticals,1);
});
test("cosmetic cap preserves projectiles, warnings and unknown gameplay objects",()=>{
  const g=fixture();
  g.effects=[shot(-10),{type:"bossTelegraphV088"},{type:"unknown"},...Array.from({length:200},()=>({type:"hit"}))];
  g.trimCosmetics(2);
  assert.deepEqual(g.effects.map(e=>e.type),["enemyProjectile","bossTelegraphV088","unknown"]);
});
