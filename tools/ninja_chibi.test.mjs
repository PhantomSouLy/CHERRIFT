import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync('src/cherrift_app.js','utf8');
const legacy=source.split('/* ===== BEGIN src/cherrift_v0553.js ===== */')[1].split('/* ===== END src/cherrift_v0553.js ===== */')[0];
const hybrid=source.split('/* ===== BEGIN src/cherrift_v0554.js ===== */')[1].split('/* ===== END src/cherrift_v0554.js ===== */')[0];
function between(s,a,b){assert.ok(s.includes(a)&&s.includes(b));return s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));}
const attacks=between(legacy,'const oldAutoFire = proto.autoFire;','const oldUpdateBullets = proto.updateBullets;');
const helpers=between(legacy,'function rotate(x,y,angle)','function healFromDamage(');
const poison=between(legacy,'const NINJA_POISON_SECONDS','const oldUpdateEnemies');
const melee=between(hybrid,'function dirFromVector(dx,dy)','const oldDrawPlayer=proto.drawPlayer;');

function fixture(patched=true,vfx=false){
  const config={player:{displayWidth:116,displayHeight:116,skins:{}}};
  class Game{
    autoFire(){this.delegated='fire'} skill(){this.delegated='skill'} drawPlayer(){this.delegated='draw'}
    drawBullet(){this.delegated='bullet'} drawEffect(){this.delegated='effect'} drawGround(){}
    movePlayer(v,dt){this.player.x+=v.x*this.player.speed*dt;this.player.y+=v.y*this.player.speed*dt;}
    update(dt){if(this.mode!=='playing')return;const p=this.player;p.fireTimer-=dt;p.skillTimer=Math.max(0,p.skillTimer-dt);p.skillCastTimer=Math.max(0,p.skillCastTimer-dt);this.movePlayer(this.input.getMoveVector(),dt);}
    nearest(){return this.enemies.find(e=>!e.dead)}
    activeSkinConfig(){return config.player.skins[this.player.skin]}
    damageEnemy(e,n){e.hp-=n}
  }
  const window={CherriftGame:Game,CHERRIFT_CONFIG:config};
  const context=vm.createContext({window,CherriftGame:Game,CHERRIFT_CONFIG:config,Math:Object.assign(Object.create(Math),{random:()=>.25})});
  const ninja=between(legacy,'  ninja_cherry: {','  succubus_cherry: {');
  config.player.skins=vm.runInContext('({'+ninja+'})',context);
  Object.assign(config.player.skins.ninja_cherry,{hybridAttack:true,meleeRange:132,meleeDamageMult:1.25,attackMovementMode:'mobile',attackMoveSpeedMultiplier:.68});
  vm.runInContext('(()=>{const proto=CherriftGame.prototype;'+helpers+attacks+poison+'})();',context);
  vm.runInContext('(()=>{const proto=CherriftGame.prototype;'+melee+'})();',context);
  const before=JSON.parse(JSON.stringify(config.player.skins.ninja_cherry));
  if(patched)vm.runInContext(readFileSync('src/cherrift_ninja_chibi.js','utf8'),context);
  if(vfx)vm.runInContext(readFileSync('src/cherrift_ninja_shadow_sakura.js','utf8'),context);
  const game=new Game();
  Object.assign(game,{mode:'playing',t:0,bullets:[],effects:[],enemies:[{x:500,y:500,r:16,hp:500}],
    input:{getMoveVector:()=>({x:0,y:0})},
    player:{skin:'ninja_cherry',x:0,y:0,speed:235,moving:false,lastDir:'down',damage:20,
      ninjaMeleeRange:132,fireInterval:.42,fireTimer:0,skillTimer:0,skillCooldown:8,skillCastTimer:0,skillBuff:0}});
  const calls=[];game.assets={get:key=>({key,width:key.includes('_skill_')?768:/_(?:walk|walk_attack_melee)_(?:down|up|left|right)/.test(key)?2304:1152,height:192})};
  const ctx={globalAlpha:1,save(){},restore(){},beginPath(){},ellipse(){},fill(){},drawImage(...args){calls.push(args)}};
  return {game,config,before,ctx,calls,context};
}
const snapshot=g=>JSON.parse(JSON.stringify({bullets:g.bullets,effects:g.effects,enemies:g.enemies,
  fireTimer:g.player.fireTimer,skillTimer:g.player.skillTimer,skillBuff:g.player.skillBuff,ninjaSpeedBuff:g.player.ninjaSpeedBuff}));

test('new configuration preserves Ninja gameplay and all 64 strips have correct dimensions',()=>{
  const {config,before}=fixture();const skin=config.player.skins.ninja_cherry;
  for(const [k,v] of Object.entries(before))if(k!=='states')assert.deepEqual(skin[k],v,k);
  assert.equal(skin.states.skill.duration,before.states.skill.duration);
  let files=0;
  for(const [name,state] of Object.entries(skin.states)){
    assert.equal(Object.keys(state.dirs).length,8);assert.equal(state.frames,name==='skill'?4:['walk','walk_attack_melee'].includes(name)?12:6);
    for(const src of Object.values(state.dirs)){
      const p=src.split('?')[0];assert.ok(existsSync(p),p);const png=readFileSync(p);
      assert.equal(png.readUInt32BE(16),state.frames*192);assert.equal(png.readUInt32BE(20),192);files++;
    }
  }
  assert.equal(files,64);
});
test('ranged standing and moving attacks keep the original two stars, damage, poison, spread and cooldown',()=>{
  for(const moving of [false,true]){
    const a=fixture(false).game,b=fixture().game;a.player.moving=b.player.moving=moving;
    a.autoFire();b.autoFire();assert.deepEqual(snapshot(b),snapshot(a));assert.equal(b.bullets.length,2);
    assert.equal(b.player.ninjaChibiAttack.kind,'ranged');assert.equal(b.player.ninjaChibiAttack.dir,'down_right');
    b.autoFire();assert.equal(b.bullets.length,2);
  }
});
test('katana hits left then right on frames three and five, then repeats',()=>{
  for(const moving of [false,true]){
    const {game,ctx,calls}=fixture(), p=game.player;
    p.moving=moving;
    game.enemies=[
      {x:100,y:0,r:16,hp:100,maxHp:100},
      {x:55,y:-105,r:16,hp:100,maxHp:100},
      {x:55,y:105,r:16,hp:100,maxHp:100},
      {x:-80,y:0,r:16,hp:100,maxHp:100}
    ];
    const hp=()=>game.enemies.map(enemy=>enemy.hp);
    game.autoFire();
    assert.equal(p.ninjaChibiAttack.kind,'melee');
    game.update(.11);assert.deepEqual(hp(),[100,100,100,100]);
    game.mode='paused';game.update(.2);assert.deepEqual(hp(),[100,100,100,100]);
    game.mode='playing';game.update(.004);
    assert.deepEqual(hp(),[87.5,87.5,100,100]);
    game.drawPlayer(ctx,p);
    assert.equal(calls.at(-1)[1],(moving?4:2)*192);
    assert.ok(calls.at(-1)[0].key.endsWith(moving?'walk_attack_melee_right':'attack_melee_right'));
    game.autoFire();
    game.update(.111);assert.deepEqual(hp(),[87.5,87.5,100,100]);
    game.update(.003);assert.deepEqual(hp(),[75,87.5,87.5,100]);
    game.drawPlayer(ctx,p);assert.equal(calls.at(-1)[1],(moving?8:4)*192);
    assert.equal(game.enemies[0].poisonTimeV0553,10);
    assert.equal(game.bullets.length,0);
    assert.deepEqual(game.effects.map(e=>e.side),[-1,1]);
    game.update(.2);game.autoFire();game.update(.34);
    assert.deepEqual(game.effects.map(e=>e.side),[-1,1,-1,1]);
    assert.deepEqual(hp(),[50,75,75,100]);
  }
});
test('a moving combo checks enemy position independently at the second swing',()=>{
  const {game}=fixture(true,true), p=game.player;
  p.moving=true;
  game.enemies=[{x:125,y:0,r:16,hp:100,maxHp:100}];
  game.autoFire();
  game.update(.12); assert.equal(game.enemies[0].hp,87.5);
  game.input.getMoveVector=()=>({x:-1,y:0});
  game.update(.17); assert.equal(game.enemies[0].hp,87.5);
  assert.deepEqual(game.effects.map(e=>e.side),[-1,1]);
});
test('skill keeps all 12 radial real stars, damage, poison, cast duration, buff and cooldown without duplication',()=>{
  const g=fixture().game;
  g.skill();
  assert.equal(g.bullets.length,0);
  assert.equal(g.player.ninjaSpeedBuff,3);
  assert.equal(g.player.skillTimer,8);
  assert.equal(g.player.skillCastDuration,.42);
  g.update(.10);
  assert.ok(g.bullets.length>0 && g.bullets.length<12);
  const count=g.bullets.length;
  g.autoFire();
  g.skill();
  g.mode='paused';
  g.update(.25);
  assert.equal(g.bullets.length,count);
  g.mode='playing';
  g.update(.32);
  assert.equal(g.bullets.length,12);
  assert.ok(g.bullets.every(p=>Math.abs(Math.hypot(p.vx,p.vy)-650)<1e-8&&p.dmg===18&&p.poisonRate===.05));
  g.bullets.forEach((star,i)=>assert.ok(Math.abs(star.spin-g.bullets[0].spin-i*Math.PI/6)<1e-8));
  g.skill();
  g.update(.01);
  assert.equal(g.bullets.length,12);
});
test('speed buff still moves at exactly 1.35x and restores original speed after update',()=>{
  const a=fixture(false).game,b=fixture().game;
  for(const g of [a,b]){g.input.getMoveVector=()=>({x:1,y:0});g.skill();g.update(.1);}
  assert.equal(b.player.x,a.player.x);assert.ok(Math.abs(b.player.x-235*1.35*.1)<1e-8);
  assert.equal(b.player.speed,235);assert.equal(b.player.ninjaSpeedBuff,2.9);
});
test('renderer selects both moving attacks, idle2, eight directions and a full skill turn without old flow data',()=>{
  const {game,ctx,calls,context}=fixture();const p=game.player;
  p.moving=true;game.movePlayer({x:-1,y:1},0);game.autoFire();game.drawPlayer(ctx,p);
  assert.ok(calls.at(-1)[0].key.endsWith('walk_attack_ranged_down_right'));assert.equal(p.ninjaChibiFacing,'down_left');
  p.moving=false;game.drawPlayer(ctx,p);assert.ok(calls.at(-1)[0].key.includes('_attack_ranged_'));
  p.fireTimer=0;game.enemies[0].x=100;game.enemies[0].y=0;p.moving=true;game.autoFire();game.drawPlayer(ctx,p);
  assert.ok(calls.at(-1)[0].key.endsWith('walk_attack_melee_right'));
  p.moving=false;p.ninjaChibiAttack=null;p.ninjaChibiIdle=6.1;game.drawPlayer(ctx,p);assert.ok(calls.at(-1)[0].key.includes('_idle2_'));
  context.window.CHERRIFT_CHERRY_MOTION={draw(){assert.fail('cast must use its new anchored sheet directly');}};
  game.enemies[0].x=500;
  game.input.getMoveVector=()=>({x:1,y:-1});game.skill();
  game.movePlayer({x:-1,y:1},0);
  const headings=['up_right','right','down_right','down','down_left','left','up_left','up','up_right'];
  for(let step=0;step<headings.length;step++){
    p.skillCastTimer=.42*(1-(.08+.80*step/8));
    game.drawPlayer(ctx,p);
    assert.ok(calls.at(-1)[0].key.endsWith('skill_'+headings[step]));
    if(step>0 && step<8) assert.equal(calls.at(-1)[1],0);
  }
  p.skillCastTimer=.01;
  game.drawPlayer(ctx,p);
  assert.equal(calls.at(-1)[1],3*192);
  game.mode='paused';p.ninjaChibiAttack={elapsed:.1,duration:.3};game.update(.1);assert.equal(p.ninjaChibiAttack.elapsed,.1);
});
test('other skins delegate and duplicate module initialization does not wrap attacks twice',()=>{
  const {game,ctx,context}=fixture();vm.runInContext(readFileSync('src/cherrift_ninja_chibi.js','utf8'),context);
  game.autoFire();assert.equal(game.bullets.length,2);
  game.player.skin='fairy_cherry';game.autoFire();assert.equal(game.delegated,'fire');
  game.skill();assert.equal(game.delegated,'skill');game.drawPlayer(ctx,game.player);assert.equal(game.delegated,'draw');
});
test('browser module load order and shared build ID satisfy the repository validation rule',()=>{
  const html=readFileSync('index.html','utf8'),manifest=JSON.parse(readFileSync('src/cherrift_manifest.json','utf8'));
  assert.ok(html.indexOf('src/cherrift_ninja_chibi.js')>html.indexOf('src/cherrift_base_cherry.js'));
  const versions=[...html.matchAll(/(?:src|href)=["'](?:src|assets)\/[^"']+\?v=([^"']+)/gi)].map(m=>m[1]);
  assert.ok(versions.length);assert.equal(new Set(versions).size,1);assert.equal(versions[0],manifest.buildId);
});

function canvasFixture(f) {
  const events=[],stack=[];
  const c=new Proxy({globalAlpha:1,save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop();},
    drawImage(...args){events.push({key:args[0].key,x:args[5],alpha:this.globalAlpha});},
    createLinearGradient(){return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};}},
    {get:(o,k)=>k in o?o[k]:()=>{}});
  return {c,events};
}
test('Shadow Sakura preserves real ranged/melee/skill damage, poison and cooldowns',()=>{
  for(const mode of ['ranged','melee','skill']){
    const a=fixture().game,b=fixture(true,true).game;
    if(mode==='melee')for(const g of [a,b]){g.enemies=[{x:60,y:0,r:16,hp:500},{x:80,y:0,r:16,hp:500}];}
    for(const g of [a,b])mode==='skill'?g.skill():g.autoFire();
    const combat=g=>{const s=snapshot(g);delete s.effects;return s;};
    assert.deepEqual(combat(b),combat(a),mode);
    if(mode==='melee'){
      for(const g of [a,b])g.update(.24);
      assert.deepEqual(combat(b),combat(a),mode);
      assert.deepEqual(b.effects.filter(e=>e.type==='ninja_melee_arc').map(e=>e.side),[-1,1]);
    }
    if(mode==='skill'){
      assert.equal(b.effects.filter(e=>e.type==='ninjaShadowStorm').length,1);
      for(const g of [a,b])g.update(.42);
      assert.deepEqual(combat(b),combat(a),mode);
      assert.equal(b.bullets.length,12);
    }
  }
});
test('Shadow Sakura footsteps need real travel, ghost budget is bounded and pause freezes rendering',()=>{
  const f=fixture(true,true),g=f.game,{c,events}=canvasFixture(f);g.player.moving=true;g.input.getMoveVector=()=>({x:1,y:0});
  for(let i=0;i<20;i++)g.update(.1);
  g.drawPlayer(c,g.player);assert.equal(events.length,3,'two echoes plus the actual sprite');assert.equal(events.at(-1).alpha,1);
  g.mode='paused';const before=events.map(e=>e.alpha);g.update(2);events.length=0;g.drawPlayer(c,g.player);assert.deepEqual(events.map(e=>e.alpha),before);
  g.mode='playing';g.input.getMoveVector=()=>({x:0,y:0});g.update(.3);events.length=0;g.drawPlayer(c,g.player);assert.equal(events.length,1,'no travel emits no echoes');
  g.save={settings:{effectQuality:'low'}};g.input.getMoveVector=()=>({x:1,y:0});for(let i=0;i<4;i++)g.update(.1);events.length=0;g.drawPlayer(c,g.player);assert.equal(events.length,2,'low quality has at most one echo');
  assert.equal(c.globalAlpha,1);
});
test('Shadow Sakura renderers delegate unrelated effects and initialize only once',()=>{
  const f=fixture(true,true),g=f.game,{c}=canvasFixture(f);
  g.drawBullet(c,{style:'mage_orb'});assert.equal(g.delegated,'bullet');g.drawEffect(c,{type:'death'});assert.equal(g.delegated,'effect');
  for(const type of ['ninja_melee_arc','ninjaShadowStorm','poison_hit'])g.drawEffect(c,{type,x:0,y:0,t:.1,life:.3,angle:0});
  g.drawBullet(c,{style:'ninja_shuriken',x:0,y:0,vx:1,vy:0,spin:.3,life:1});assert.equal(c.globalAlpha,1);
  const before=g.skill;vm.runInContext(readFileSync('src/cherrift_ninja_shadow_sakura.js','utf8'),f.context);assert.equal(g.skill,before);
  const html=readFileSync('index.html','utf8');assert(html.indexOf('src/cherrift_ninja_shadow_sakura.js')>html.indexOf('src/cherrift_ninja_chibi.js'));
});
test('Shadow Vortex draws its generated textures at the two strike, shot and ground entry points',()=>{
  const {game:g,context}=fixture();
  const sizes={vortex:[2304,248],ground:[1152,110],
    shuriken:[128,128],trail:[256,30],impact:[160,112],katanaRing:[2304,192],
    basicSlash:[4608,256],throwFlash:[1152,96]};
  context.Image=class{
    set src(url){
      const file=url.split('/').at(-1).split('.png')[0];
      const keys={katana_spin_ring192:'katanaRing',katana_double_cut192:'basicSlash',shuriken_release_flash:'throwFlash'};
      this.key=keys[file]||file.replace('shadow_vortex_','');
      if(!sizes[this.key]) return;
      [this.naturalWidth,this.naturalHeight]=sizes[this.key];
      this.complete=true;
    }
  };
  vm.runInContext(readFileSync('src/cherrift_ninja_shadow_sakura.js','utf8'),context);
  const {c}=canvasFixture(), samples=[];
  c.drawImage=(...args)=>samples.push(args);
  const strike={type:'ninja_melee_arc',x:0,y:0,t:.057,life:.225,angle:0};
  for(const side of [-1,1]){
    const start=samples.length;
    for(const t of [.015,.057,.145,.202])g.drawEffect(c,{...strike,side,t});
    const slashFrames=samples.slice(start).map(([img,x])=>{
      assert.equal(img.key,'basicSlash');
      return x/384;
    });
    assert.ok(new Set(slashFrames).size>=5);
    assert.ok(slashFrames.every(frame=>side===-1?frame<6:frame>=6));
  }
  g.autoFire();
  const release=g.effects.filter(e=>e.type==='ninjaBasicThrowFlash');
  assert.equal(release.length,1);
  assert.equal(g.bullets.length,2);
  g.drawEffect(c,{...release[0],t:.048});
  g.bullets.length=0;
  g.skill();
  g.effects.find(e=>e.type==='ninjaShadowStorm').t=.16;
  assert.equal(g.bullets.length,0);
  g.drawGround(c);
  for(const basic of [false,true]){
    const start=samples.length;
    g.drawBullet(c,{style:'ninja_shuriken',x:0,y:0,vx:1,vy:0,spin:0,life:1,ninjaTravel:40,ninjaEpicThrow:basic});
    assert.deepEqual(samples.slice(start).map(([img])=>img.key),['trail','shuriken']);
  }
  g.drawEffect(c,{type:'ninjaEpicHit',x:0,y:0,t:.1,life:.3});
  g.player.ninjaChibiIdle=1.6;
  g.drawGround(c);
  assert.ok(samples.some(([img,x])=>img.key==='ground'&&x>=576),'idle animation uses its own frames');
  g.player.moving=true;
  g.input.getMoveVector=()=>({x:1,y:0});
  g.update(.15);
  g.drawGround(c);
  assert.ok(samples.some(([img,x])=>img.key==='ground'&&x<576),'walking emits dust on real travel');
  g.enemies=[{x:50,y:0,hp:100,r:10}];
  g.player.skillTimer=0;
  g.skill();
  const ring=g.effects.find(e=>e.type==='ninjaKatanaRing');
  assert.ok(ring.life-ring.closeAt>=.4);
  const ringFrames=[];
  for(const age of [.048,.16,ring.closeAt+.03,ring.life-.045]){
    ring.t=age;
    const start=samples.length;
    g.drawPlayer(c,g.player);
    const calls=samples.slice(start);
    const poses=calls.filter(([img])=>img.key==='katanaRing');
    assert.ok(poses.length>=2);
    const playerIndex=calls.findLastIndex(([img])=>img.key?.startsWith('player_'));
    assert.ok(playerIndex>=0);
    assert.equal(calls.slice(0,playerIndex).filter(([img])=>img.key==='katanaRing').length,poses.length/2);
    ringFrames.push(poses.map(([,x])=>x/384));
  }
  assert.ok(ringFrames[0].includes(0));
  assert.ok(ringFrames[1].includes(1));
  assert.deepEqual(ringFrames[2],[3,3]);
  assert.ok(ringFrames[3].includes(5));
  g.player.skillCastTimer=0;
  g.drawPlayer(c,g.player);
  const finalFrame=samples.length;
  ring.t=ring.life;
  g.drawPlayer(c,g.player);
  assert.ok(samples.slice(finalFrame).every(([img])=>img.key!=='katanaRing'));
  for(const [key,[width,height]] of Object.entries(sizes)){
    const files={katanaRing:'katana_spin_ring192',basicSlash:'katana_double_cut192',throwFlash:'shuriken_release_flash'};
    const name=files[key]||'shadow_vortex_'+key;
    const png=readFileSync('assets/effects/ninja_shadow_sakura/'+name+'.png');
    assert.equal(png.readUInt32BE(16),width);
    assert.equal(png.readUInt32BE(20),height);
    assert.equal(png[25],6,'PNG uses RGBA');
    assert.ok(samples.some(([img])=>img.key===key),key);
  }
  for(const [img,x,y,w,h] of samples){
    if(!img.naturalWidth) continue; // player sprite fixture
    assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=img.naturalWidth&&y+h<=img.naturalHeight);
  }
  assert.equal(c.globalAlpha,1);
});

test('smoothed walk uses intermediate frames on the existing distance clock',()=>{
  const {game,ctx,calls}=fixture(),p=game.player;
  p.moving=true;
  p.cherryStrideTime=1/16;
  game.drawPlayer(ctx,p);
  assert.ok(calls.at(-1)[0].key.includes('_walk_'));
  assert.equal(calls.at(-1)[1],192);
  game.t=100;
  game.drawPlayer(ctx,p);
  assert.equal(calls.at(-1)[1],192);
  p.cherryStrideTime=.75;
  game.drawPlayer(ctx,p);
  assert.equal(calls.at(-1)[1],0);
});

test('close Ninja skill sweeps all sectors with a katana once per enemy and throws no stars',()=>{
  const f=fixture(true,true),g=f.game,{c,events}=canvasFixture(f);
  g.enemies=[[75,0],[0,75],[-75,0],[0,-75],[180,0]].map(([x,y])=>({x,y,r:10,hp:100,maxHp:100}));
  const hp=()=>g.enemies.map(e=>e.hp);
  g.skill();
  assert.equal(g.player.ninjaSkillKind,'katana');
  assert.ok(!g.effects.some(e=>e.type==='ninjaShadowStorm'));
  g.update(.12);
  assert.deepEqual(hp(),[70,70,100,100,100]);
  g.drawPlayer(c,g.player);
  assert.ok(events.at(-1).key.endsWith('attack_melee_down'));
  g.enemies[0].x=180;
  g.mode='paused';
  g.update(.4);
  assert.deepEqual(hp(),[70,70,100,100,100]);
  g.mode='playing';
  g.update(.30);
  assert.deepEqual(hp(),[70,70,70,70,100]);
  assert.equal(g.enemies[3].poisonTimeV0553,10);
  assert.equal(g.bullets.length,0);
  g.update(.2);
  assert.deepEqual(hp(),[70,70,70,70,100]);
});

test('side throws keep the gait phase even when the attack clock restarts',()=>{
  for(const [direction,sign] of [['left',-1],['right',1]]){
    const {game:g,ctx,calls,config}=fixture();
    g.enemies[0].x=500*sign;
    g.enemies[0].y=0;
    g.player.moving=true;
    const path=config.player.skins.ninja_cherry.states.walk_attack_ranged.dirs[direction];
    assert.ok(path.includes('_'+direction+'_stride.png'));
    g.autoFire();
    for(let frame=0;frame<6;frame++){
      g.player.cherryStrideTime=(frame+.1)/8;
      g.drawPlayer(ctx,g.player);
      assert.ok(calls.at(-1)[0].key.endsWith('walk_attack_ranged_'+direction));
      assert.equal(calls.at(-1)[1],frame*192);
    }
    g.player.fireTimer=0;
    g.autoFire();
    g.drawPlayer(ctx,g.player);
    assert.equal(calls.at(-1)[1],5*192);
  }
});
