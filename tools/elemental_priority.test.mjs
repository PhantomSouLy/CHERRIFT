import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
async function run(skin,options={},level=15,channel='beta'){
  const save={account:{level},settings:{}};
  const player={skin,x:0,y:0,speed:100,fireInterval:1,damage:100,hp:100,maxHp:100};
  const enemy={x:100,y:0,hp:1e9,r:10,speed:100};
  class Game{
    start(){}
    update(dt){
      this.t+=dt;
      this.effects=this.effects.filter(e=>(e.t+=dt)<e.life);
      this.stats=[player.speed,player.fireInterval,player.damage];
      player.x+=dt*(this.dx||0);player.y+=dt*(this.dy||0);
      this.updateEnemies(dt);
    }
    updateEnemies(){this.speed=enemy.speed}
    damageEnemy(e,n){this.hits.push(n);e.hp-=n;this.effects.push({type:'damageText',value:n,t:0,life:.45})}
    updateBullets(){this.damageEnemy(enemy,100)}
  }
  const window={CherriftStorage:{load(){},save(){}},UI:{save},CHERRIFT_DATA:{},CHERRIFT_BUILD:{channel},CherriftGame:Game};
  const document={getElementById(){},readyState:'loading',addEventListener(){}};
  vm.runInNewContext(readFileSync('src/cherrift_elemental.js','utf8'),{window,document,console:{info(){},error:console.error}});
  const api=window.CHERRIFT_ELEMENTAL;
  api.normalizeSave(save);
  Object.assign(save.elementalResonance.branches[api.skinElements[skin]]||{},options);
  const g=Object.assign(new Game(),{save,player,mode:'playing',assets:{get(){return true}},effects:[],enemies:[enemy],hits:[],t:0});
  await g.start();
  const advance=(seconds,hz=60)=>{for(let i=0;i<Math.round(seconds*hz);i++)g.update(1/hz)};
  return {api,g,p:player,e:enemy,advance,a:player.affinityState};
}
test('gates, neutral skin, affinity bonus and retired ranks',async()=>{
  for(const [ch,l,expected] of [['beta',14,100],['beta',15,102],['live',29,100],['live',30,102]]){
    const {g}=await run('gunner_cherry',{},l,ch);g.updateBullets();near(g.hits[0],expected);
  }
  const {g,api}=await run('cherry_default');g.updateBullets();near(g.hits[0],100);
  const state=g.save.elementalResonance;
  state.branches.windborne.passive=3;state.branches.celestial.ring=2;state.branches.abyssal.passive=3;
  api.normalizeSave(g.save);api.normalizeSave(g.save);
  assert.equal(state.points,6);assert.equal(state.branches.abyssal.passive,3);
  assert.equal(api.capacity('cute'),0);assert.equal(api.capacity('blaze'),20);
  assert.equal(api.capacity('windborne'),18);assert.equal(api.capacity('celestial'),11);
  const max=await run('gunner_cherry',{power:5});max.g.updateBullets();near(max.g.hits[0],110);
});
test('Burn has exactly five ticks at different frame rates, no recursive hits',async()=>{
  for(const fps of [30,57,120]){
    const {g,advance}=await run('mage_cherry',{capstone:1,passive:3});
    for(let i=0;i<4;i++)g.updateBullets();
    advance(5.2,fps);assert.equal(g.hits.length,9);g.hits.slice(4).forEach(n=>near(n,35));
  }
});
test('Soaked slows, amplifies and expires',async()=>{
  for(const capstone of [0,1]){
    const {g,advance}=await run('kimono_cherry',{capstone});
    for(let i=0;i<5;i++)g.updateBullets();
    near(g.hits[1],102*(capstone?1.04:1));near(g.hits[4],102*(capstone?1.1:1));
    advance(1);near(g.speed,capstone?92:95.5);advance(7.1);near(g.speed,100);
  }
});
test('Stoneveil shield stops at full, partial damage restarts, thorns hit source',async()=>{
  const {g,p,e,api,advance,a}=await run('warrior_cherry',{capstone:1,skin:3});
  advance(12);near(g.stats[0],105);advance(1);near(p.soulShield,21.2);
  advance(1);near(a.charge,0);near(g.stats[0],100);
  api.incomingHit(g,10,{type:'enemyProjectile',source:e});p.soulShield-=10;
  near(g.hits[0],4);advance(12);near(p.soulShield,11.2);advance(1.1);near(p.soulShield,21.2);
});
test('Wind Blow charges, converts and cancels without modifying base stats',async()=>{
  const {g,p,api,a,advance}=await run('archer_cherry',{capstone:1,skin:4});
  g.dx=110;advance(3);g.dx=0;g.dy=110;advance(2.1);
  near(g.stats[0],102*1.15);g.dy=0;advance(.1);assert.ok(g.stats[1]<.92);
  api.incomingHit(g,4);advance(.1);near(g.stats[1],1);near(a.buff,0);near(p.speed,102);
});
test('Holy heal, full HP and sixth swing only once for multiple targets',async()=>{
  const {g,p,e,a,advance}=await run('sakura_dance_cherry',{skin:4,capstone:1});
  p.hp=70;advance(2);near(p.hp,80.2);near(g.stats[2],104);
  p.hp=p.maxHp;advance(10);near(a.holy,1);
  for(let i=0;i<6;i++){const swing={};g.basicMeleeHit(e,100,swing);g.basicMeleeHit({...e},100,swing)}
  near(a.holy,2);advance(.1);assert.ok(e.x>100);
});
test('Abyssal keeps Whisper Soul chains',async()=>{
  const {g,e}=await run('ninja_cherry');for(let i=1;i<5;i++)g.enemies.push({...e,x:e.x+10*i});
  for(let i=0;i<5;i++)g.updateBullets();
  assert.equal(g.hits.length,9);near(g.hits[8],200);
});
test('nine cross-element skills, stable pool over 3 min, clear on reset',async()=>{
  const {g,p,api,advance}=await run('cherry_default');
  for(const skill of Object.values(api.skills))api.setRunSkillLevel(g,skill.id,skill.max);
  assert.equal(Object.keys(p.elementalSkills).length,9);advance(.2);
  const objects=[];api.gatherVisuals(g,o=>objects.push(o));
  assert.equal(objects.filter(o=>o.ring).length,16);assert.equal(objects.filter(o=>o.tornado).length,5);
  advance(180,30);assert.ok(g.__embers.length<=120 && g.hits.length>100);
  api.resetRunSkills(g);advance(3);assert.equal(g.__elementalProjectiles.length+g.__elementalRingVisuals.length+g.__elementalDelayed.length,0);
});
test('held lily bend, side change, release and root stability',()=>{
  const window={CHERRIFT_CONFIG:{worldSize:4200}},document={addEventListener(){}};
  vm.runInNewContext(readFileSync('src/cherrift_rework_maps.js','utf8'),{window,document});
  const map=window.CHERRIFT_REWORK_MAPS[0];
  const ctx=new Proxy({},{get:()=>()=>{}});
  for(const fps of [30,60,120]){
    const g={stage:{id:'training_test',training:true},__reworkArt:{world:0,images:new Map()},player:{},w:800,h:600,t:0};
    map.build(g,'spring');const o=[...g.__reworkMap.chunks.values()][0][0];
    const {x,y}=o;g.camera={x,y};g.__reworkArt.images.set(o.objectKey,{width:64,height:64});
    const step=(dx,dy,seconds)=>{g.player={x:x+dx,y:y+dy};for(let i=0;i<fps*seconds;i++){g.t+=1/fps;map.drawObject(g,ctx,o)}};
    step(-80,0,1);assert.ok(o.spring.x>.01);
    step(-20,0,4);assert.ok(o.spring.x>.4);
    step(20,0,1/fps);assert.ok(o.spring.x>0);
    step(20,0,1);assert.ok(o.spring.x<-.25);
    step(0,20,1);assert.ok(o.spring.y<-.25);
    step(0,0,1);assert.ok(o.spring.y>.3);
    step(200,0,2);assert.equal(o.spring,null);near(o.x,x);near(o.y,y);assert.equal(o.solid,false);
  }
});


test('skill ranks use the specified attack percentages, cooldowns and maximum effects',async()=>{
  for(const [id,damage,cd] of [
    ['blaze_meteor',[188,206,224,242,260],[8,7.5,7,6.5,5.5]],
    ['blaze_fireball',[120,128,136,144,152],[5,4.7,4.4,4.1,3.7]],
    ['tidecall_wave',[78,84,90,96,102],[7,6.5,6,5.5,5]],
    ['tidecall_bomb',[93,101,109,117,125],[6.2,5.8,5.4,5,4.5]],
    ['windborne_tornado',[53,58,63,68,73],[8,7.7,7.4,7.1,6.6]]
  ]){
    for(let i=0;i<5;i++){
      const {g,e,api,advance}=await run('cherry_default');
      api.setRunSkillLevel(g,id,i+1);advance(.2);
      near(api.skills[id].cooldown[i],cd[i]);
      if(id==='windborne_tornado')assert.equal(g.__elementalProjectiles.length,i+1);
      advance(1.1);near(g.hits[0],damage[i]);
      if(id==='blaze_fireball'&&i===4)near(g.hits[1],85);
      if(id==='blaze_meteor')assert.equal(g.hits.length,i===4?3:1);
      if(id==='tidecall_bomb')near(g.hits[1],115+10*i);
      if(id.startsWith('tidecall'))assert.equal(e.__elementalStatusV095.soaked,1);
      if(id==='tidecall_wave'&&i===4)near(g.speed,96.5);
      if(id==='windborne_tornado')near(g.speed,97);
    }
  }
});
test('all four rings use independent contacts, never inflict damage from the editor',async()=>{
  for(const element of ['blaze','tidecall','stoneveil','windborne']){
    for(let i=1;i<=4;i++){
      const {g,e,api}=await run('cherry_default');e.x=112;
      api.setRunSkillLevel(g,element+'_ring',i);
      assert.equal(g.hits.length,0);g.update(.01);near(g.hits[0],30+i*5);
      g.update(.01);assert.equal(g.hits.length,1);
    }
  }
});
test('normal spending persists four Wind ranks, GM points remain temporary',async()=>{
  const {g,api}=await run('archer_cherry',{},50);
  for(const node of api.pathFor('windborne')){
    for(let i=0;i<api.limit('windborne',node);i++)assert.ok(api.spendPoint('windborne',node));
    assert.equal(api.spendPoint('windborne',node),false);
  }
  assert.equal(g.save.elementalResonance.branches.windborne.skin,4);
  const old=JSON.stringify(g.save.elementalResonance);
  g.save.ownedTitles=['gm'];g.save.activeTitle='gm';
  assert.ok(api.spendPoint('blaze','power'));assert.equal(api.availablePoints(g.save),19);
  assert.equal(JSON.stringify(g.save.elementalResonance),old);
});

test('elemental sheets sample distinct bounded frames, including wraparound',async()=>{
  const {g,api}=await run('cherry_default');
  const cells=new Set();
  const c=new Proxy({globalAlpha:1,drawImage(image,sx,sy,w,h,...dest){
    assert.ok([sx,sy,w,h,...dest].every(Number.isFinite));
    assert.ok(sx>=0 && sy>=0 && sx+w<=1024 && sy+h<=1024);
    cells.add(image.id+'/'+Math.floor(sy/256)+'/'+Math.floor(sx/256));
  },createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},
    {get:(target,key)=>target[key]??(()=>{})});
  g.assets.get=id=>({id,width:1024,height:1024});
  for(const skill of Object.values(api.skills))api.setRunSkillLevel(g,skill.id,skill.max);
  g.update(.13);
  for(let i=0;i<30;i++){
    g.t=i/30;
    for(const bullet of [...g.__elementalProjectiles,...g.__elementalRingVisuals]){
      bullet.life=bullet.maxLife-g.t;
      g.drawBullet(c,bullet);
    }
    for(const element of ['blaze','tidecall','stoneveil','windborne']){
      const fx={x:0,y:0,t:g.t,life:1,element,radius:100};
      g.drawEffect(c,{...fx,type:'elemental_sprite_v095'});
      if(element==='blaze')g.drawEffect(c,{...fx,type:'elemental_meteor_v095'});
      if(['stoneveil','windborne'].includes(element)){
        g.player.affinityState={id:element,stacksWind:3};
        g.player.soulShield=g.player.soulShieldMax=10;
        g.drawEffect(c,{...fx,type:'elemental_aura'});
      }
    }
  }
  assert.equal(cells.size,64);
});
