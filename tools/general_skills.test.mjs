import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const app=read("src/cherrift_app.js");
const source=read("src/cherrift_general_skills.js");
const from=app.indexOf("  updateBullets(dt) {");
const collision=app.slice(from,app.indexOf("\n  damageEnemy(",from));
const catalog=JSON.parse(read("supabase/functions/_shared/game_catalog.json"));
const mob=(x,y=0,hp=1000)=>({x,y,hp,maxHp:hp,r:5});
const shot=()=>({x:0,y:0,vx:1000,vy:0,r:3,dmg:100,life:2,style:"base_petal_trace"});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,String(a)+" != "+String(b));
function fixture({profile=false,gunner=false}={}){
 class Game{
  constructor(){this.player={hp:100,maxHp:100,attackType:"ranged",skin:"cherry_default",x:0,y:0,crit:0,critDamage:1.5};this.save={account:{level:35,skillTreeV082:{ranks:{}}}};this.mode="playing";this.bullets=[];this.enemies=[];this.effects=[];this.hitFx=0;}
  start(){return true}
  update(dt){this.updateBullets(dt)}
  damageEnemy(e,d){e.hp-=d;if(e.hp<=0)e.dead=true;}
  gameOver(){this.mode="gameover"}
  drawEffect(){}
  applyUpgrade(u){u.apply(this.player)}
 }
 const window={CherriftGame:Game,CHERRIFT_DATA:{upgrades:[{id:"multi_strike"},{id:"thorn_aura"}]},UI:{showLevelUp(){this.options=window.CHERRIFT_DATA.upgrades.map(u=>u.id)}}};
 if(profile)window.CHERRIFT_PERF={};
 const context=vm.createContext({window});
 Game.prototype.updateBullets=vm.runInContext("({"+collision+"}).updateBullets",context);
 if(gunner){
  const gun=read("src/cherrift_gunner.js");const start=gun.indexOf("  const updateBullets = proto.updateBullets;"),end=gun.indexOf("\n  };",start)+5;
  vm.runInContext("const proto=window.CherriftGame.prototype;\n"+gun.slice(start,end),context);
 }
 vm.runInContext(source,context);
 return {game:new Game(),api:window.CHERRIFT_GENERAL_SKILLS,window};
}
test("Unique upgrade data matches the server catalog; Life Drain stays run-only",()=>{
 const {game:g,api}=fixture();
 for(const [id,d] of Object.entries(api.definitions)){
  if(id==="life_drain"){assert.equal(d.max,4);assert.equal(d.account,undefined);continue;}
  assert.equal(d.max,1);
  const node=catalog.skills.nodes[d.account];assert.equal(node.max,10);
  near(node.base,d.base);near(node.value,d.step);
  assert.deepEqual(node.rankLevels,[10,10,10,20,20,20,30,30,30,35]);
  g.save.account.skillTreeV082.ranks[d.account]=10;
  near(api.value(g.save,id),d.base+d.step*10);
 }
});
test("Piercing uses swept ordered contacts and never hits the same enemy twice",()=>{
 const {game:g,api}=fixture();api.setLevel(g.player,"piercing_shot",1);
 g.enemies=[mob(70),mob(10),mob(40)];g.bullets=[shot()];g.updateBullets(.1);
 near(g.enemies[1].hp,900);near(g.enemies[2].hp,930);near(g.enemies[0].hp,951);
 assert.equal(g.bullets.length,1);g.updateBullets(.001);near(g.enemies[0].hp,951);
});
test("Double Shot is delayed, single-rank, never recursively duplicated, and filtered from level-up",()=>{
 const {game:g,api,window}=fixture();api.setLevel(g.player,"double_shot",1);
 g.bullets=[shot()];g.update(0);assert.equal(g.bullets.length,1);
 g.update(.06);assert.equal(g.bullets.length,1);
 g.update(.06);assert.equal(g.bullets.length,2);near(g.bullets[1].dmg,70);
 g.update(.13);assert.equal(g.bullets.length,2);
 window.UI.showLevelUp(g);assert.ok(!window.UI.options.includes("double_shot"));assert.ok(!window.UI.options.includes("multi_strike"));
});
test("Lightning caps four secondary targets and explosion does not chain",()=>{
 const {game:g,api}=fixture();api.setLevel(g.player,"lightning_strike",1);api.setLevel(g.player,"explosive_shot",1);
 g.enemies=[mob(100),mob(100,50),mob(100,-50),mob(100,120),mob(100,-120),mob(100,150)];
 g.bullets=[shot()];g.updateBullets(.1);
 [900,945,945,970,970,1000].forEach((hp,i)=>near(g.enemies[i].hp,hp));
});
test("Ricochet chains through three distinct targets with multiplicative loss",()=>{
 const {game:g,api}=fixture();api.setLevel(g.player,"ricochet",1);
 g.enemies=[mob(100),mob(150),mob(200),mob(250),mob(300)];g.bullets=[shot()];
 g.updateBullets(.1);for(let i=0;i<3;i++)g.updateBullets(.05);
 [100,70,49,34.3,0].forEach((d,i)=>near(1000-g.enemies[i].hp,d));assert.equal(g.bullets.length,0);
});
test("Execution excludes bosses, Life Drain heals on kill, Second Chance works exactly once",()=>{
 const {game:g,api}=fixture();api.setLevel(g.player,"execution",1);api.setLevel(g.player,"life_drain",4);
 g.player.hp=50;const e=mob(0,0,100);e.hp=10;g.damageEnemy(e,5);assert.equal(e.dead,true);near(g.player.hp,52);
 const boss={...mob(0,0,100),hp:10,isBoss:true};g.damageEnemy(boss,5);assert.ok(!boss.dead);near(boss.hp,5);
 api.setLevel(g.player,"second_chance",1);g.player.hp=0;g.gameOver();near(g.player.hp,15);assert.equal(g.mode,"playing");
 g.player.hp=0;g.gameOver();assert.equal(g.mode,"gameover");
});
test("Thorn Aura uses normal damage on a fixed half-second tick",()=>{
 const {game:g,api}=fixture();g.player.auraDps=5;g.enemies=[mob(50),mob(200)];
 api.auraTick(g,.25);near(g.enemies[0].hp,1000);api.auraTick(g,.25);near(g.enemies[0].hp,997.5);near(g.enemies[1].hp,1000);
});
test("Native skill projectiles and strictly melee skins do not receive projectile-only run cards",()=>{
 const {game:g,api}=fixture();
 assert.equal(api.isBasic({...shot(),style:"archer_arrow_skill"}),false);
 assert.equal(api.isBasic({...shot(),style:"gunner_bullet",gunner:true,skill:true}),false);
 g.player.skin="warrior_cherry";g.player.attackType="melee";assert.equal(api.available(g,{id:"piercing_shot"}),false);
 assert.equal(api.available(g,{id:"second_chance"}),true);
});

test("Swept contact order is stable for tied impacts and excludes dead targets",()=>{
 const {game:g,api}=fixture();api.setLevel(g.player,"piercing_shot",1);
 const a=mob(40),b=mob(40),dead={...mob(10),dead:true};g.enemies=[a,dead,b];
 const bullet=shot();bullet.x=40;const result=api.candidates(g,bullet);
 assert.equal(result.length,2);assert.equal(result[0],a);assert.equal(result[1],b);
});

test("Spatial broadphase preserves projectile outcomes and original ordering in dense waves",()=>{
 const make=(count,enabled)=>{const {game:g,api}=fixture({profile:true});if(enabled)api.setLevel(g.player,"piercing_shot",1);g.enemies=Array.from({length:count},(_,i)=>mob((i%16)*95-450,Math.floor(i/16)*100-250,10000));g.enemies.push(mob(25,0,10000),mob(25,0,10000),mob(75,0,10000));return {g,api};};
 for(const piercing of [false,true]){
  const a=make(256,piercing),b=make(256,piercing);
  const shots=Array.from({length:48},(_,i)=>({...shot(),y:i%3===0?0:100,vx:1000}));
  a.g.bullets=shots.map(x=>({...x}));a.g.updateBullets(.1);
  // One bullet per call disables the spatial grid and provides the old ordered scan.
  const survivors=[];for(const x of shots){b.g.bullets=[{...x}];b.g.updateBullets(.1);survivors.push(...b.g.bullets);}
  assert.deepEqual(a.g.enemies.map(e=>e.hp),b.g.enemies.map(e=>e.hp));
  assert.deepEqual(a.g.bullets.map(x=>x.dmg),survivors.map(x=>x.dmg));
  const stats=a.api.collisionStats(a.g);assert.ok(stats.indexedQueries>0);assert.ok(stats.actualCandidates<stats.fullScanCandidates*.35,JSON.stringify(stats));
 }
});
test("Spatial grid handles large radius, negative cells and stable tied contact order",()=>{
 const {game:g,api}=fixture({profile:true});api.setLevel(g.player,"piercing_shot",1);
 const first=mob(-20,0),second=mob(-20,0),big={...mob(250,0),r:250};
 g.enemies=[first,second,big,...Array.from({length:25},(_,i)=>mob(1000+i*50,-500))];
 g.bullets=Array.from({length:4},()=>({...shot(),x:-150,vx:1600}));g.updateBullets(.1);
 near(first.hp,600);near(second.hp,720);near(big.hp,804);
});
test("Gunner swept collision uses the grid without altering earliest-hit priority",()=>{
 const {game:g,api}=fixture({gunner:true,profile:true});
 const far=mob(80,0),nearby=mob(20,0);g.enemies=[far,nearby,...Array.from({length:40},(_,i)=>mob(1000+i*100,200))];
 g.bullets=Array.from({length:4},()=>({...shot(),gunner:true,style:"gunner_bullet"}));
 g.updateBullets(.1);near(nearby.hp,600);near(far.hp,1000);assert.equal(g.bullets.length,0);assert.ok(api.collisionStats(g).indexedQueries>0);
});
