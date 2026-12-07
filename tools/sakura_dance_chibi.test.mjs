import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync('src/cherrift_app.js','utf8');
const legacy=app.split('/* ===== BEGIN src/cherrift_v0561.js ===== */')[1].split('/* ===== END src/cherrift_v0561.js ===== */')[0];
const migration=app.slice(app.indexOf("function canonicalCherrySkinId("),app.indexOf("window.CherriftStorage = {"));
const patch=readFileSync('src/cherrift_sakura_dance_chibi.js','utf8');
function fixture(patched=true){
 const config={player:{displayWidth:116,displayHeight:116,skins:{}},effects:{}};
 class Assets{loadAll(){}loadImage(){}get(){return null}}
 class Game{
  async start(){return true}autoFire(){this.delegated='fire'}skill(){this.delegated='skill'}drawPlayer(){this.delegated='draw'}drawEffect(){}
  activeSkinConfig(){return config.player.skins[this.player.skin]}
  movePlayer(v,dt){const p=this.player;p.moving=Math.hypot(v.x,v.y)>.04;p.x+=v.x*p.speed*dt;p.y+=v.y*p.speed*dt;}
  update(dt){if(this.mode!=='playing')return;const p=this.player;for(const k of ['fireTimer','skillTimer','skillCastTimer'])p[k]=Math.max(0,(p[k]||0)-dt);this.movePlayer(this.input.getMoveVector(),dt);this.t+=dt;}
  damageEnemy(e,d){e.hp-=d;if(e.hp<=0)e.dead=true;}
 }
 const storage={defaults:()=>({unlockedSkins:[]}),load:()=>({unlockedSkins:[]}),save:s=>s};
 const data={skins:[]},UI={},document={documentElement:{dataset:{}},getElementById:()=>null};
 const window={CherriftGame:Game,CHERRIFT_CONFIG:config,CHERRIFT_DATA:data,CHERRIFT_V0560:{},CherriftStorage:storage,UI};
 const context=vm.createContext({window,document,CherriftGame:Game,CHERRIFT_CONFIG:config,CHERRIFT_DATA:data,CherriftStorage:storage,ImageAssets:Assets,UI,Math:Object.assign(Object.create(Math),{random:()=>.25}),console:{info(){},error(){}}});
 vm.runInContext(migration+legacy,context);const before=JSON.parse(JSON.stringify(config.player.skins.sakura_dance_cherry));
 if(patched)vm.runInContext(patch,context);
 const game=new Game();Object.assign(game,{mode:'playing',t:0,bullets:[],effects:[],enemies:[{x:80,y:60,r:16,hp:1000}],input:{getMoveVector:()=>({x:0,y:0})},
 player:{skin:'sakura_dance_cherry',x:0,y:0,speed:235,damage:20,hp:100,maxHp:100,fireTimer:0,fireInterval:.8,skillTimer:0,skillCooldown:8,skillCastTimer:0,attackCastTimer:0,lastDir:'down',moving:false,sakuraIdleSeed:123,sakuraAttack:null,sakuraNextStrike:0,sakuraStandDelay:0}});
 const calls=[];game.assets={get:key=>({key,width:key.includes("_skill_")?1536:1152,height:192})};
 const ctx={globalAlpha:1,save(){},restore(){},beginPath(){},rect(){},clip(){},ellipse(){},fill(){},drawImage(...args){calls.push(args)}};
 return {game,config,before,context,ctx,calls};
}
const combat=g=>JSON.parse(JSON.stringify({hp:g.player.hp,speed:g.player.speed,fire:g.player.fireTimer,attack:g.player.attackCastTimer,skill:g.player.skillCastTimer,cooldown:g.player.skillTimer,discount:g.player.sakuraDanceNextCastDiscount,progress:g.player.sakuraDanceKillProgress,effects:g.effects,enemies:g.enemies}));
test('new art uses the canonical ID, preserves Legendary stats and exact cast durations',()=>{
 const {config,before}=fixture(),s=config.player.skins.sakura_dance_cherry;
 for(const [k,v] of Object.entries(before))if(k!=='states')assert.deepEqual(s[k],v,k);
 assert.equal(s.states.attack.duration,before.states.attack.duration);assert.equal(s.states.skill.duration,before.states.skill.duration);
 for(const [name,state] of Object.entries(s.states)){
  assert.equal(state.frames,name==="idle"?4:name.includes("attack")?3:name.startsWith("skill")?8:6);assert.equal(Object.keys(state.dirs).length,8);
  for(const file of Object.values(state.dirs)){const p=file.split('?')[0];assert.ok(existsSync(p),p);const b=readFileSync(p);assert.equal(b.readUInt32BE(16),state.frames*192);assert.equal(b.readUInt32BE(20),192);assert.equal(b[25],6);}
 }
});
test('two-sword melee and Blossom Spin preserve damage, area, effects and cooldown',()=>{
 const a=fixture(false).game,b=fixture().game;
 a.autoFire();b.autoFire();assert.deepEqual(combat(a),combat(b));assert.equal(b.enemies[0].hp,1000);
 a.update(.12);b.update(.12);assert.deepEqual(combat(a),combat(b));assert.equal(b.enemies[0].hp,976.4);
 for(const g of [a,b]){g.enemies.push({x:-100,y:0,hp:1000,r:16});g.skill();}
 assert.deepEqual(combat(a),combat(b));assert.equal(b.enemies[0].hp,914.4);assert.equal(b.enemies[1].hp,938);assert.equal(b.player.skillTimer,8);
 for(const dt of [.1,.2,.1]){a.update(dt);b.update(dt);assert.deepEqual(combat(a),combat(b));}
});
test('every tenth kill reduces remaining cooldown by 15% only while cooling',()=>{
 for(const cooling of [false,true]){const a=fixture(false).game,b=fixture().game;
  for(const g of [a,b]){g.player.skillTimer=cooling?5:0;for(let i=0;i<10;i++)g.damageEnemy({hp:1},100);}
  assert.deepEqual(combat(a),combat(b));if(cooling)assert.equal(b.player.skillTimer,4.25);else{a.skill();b.skill();assert.equal(b.player.skillTimer,8);assert.deepEqual(combat(a),combat(b));}
 }
});
test("there is one idle, and right, left and dual strikes share a single sequence across movement",()=>{
 const {game,config,ctx,calls}=fixture(),p=game.player;
 assert.deepEqual(Object.keys(config.player.skins.sakura_dance_cherry.states).filter(k=>k.startsWith("idle")),["idle"]);
 game.drawPlayer(ctx,p);assert.match(calls.at(-1)[0].key,/_idle_down$/);
 for(const [index, art] of ["attack_down_right","attack_left_down_right","attack_dual_down_right","attack_down_right"].entries()){
  game.movePlayer({x:0,y:-1},.01);
  game.autoFire();
  assert.equal(p.sakuraAttack,null);
  game.movePlayer({x:0,y:0},.06);
  p.fireTimer=0;
  game.autoFire();
  assert.equal(p.sakuraAttack.strike,index%3);
  game.drawPlayer(ctx,p);
  assert.ok(calls.at(-1)[0].key.endsWith(art),calls.at(-1)[0].key);
  game.update(.05);
  game.mode="paused";
  game.update(1);
  game.mode="playing";
  assert.equal(p.sakuraAttack.elapsed,.05);
  game.update(.07);
  assert.equal(game.effects.filter(e=>e.type==="sakura_dance_attack_arc").at(-1).strike,index%3);
  assert.ok(Math.abs(game.enemies[0].hp-(1000-(index+1)*23.6))<1e-8);
  const cooldown=p.fireTimer;
  const x=p.x;
  game.movePlayer({x:1,y:0},.005);
  assert.ok(p.x>x);
  assert.equal(p.sakuraAttack,null);
  assert.equal(p.fireTimer,cooldown);
 }
});
test("an owned and equipped former skin ID migrates to the Legendary Sakura Dance entry",()=>{
 const {context}=fixture();
 const output=vm.runInContext(`JSON.stringify(migrateCherrySkinIds({selectedSkin:"wuxia_sakura_cherry",unlockedSkins:["cherry_default","wuxia_sakura_cherry","sakura_dance_cherry"]}))`,context);
 assert.deepEqual(JSON.parse(output),{selectedSkin:"sakura_dance_cherry",unlockedSkins:["cherry_default","sakura_dance_cherry"]});
});
test("movement cancels a wind-up without spending a combo step, and attacks resume after 60 ms",()=>{
 const {game,ctx,calls}=fixture(),p=game.player;
 game.autoFire();
 assert.equal(p.sakuraAttack.strike,0);
 game.update(.05);
 game.mode="paused";
 const time=game.t;
 game.update(.5);
 assert.equal(game.t,time);
 assert.equal(p.sakuraAttack.elapsed,.05);
 game.mode="playing";
 game.input.getMoveVector=()=>({x:0,y:1});
 game.update(.08);
 assert.equal(p.sakuraAttack,null);
 assert.equal(game.enemies[0].hp,1000);
 assert.equal(p.sakuraNextStrike,0);
 game.autoFire();
 assert.equal(p.sakuraAttack,null);
 game.drawPlayer(ctx,p);
 assert.match(calls.at(-1)[0].key,/_walk_down$/);
 game.input.getMoveVector=()=>({x:0,y:0});
 game.update(.05);
 game.autoFire();
 assert.equal(p.sakuraAttack,null);
 game.update(.01);
 game.autoFire();
 assert.equal(p.sakuraAttack.strike,0);
 game.update(.12);
 assert.equal(p.sakuraNextStrike,1);
 assert.equal(game.enemies[0].hp,976.4);
});
test('other skins delegate and double initialization cannot stack combat',()=>{
 const {game,context,ctx}=fixture();vm.runInContext(patch,context);game.player.skin='cherry_default';game.autoFire();assert.equal(game.delegated,'fire');game.skill();assert.equal(game.delegated,'skill');game.drawPlayer(ctx,game.player);assert.equal(game.delegated,'draw');
});
test('Legendary movement and attack speed bonuses grant 8% at start',async()=>{
 const a=fixture(false).game,b=fixture().game;await a.start();await b.start();
 assert.deepEqual(combat(a),combat(b));assert.equal(b.player.speed,235*1.08);assert.equal(b.player.fireInterval,.8/1.08);
 a.skill();b.skill();for(const dt of [.1,.2,.3]){a.movePlayer({x:1,y:0},dt);b.movePlayer({x:1,y:0},dt);assert.equal(b.player.x,a.player.x);assert.equal(b.player.speed,a.player.speed);}
});
test('eight directions share the same scale and pivot, missing art uses only new idle',()=>{
 const {game,ctx,calls}=fixture(),p=game.player;
 for(const [x,y,d] of [[1,0,'right'],[1,1,'down_right'],[0,1,'down'],[-1,1,'down_left'],[-1,0,'left'],[-1,-1,'up_left'],[0,-1,'up'],[1,-1,'up_right']]){
  game.movePlayer({x,y},0);p.moving=false;game.drawPlayer(ctx,p);const c=calls.at(-1);assert.ok(c[0].key.endsWith('_idle_'+d));assert.equal(c[7],116*.95*4/3);assert.equal(c[5],p.x-c[7]/2);assert.equal(c[6],p.y+30-184*c[8]/192);
 }
 p.moving=true;game.assets.get=key=>key.includes('_idle_')?{key,width:1152,height:192}:null;game.drawPlayer(ctx,p);assert.match(calls.at(-1)[0].key,/_idle_/);
});
test("Blossom Spin turns through all eight headings and returns to the opening direction",()=>{
 const {game,config,ctx,calls}=fixture(),p=game.player;
 game.movePlayer({x:1,y:0},0);
 p.moving=false;
 game.skill();
 const {skill,skill_move}=config.player.skins.sakura_dance_cherry.states;
 assert.equal(new Set(Object.values(skill.dirs)).size,1);
 assert.equal(new Set(Object.values(skill_move.dirs)).size,1);
 assert.notEqual(skill.dirs.right,skill_move.dirs.right);
 for(const [index, frame] of [6,7,0,1,2,3,4,5,6].entries()){
  p.skillCastTimer=p.skillCastDuration*(1-(index+.2)/9);
  p.moving=index%2===1;
  game.drawPlayer(ctx,p);
  assert.match(calls.at(-1)[0].key,p.moving?/_skill_move_right$/:/_skill_right$/);
  assert.equal(calls.at(-1)[1],frame*192);
 }
 p.skillCastTimer=0;
 game.drawPlayer(ctx,p);
 assert.match(calls.at(-1)[0].key,/_idle_right$/);
 assert.equal(p.sakuraAttack,null);
});
test("walking through Blossom Spin preserves travel and resumes the same walk clock",()=>{
 const {game,ctx,calls}=fixture(),p=game.player;
 game.input.getMoveVector=()=>({x:0,y:1});
 game.update(.05);
 const position=p.y, stride=p.sakuraStride;
 game.skill();
 game.update(.1);
 game.drawPlayer(ctx,p);
 assert.match(calls.at(-1)[0].key,/_skill_move_down$/);
 assert.ok(p.y>position);
 assert.ok(p.sakuraStride>stride);
 game.update(p.skillCastDuration);
 game.drawPlayer(ctx,p);
 assert.match(calls.at(-1)[0].key,/_walk_down$/);
 assert.equal(calls.at(-1)[1],Math.floor(p.sakuraStride*8)%6*192);
});

function effectFixture() {
 const f=fixture();
 const art={
  sakuraDanceComboArt:{name:'combo',width:1024,height:768},
  sakuraDanceSpinArt:{name:'spin',width:1024,height:512},
  sakuraDanceTrailArt:{name:'trail',width:512,height:256}
 };
 const proto=Object.getPrototypeOf(f.game);
 const fallback=proto.drawEffect;
 proto.drawEffect=function(...args){this.usedFallback=true;return fallback.apply(this,args);};
 proto.drawGround=function(){};
 const get=f.game.assets.get;
 f.game.assets.get=key=>art[key]||get(key);
 Object.assign(f.ctx,{translate(){},rotate(){}});
 vm.runInContext(readFileSync('src/cherrift_sakura_dance_vfx.js','utf8'),f.context);
 return {...f,art};
}

test("the art follows successive right, left and dual combat events across repeated cycles",()=>{
 const {game,ctx,calls,art}=effectFixture();
 for(let index=0;index<9;index++){
  game.player.fireTimer=0;
  game.movePlayer({x:0,y:-1},.005);
  game.movePlayer({x:0,y:0},.06);
  game.autoFire();
  game.update(.05);
  game.drawPlayer(ctx,game.player);
  assert.deepEqual(calls.at(-1).slice(0,3),[art.sakuraDanceComboArt,0,index%3*256]);
  game.update(.07);
  const event=game.effects.filter(e=>e.type==='sakura_dance_attack_arc').at(-1);
  game.drawEffect(ctx,event);
  assert.deepEqual(calls.at(-1).slice(0,3),[art.sakuraDanceComboArt,256,index%3*256]);
  assert.equal(game.effects.some(effect=>effect.type==="sakura_dance_petal"),false);
  game.update(.25);
 }
});

test("a walking spin layers the travelling ring around Cherry and emits alternating grounded petals",()=>{
 const {game,ctx,calls,art}=effectFixture();
 game.skill();
 const effect=game.effects.find(e=>e.type==='blossom_spin_pulse');
 game.input.getMoveVector=()=>({x:1,y:0});
 game.update(.28);
 assert.equal(effect.x,game.player.x);
 assert.equal(effect.y,game.player.y);
 calls.length=0;
 game.drawPlayer(ctx,game.player);
 assert.equal(calls[0][0],art.sakuraDanceSpinArt);
 assert.match(calls[1][0].key,/_skill_move_/);
 assert.equal(calls[2][0],art.sakuraDanceSpinArt);
 assert.equal(calls[2][2]-calls[0][2],128);
 const drawn=calls.length;
 game.drawEffect(ctx,effect);
 assert.equal(calls.length,drawn);
 game.update(.11);
 calls.length=0;
 game.drawGround(ctx);
 assert.deepEqual(calls.map(call=>call[2]),[0,128]);
 calls.length=0;
 game.player.sakuraStride=100; // Rendered marks depend on recorded contacts, not live phase.
 game.drawGround(ctx);
 assert.deepEqual(calls.map(call=>call[2]),[0,128]);
 game.input.getMoveVector=()=>({x:0,y:0});
 game.update(1);
 calls.length=0;
 game.drawGround(ctx);
 assert.equal(calls.length,0);
});

test("Sakura footsteps render before actors even when maps bypass the shared ground renderer",()=>{
 const {game,ctx,context,calls,art}=effectFixture();
 const gradient={addColorStop(){}};
 Object.assign(ctx,{scale(){},fillRect(){},createLinearGradient:()=>gradient});
 context.document.addEventListener=()=>{};
 context.matchMedia=()=>({matches:false});
 for(const file of ['cherrift_world1.js','cherrift_rework_maps.js']){
  vm.runInContext(readFileSync('src/'+file,'utf8'),context);
 }
 Object.assign(game,{w:1280,h:720,camera:{x:0,y:0},zoom:1.14});
 game.drawObj=()=>calls.push(['actor']);
 game.input.getMoveVector=()=>({x:1,y:0});
 game.update(.39);
 for(const world of [1,3,0]){
  game.stage={world,id:world?'world_'+world+'_1':'training_test',training:!world};
  const map=world===1?context.window.CHERRIFT_WORLD1:context.window.CHERRIFT_REWORK_MAPS[world];
  calls.length=0;
  map.drawWorld(game,ctx);
  const markRows=calls.filter(call=>call[0]===art.sakuraDanceTrailArt).map(call=>call[2]);
  assert.deepEqual(markRows,[0,128]);
  assert.ok(calls.findIndex(call=>call[0]===art.sakuraDanceTrailArt)<calls.findIndex(call=>call[0]==='actor'));
 }
});
