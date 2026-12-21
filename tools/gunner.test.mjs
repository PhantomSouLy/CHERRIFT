import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";

function setup(vfxDocument) {
  class Game {
    async start() {}
    movePlayer(v, dt) { this.player.x += v.x * this.player.speed * dt; this.player.y += v.y * this.player.speed * dt; }
    autoFire() { this.delegated = "autoFire"; }
    skill() { this.delegated = "skill"; }
    update(dt) {
      if (this.mode !== "playing") return;
      this.player.skillCastTimer = Math.max(0,this.player.skillCastTimer-dt);
      this.player.attackCastTimer = Math.max(0,this.player.attackCastTimer-dt);
    }
    updateBullets() { this.standardUpdates++; }
    drawPlayer() { this.delegated = "drawPlayer"; }
    drawBullet() { this.delegated = "drawBullet"; }
    nearest(range) { return this.enemies.find(e => !e.dead && Math.hypot(e.x-this.player.x,e.y-this.player.y)<=range); }
    damageEnemy(enemy,damage) { enemy.hp-=damage; if (enemy.hp<=0) enemy.dead=true; }
  }
  const window = {CherriftGame:Game};
  const config = {player:{skins:{},displayWidth:116}};
  const data = {skins:[]};
  const context=vm.createContext({window,CherriftGame:Game,CHERRIFT_CONFIG:config,CHERRIFT_DATA:data,document:vfxDocument});
  if(vfxDocument) vm.runInContext(readFileSync("src/cherrift_gunner_vfx.js","utf8"),context);
  vm.runInContext(readFileSync("src/cherrift_gunner.js","utf8"),context);
  const game = new Game();
  Object.assign(game,{mode:"playing",t:0,bullets:[],effects:[],standardUpdates:0,
    enemies:[{x:300,y:0,r:12,hp:1000}],
    player:{skin:"gunner_cherry",x:0,y:0,hp:100,moving:true,lastDir:"left",
      damage:20,speed:235,bulletSpeed:560,fireInterval:.42,fireTimer:0,skillTimer:0,
      skillCooldown:8,skillCastTimer:0,attackCastTimer:0,crit:0,critDamage:1.5}
  });
  return {game,config,data};
}

test("Gunner VFX keep the chibi between the two arcs and reuse shot textures across all 48 rounds",()=>{
  const calls=[],textures=[];
  let depth=0;
  const ctx=new Proxy({
    globalAlpha:1,save(){depth++},restore(){depth--;assert.ok(depth>=0)},
    drawImage(image,...args){assert(args.every(Number.isFinite));calls.push(image)},
    clip(){calls.push("arc")},
    createLinearGradient(){return {addColorStop(){}}},
    createRadialGradient(){return {addColorStop(){}}}
  },{get:(obj,key)=>obj[key]??((...args)=>{assert(args.every(x=>Number.isFinite(x)||typeof x==="boolean"),String(key))})});
  const {game}=setup({createElement(){const tile={getContext:()=>ctx};textures.push(tile);return tile}});
  const p=game.player;
  game.assets={get:key=>key};
  for(let i=1;i<=5;i++){
    p.fireTimer=0;
    game.autoFire();
    const b=game.bullets.at(-1);
    assert.equal(b.gunnerGold,i===5);
    game.drawPlayer(ctx,p);
    game.drawBullet(ctx,b);
    assert.equal(calls.at(-1),textures[i===5?1:0]);
  }
  game.updateBullets(.45);
  assert.equal(game.enemies[0].hp,880);
  game.drawPlayer(ctx,p);
  game.skill();
  game.update(.3);
  calls.length=0;
  game.drawPlayer(ctx,p);
  assert.deepEqual(calls,["arc","player_gunner_cherry_skillMove_down","arc"]);
  game.mode="paused";
  game.update(1);
  assert.equal(p.gunnerSpin.elapsed,.3);
  game.mode="playing";
  game.update(.5);
  assert.equal(game.bullets.length,48);
  game.save={settings:{effectQuality:"low"}};
  for(const b of game.bullets){
    assert.ok(!b.gunnerGold && b.skill);
    game.drawBullet(ctx,b);
  }
  assert.equal(textures.length,2);
  assert.equal(depth,0);
  assert.equal(game.effects.length,0);
});

test("moving fire uses bullets, preserves movement direction, respects cooldown and multishot",()=>{
  const {game,config}=setup();
  game.player.projectileCount=3;
  game.autoFire();
  assert.equal(game.bullets.length,3);
  assert.equal(game.player.lastDir,"left");
  assert.equal(game.player.attackDir,"right");
  assert.equal(config.player.skins.gunner_cherry.attackMoveSpeedMultiplier,1);
  game.autoFire();
  assert.equal(game.bullets.length,3);
  assert.ok(game.bullets.every(b=>b.gunner && b.vx>0 && b.dmg===20));
  game.player.fireTimer=0;
  game.enemies=[];
  game.autoFire();
  assert.equal(game.bullets.length,3);
});

test("spin emits 48 bullets over time, covers the circle, pauses and cannot overlap",()=>{
  const {game}=setup();
  game.skill();
  assert.equal(game.bullets.length,0);
  assert.equal(game.player.skillTimer,8);
  const cast=game.player.gunnerSpin;
  game.skill();
  assert.equal(game.player.gunnerSpin,cast);
  game.mode="paused";
  game.update(.5);
  assert.equal(cast.elapsed,0);
  assert.equal(game.bullets.length,0);
  game.mode="playing";
  game.update(.2);
  assert.ok(game.bullets.length>0 && game.bullets.length<48);
  const partial=game.bullets.length;
  game.player.fireTimer=0;
  game.autoFire();
  assert.equal(game.bullets.length,partial,"normal fire is suppressed during the spin");
  for(let i=0;i<13;i++) game.update(.05);
  assert.equal(game.bullets.length,48);
  assert.equal(game.player.gunnerSpin,null);
  assert.ok(game.bullets.every(b=>b.skill && b.dmg===7));
  for(const [sx,sy] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
    assert.ok(game.bullets.some(b=>b.vx*sx>0 && b.vy*sy>0));
  }
});

test("swept bullets hit the first live target, once, even when crossing it in one frame",()=>{
  const {game}=setup();
  const near={x:30,y:0,r:5,hp:100}, far={x:50,y:0,r:5,hp:100};
  game.enemies=[far,{x:15,y:0,r:10,hp:0,dead:true},near];
  game.bullets=[{gunner:true,x:0,y:0,vx:700,vy:0,r:4,dmg:20,life:1},
    {style:"other",x:1,y:2,life:1}];
  game.updateBullets(.1);
  assert.equal(near.hp,80);
  assert.equal(far.hp,100);
  assert.equal(game.bullets.length,1);
  assert.equal(game.bullets[0].style,"other");
  assert.equal(game.standardUpdates,1);
  game.updateBullets(.1);
  assert.equal(near.hp,80);
});

test("the animations resolve all eight directions and both spin strips",()=>{
  const {game,config,data}=setup();
  const skin=config.player.skins.gunner_cherry;
  for(const [name,anim] of Object.entries(skin.states)) {
    assert.equal(Object.keys(anim.dirs).length, name.startsWith("skill") ? 1 : 8);
    for(const path of Object.values(anim.dirs)) {
      assert.ok(existsSync(path),path);
      const png=readFileSync(path);
      assert.equal(png.readUInt32BE(16),192*anim.frames);
      assert.equal(png.readUInt32BE(20),192);
    }
  }
  assert.ok(existsSync(data.skins[0].icon));
  assert.ok(existsSync(data.skins[0].splash));
  const images=[];
  game.assets={get:key=>{ images.push(key); return {}; }};
  const ctx={save(){},restore(){},beginPath(){},ellipse(){},fill(){},drawImage(){}};
  game.player.attackCastDuration=1/3;
  game.player.attackCastTimer=.2;
  game.player.attackDir="right";
  game.drawPlayer(ctx,game.player);
  assert.equal(images.pop(),"player_gunner_cherry_attackMove_right");
  game.player.moving=false;
  game.drawPlayer(ctx,game.player);
  assert.equal(images.pop(),"player_gunner_cherry_attack_right");
  game.skill();
  game.drawPlayer(ctx,game.player);
  assert.equal(images.pop(),"player_gunner_cherry_skill_down");
});

test("diagonal movement and aim use eight directions and moving fire keeps the step phase",()=>{
  const {game}=setup();
  game.movePlayer({x:Math.SQRT1_2,y:-Math.SQRT1_2},.3);
  assert.equal(game.player.gunnerFacing,"up_right");
  game.enemies=[{x:500,y:-500,r:12,hp:100}];
  const frames=[];
  const image={};
  game.assets={get:()=>image};
  const ctx={save(){},restore(){},beginPath(){},ellipse(){},fill(){},drawImage(_,x){frames.push(x);}};
  game.drawPlayer(ctx,game.player);
  game.autoFire();
  assert.equal(game.player.attackDir,"up_right");
  game.drawPlayer(ctx,game.player);
  assert.deepEqual(frames,[384,384]);
  game.skill();
  game.drawPlayer(ctx,game.player);
  assert.equal(frames.at(-1),5*192);
});

test("the skill pose follows the rotating volley and returns to the cast heading",()=>{
  const {game}=setup();
  game.player.lastDir="right";
  game.assets={get:()=>({})};
  const frames=[];
  const ctx={save(){},restore(){},beginPath(){},ellipse(){},fill(){},drawImage(_,x){frames.push(x/192);}};
  game.skill();
  game.drawPlayer(ctx,game.player);
  game.update(.1);
  game.drawPlayer(ctx,game.player);
  game.update(.275);
  game.drawPlayer(ctx,game.player);
  game.update(.276);
  game.drawPlayer(ctx,game.player);
  assert.deepEqual(frames,[6,6,2,6]);
  assert.equal(game.bullets.length,48);
});

test("Bullet Ballet plays the moving spin while travel and both guns keep working",()=>{
  const {game}=setup();
  const frames=[];
  game.assets={get:key=>key};
  const ctx={save(){},restore(){},beginPath(){},ellipse(){},fill(){},drawImage(key,x){frames.push([key,x/192]);}};
  game.player.lastDir="right";
  game.skill();
  game.drawPlayer(ctx,game.player);
  game.movePlayer({x:1,y:0},.375);
  game.update(.375);
  game.drawPlayer(ctx,game.player);
  assert.deepEqual(frames,[["player_gunner_cherry_skillMove_down",6],["player_gunner_cherry_skillMove_down",2]]);
  assert.ok(game.player.x>0);
  assert.ok(game.bullets.length>0);
  game.player.moving=false;
  game.update(.28);
  game.drawPlayer(ctx,game.player);
  assert.deepEqual(frames.at(-1),["player_gunner_cherry_skillMove_down",6]);
  assert.equal(game.bullets.length,48);
});

test("the optional idle flourish waits for a quiet moment and stops for movement or combat",()=>{
  const {game}=setup();
  let current;
  game.assets={get:key=>key};
  const ctx={save(){},restore(){},beginPath(){},ellipse(){},fill(){},drawImage(key,x){current=[key,x/192];}};
  const pose=()=>{
    game.drawPlayer(ctx,game.player);
    return current;
  };
  game.player.moving=false;
  game.update(7.5);
  assert.deepEqual(pose(),["player_gunner_cherry_idle_left",0]);
  game.mode="paused";
  game.update(1);
  assert.deepEqual(pose(),["player_gunner_cherry_idle_left",0]);
  game.mode="playing";
  game.update(.75);
  assert.deepEqual(pose(),["player_gunner_cherry_idle2_left",1]);
  game.update(1);
  assert.deepEqual(pose(),["player_gunner_cherry_idle_left",0]);
  game.update(8);
  game.player.moving=true;
  game.update(.1);
  assert.equal(pose()[0],"player_gunner_cherry_walk_left");
  game.player.moving=false;
  game.update(1);
  assert.equal(pose()[0],"player_gunner_cherry_idle_left");
  game.update(8);
  game.autoFire();
  assert.equal(pose()[0],"player_gunner_cherry_attack_right");
  game.update(.4);
  assert.equal(pose()[0],"player_gunner_cherry_idle_right");
  game.update(8);
  game.skill();
  assert.equal(pose()[0],"player_gunner_cherry_skill_down");
});

test("other skins delegate and a replacement player never inherits the spin",()=>{
  const {game}=setup();
  game.skill();
  game.player={...game.player,skin:"cherry_default",gunnerSpin:null};
  game.autoFire(); assert.equal(game.delegated,"autoFire");
  game.skill(); assert.equal(game.delegated,"skill");
  game.update(.8); assert.equal(game.bullets.length,0);
});

test("Gunner gains its passive stats, doubles every fifth basic shot and keeps the skill buff separate", async () => {
  const {game,data} = setup();
  const player = game.player;
  await game.start();
  assert.equal(data.skins[0].rarity, "Epic");
  assert.equal(player.speed, 235 * 1.10);
  assert.equal(player.critDamage, 1.60);
  for (let shot = 0; shot < 5; shot++) {
    player.fireTimer = 0;
    game.autoFire();
  }
  assert.deepEqual(game.bullets.map(bullet => bullet.dmg), [20, 20, 20, 20, 40]);

  game.skill();
  game.update(.8);
  assert.equal(player.gunnerAttackSpeedTime, 3);
  assert.equal(game.bullets.filter(bullet => bullet.skill).length, 48);
  assert.ok(game.bullets.filter(bullet => bullet.skill).every(bullet => bullet.dmg === 7));
  player.fireTimer = 0;
  game.autoFire();
  assert.equal(game.bullets.at(-1).dmg, 20);
  assert.equal(player.fireTimer, .42 / 1.05);
  game.mode = "paused";
  game.update(5);
  assert.equal(player.gunnerAttackSpeedTime, 3);
  game.mode = "playing";
  game.update(3);
  assert.equal(player.gunnerAttackSpeedTime, 0);
});
