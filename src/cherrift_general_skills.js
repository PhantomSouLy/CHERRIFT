/* General run skills. No new sprites; native attacks, damage and kill rewards stay authoritative. */
(() => {
  "use strict";
  if (!window.CherriftGame || !window.CHERRIFT_DATA || window.CHERRIFT_GENERAL_SKILLS) return;
  const proto = window.CherriftGame.prototype;
  const definitions = Object.freeze({
    double_shot:{name:"Double Shot",max:1,projectile:true,base:.70,step:.05,account:"uniqueDoubleShot"},
    ricochet:{name:"Ricochet",max:1,projectile:true,base:.30,step:-.03,account:"uniqueRicochet"},
    lightning_strike:{name:"Lightning Strike",max:1,projectile:true,base:.30,step:.03,account:"uniqueLightning"},
    piercing_shot:{name:"Piercing Shot",max:1,projectile:true,base:.30,step:-.025,account:"uniquePiercing"},
    explosive_shot:{name:"Explosive Shot",max:1,projectile:true,base:.25,step:.035,account:"uniqueExplosive"},
    execution:{name:"Execution",max:1,base:.05,step:.01,account:"uniqueExecution"},
    second_chance:{name:"Second Chance",max:1,base:.15,step:.035,account:"uniqueSecondChance"},
    life_drain:{name:"Life Drain",max:4,base:0,step:.005}
  });
  const PROJECTILES = new Set(["orb","petal","common_attack_v091","base_petal_trace","sport_bloom_v1","archer_arrow","mage_orb","succubus_ranged_v095","succubus_claw"]);
  const states = new WeakMap();
  const collisionPasses = new WeakMap();
  const CELL=128, MIN_GRID_ENEMIES=16, MIN_GRID_BULLETS=4;
  const perfCounters=new WeakMap();
  function recordQuery(game,total,count,indexed){
    if(!window.CHERRIFT_PERF)return;
    let p=perfCounters.get(game);
    if(!p){p={queries:0,indexedQueries:0,fullScanCandidates:0,actualCandidates:0};perfCounters.set(game,p);}
    p.queries++;p.indexedQueries+=indexed?1:0;p.fullScanCandidates+=total;p.actualCandidates+=count;
  }
  function collisionStats(game){const p=perfCounters.get(game);return p?{...p}:null;}
  // One snapshot per projectile pass, before enemies move. Use source order
  // as the tie-breaker, and always leave the precise hit test authoritative.
  function buildGrid(enemies){
    const cells=new Map();let maxRadius=0;
    for(let i=0;i<enemies.length;i++){
      const e=enemies[i];if(!e)continue;
      if(!Number.isFinite(e.x)||!Number.isFinite(e.y)||!Number.isFinite(Number(e.r??0)))return null;
      maxRadius=Math.max(maxRadius,Math.abs(Number(e.r)||0));
      const key=Math.floor(e.x/CELL)+','+Math.floor(e.y/CELL);
      let bucket=cells.get(key);if(!bucket){bucket=[];cells.set(key,bucket);}bucket.push(i);
    }
    return {enemies,length:enemies.length,cells,maxRadius};
  }
  function spatialCandidates(game,x0,y0,x1,y1,radius){
    const all=game.enemies||[],pass=collisionPasses.get(game);
    if(!pass||all.length<MIN_GRID_ENEMIES||!pass.useGrid||![x0,y0,x1,y1,radius].every(Number.isFinite)||radius<0){recordQuery(game,all.length,all.length,false);return all;}
    if(pass.array!==all||pass.length!==all.length||pass.dirty){pass.array=all;pass.length=all.length;pass.grid=buildGrid(all);pass.dirty=false;}
    const grid=pass.grid;if(!grid){recordQuery(game,all.length,all.length,false);return all;}
    const r=radius+grid.maxRadius;
    const left=Math.floor((Math.min(x0,x1)-r)/CELL),right=Math.floor((Math.max(x0,x1)+r)/CELL),top=Math.floor((Math.min(y0,y1)-r)/CELL),bottom=Math.floor((Math.max(y0,y1)+r)/CELL);
    if(![left,right,top,bottom].every(Number.isSafeInteger)||(right-left+1)*(bottom-top+1)>64){recordQuery(game,all.length,all.length,false);return all;}
    const indices=[];
    for(let cy=top;cy<=bottom;cy++)for(let cx=left;cx<=right;cx++){
      const bucket=grid.cells.get(cx+','+cy);if(bucket)for(const i of bucket)indices.push(i);
    }
    if(indices.length===all.length){recordQuery(game,all.length,all.length,false);return all;}
    indices.sort((a,b)=>a-b);
    recordQuery(game,all.length,indices.length,true);
    return indices.map(i=>all[i]);
  }
  function sweepCandidates(game,x0,y0,x1,y1,radius){return spatialCandidates(game,x0,y0,x1,y1,Number(radius));}
  const number = x => Number.isFinite(Number(x)) ? Number(x) : 0;
  const clamp = (x,min,max) => Math.max(min,Math.min(max,number(x)));
  const ranks = p => p.generalRunSkills ||= {};
  const level = (p,id) => p ? clamp(Math.floor(number(p.generalRunSkills?.[id])),0,definitions[id]?.max||0) : 0;
  function setLevel(p,id,value) {
    if (!p || !definitions[id]) return false;
    const before=level(p,id),next=clamp(Math.floor(number(value)),0,definitions[id].max);
    ranks(p)[id]=next;
    if(id==="second_chance" && !next) p.generalSecondChanceUsed=false;
    // GM testing can re-arm by explicitly removing and re-learning the card.
    if(id==="second_chance" && !before && next) p.generalSecondChanceUsed=false;
    return next;
  }
  function value(save,id) {
    const d=definitions[id]; if(!d?.account)return 0;
    const r=clamp(Math.floor(number(save?.account?.skillTreeV082?.ranks?.[d.account])),0,10);
    return Math.round((d.base+d.step*r)*10000)/10000;
  }
  const enabled=(game,id)=>level(game.player,id)>0;
  function state(game) {
    let s=states.get(game);
    if(!s || s.player!==game.player){
      s={player:game.player,seen:new WeakSet(),meta:new WeakMap(),positions:new WeakMap(),killCredits:new WeakSet(),delayed:[],pending:[],auraTime:0};
      states.set(game,s);
    }
    return s;
  }
  function isBasic(b) {
    if(!b || b.skill || b.__elementalProjectileV095) return false;
    if(b.style==="gunner_bullet")return !!b.gunner;
    if(b.style==="ninja_shuriken")return !!b.ninjaEpicThrow;
    return PROJECTILES.has(b.style);
  }
  function projectileSkills(game) {
    return enabled(game,"double_shot")||enabled(game,"ricochet")||enabled(game,"lightning_strike")||enabled(game,"piercing_shot")||enabled(game,"explosive_shot");
  }
  function metadata(game,b) {
    if(!isBasic(b)||!projectileSkills(game))return null;
    const s=state(game);
    let m=s.meta.get(b);
    if(!m){m={kind:"primary",hits:new Set(),chainStarted:false,bounces:0};s.meta.set(b,m);}
    return m;
  }
  function living(game,x,y,range,exclude=new Set(),limit=Infinity) {
    const nearby=[];
    const pool=spatialCandidates(game,x,y,x,y,range);
    if(limit===1){
      let best=null,nearest=Infinity;
      for(const e of pool){if(!e||e.dead||exclude.has(e))continue;const d=Math.hypot(e.x-x,e.y-y);if(d<=range+(number(e.r)||0)&&d<nearest){best=e;nearest=d;}}
      return best?[best]:[];
    }
    for(const e of pool){
      if(!e||e.dead||exclude.has(e))continue;
      const distance=Math.hypot(e.x-x,e.y-y);
      if(distance<=range+(number(e.r)||0))nearby.push({e,distance});
    }
    nearby.sort((a,b)=>a.distance-b.distance);
    return nearby.slice(0,limit).map(entry=>entry.e);
  }
  function cloneBullet(b) {
    const c={...b,dead:false,hitIds:new Set(),t:0,spin:0};
    delete c.archerAim;delete c.archerTravel;delete c.ninjaTravel;delete c.trail;delete c.trailPoints;
    if(Array.isArray(b.mageTrail)){c.mageTrail=[];c.trailTime=0;}
    return c;
  }
  function register(game) {
    if(!projectileSkills(game))return;
    const s=state(game);
    for(const b of game.bullets||[]){
      if(!isBasic(b)||b.dead||s.seen.has(b))continue;
      s.seen.add(b);const m=metadata(game,b);
      if(!m||m.kind!=="primary"||!enabled(game,"double_shot"))continue;
      if(s.delayed.length>=128)continue;
      const shot=cloneBullet(b);shot.dmg=number(b.dmg)*value(game.save,"double_shot");
      s.delayed.push({time:.12,shot,dx:b.x-game.player.x,dy:b.y-game.player.y});
    }
  }
  function launchDelayed(game,dt) {
    const s=state(game),p=game.player;
    if(!enabled(game,"double_shot")){s.delayed=[];return;}
    const keep=[];
    for(const job of s.delayed){
      job.time-=dt;if(job.time>1e-8){keep.push(job);continue;}
      if(p.hp<=0)continue;
      const b=job.shot;b.x=p.x+job.dx;b.y=p.y+job.dy;
      s.seen.add(b);s.meta.set(b,{kind:"double",hits:new Set(),chainStarted:true,bounces:0});
      game.bullets.push(b);
    }
    s.delayed=keep;
  }
  function swept(game,b) {
    const m=metadata(game,b);
    return !!m&&(m.kind==="bounce"||enabled(game,"piercing_shot"));
  }
  function canHit(game,b,e) {
    if(!e||e.dead)return false;
    const m=metadata(game,b);
    return !m||(!m.hits.has(e)&&(m.kind!=="bounce"||!m.target||m.target===e));
  }
  function hitTime(game,b,e) {
    const from=state(game).positions.get(b)||b;
    const dx=b.x-from.x,dy=b.y-from.y,ex=from.x-e.x,ey=from.y-e.y,r=number(b.r)+number(e.r);
    const a=dx*dx+dy*dy,c=ex*ex+ey*ey-r*r,dot=ex*dx+ey*dy,disc=dot*dot-a*c;
    if(c<=0)return 0;
    if(a<=0||disc<0)return Infinity;
    const t=(-dot-Math.sqrt(disc))/a;
    return t>=0&&t<=1?t:Infinity;
  }
  function candidates(game,b) {
    const sweep=swept(game,b),from=sweep?(state(game).positions.get(b)||b):b;
    const all=spatialCandidates(game,from.x,from.y,b.x,b.y,number(b.r));
    if(!sweep)return all;
    const hits=[];
    for(const e of all){
      if(!canHit(game,b,e))continue;
      const t=hitTime(game,b,e);
      if(t!==Infinity)hits.push({e,t});
    }
    hits.sort((a,c)=>a.t-c.t);
    return hits.map(hit=>hit.e);
  }
  function overlaps(game,b,e) {
    if(!canHit(game,b,e))return false;
    if(swept(game,b))return hitTime(game,b,e)!==Infinity;
    const dx=b.x-e.x,dy=b.y-e.y,r=number(b.r)+number(e.r);
    return Math.abs(dx)<r&&Math.abs(dy)<r&&Math.hypot(dx,dy)<r;
  }
  function effect(game,type,data) {
    const effects=game.effects ||= [];
    // Cosmetic effects must not cause unbounded allocations in a dense wave.
    let count=0;
    for(const e of effects)if(e.type?.startsWith("generalFx_")&&++count>=48)return;
    effects.push({type:"generalFx_"+type,t:0,life:.32,...data});
  }
  function secondaryDamage(game,e,damage) {
    if(!e||e.dead||!(damage>0))return;
    const previous=game.__elementalProcDepth;
    game.__elementalProcDepth=number(previous)+1;
    try{return game.damageEnemy(e,damage);}
    finally{game.__elementalProcDepth=previous;}
  }
  function bounce(game,b,e,m,damage) {
    if(m.bounces>=3)return;
    const target=living(game,e.x,e.y,180,m.hits,1)[0];if(!target)return;
    const s=state(game);if(s.pending.length>=96)return;
    const next=cloneBullet(b),speed=Math.max(300,Math.hypot(b.vx,b.vy));
    const dx=target.x-e.x,dy=target.y-e.y,len=Math.hypot(dx,dy)||1;
    Object.assign(next,{x:e.x,y:e.y,vx:dx/len*speed,vy:dy/len*speed,life:Math.max(.35,180/speed+.35),
      dmg:damage*(1-value(game.save,"ricochet")),target,launchDelay:0,poisonRate:0,drainRate:0});
    next.maxLife=next.life;next.pierce=1;next.hitIds=new Set(m.hits);
    s.seen.add(next);s.meta.set(next,{kind:"bounce",hits:m.hits,chainStarted:true,bounces:m.bounces+1,target});
    s.pending.push(next);
  }
  function damageBullet(game,b,e,damage) {
    const m=metadata(game,b);
    if(!m){game.damageEnemy(e,damage);return false;}
    const first=m.hits.size===0;
    m.hits.add(e);
    // Native bullet hits keep Elemental procs; all Unique-derived hits bypass
    // its proc trigger, without changing Elemental's own code or damage rules.
    if(m.kind!=="primary"||!first)secondaryDamage(game,e,damage);
    else game.damageEnemy(e,damage);
    if(m.kind==="bounce"){
      bounce(game,b,e,m,number(b.dmg));return false;
    }
    if(m.kind==="primary"&&!m.chainStarted){
      m.chainStarted=true;
      if(enabled(game,"ricochet"))bounce(game,b,e,m,number(b.dmg));
      if(enabled(game,"lightning_strike")){
        for(const target of living(game,e.x,e.y,160,new Set([e]),4)){
          secondaryDamage(game,target,damage*value(game.save,"lightning_strike"));
          effect(game,"lightning",{x:e.x,y:e.y,tx:target.x,ty:target.y,life:.22});
        }
      }
      if(enabled(game,"explosive_shot")){
        for(const target of living(game,e.x,e.y,105,new Set([e]))){
          secondaryDamage(game,target,damage*value(game.save,"explosive_shot"));
        }
        effect(game,"explosion",{x:e.x,y:e.y,r:105,life:.35});
      }
    }
    if(enabled(game,"piercing_shot")){
      b.dmg*=1-value(game.save,"piercing_shot");
      b.dead=false;
      return true;
    }
    return false;
  }
  function auraTick(game,dt){
    const p=game.player,s=state(game);
    if(!(p?.auraDps>0)){s.auraTime=0;return;}
    s.auraTime+=Math.max(0,number(dt));
    if(s.auraTime<.5)return;
    const elapsed=Math.floor(s.auraTime/.5)*.5;s.auraTime-=elapsed;
    for(const e of living(game,p.x,p.y,110))secondaryDamage(game,e,p.auraDps*elapsed);
    effect(game,"thorn",{x:p.x,y:p.y,r:110,life:.35});
  }
  const previousDamage=proto.damageEnemy;
  proto.damageEnemy=function generalDamage(e,amount,...args){
    const livingBefore=e&&!e.dead,p=this.player;
    const pass=collisionPasses.get(this),x=e?.x,y=e?.y,r=e?.r;
    const result=previousDamage.call(this,e,amount,...args);
    if(pass&&(x!==e?.x||y!==e?.y||r!==e?.r))pass.dirty=true;
    if(livingBefore&&p&&e&&!e.dead&&amount>0&&enabled(this,"execution")&&
      !e.isBoss&&!e.isElite&&!e.elite&&!e.eliteV088&&!e.isTrainingDummyV094&&e.hp>0&&e.maxHp>0&&e.hp/e.maxHp<=value(this.save,"execution")){
      const previous=this.__elementalProcDepth;this.__elementalProcDepth=number(previous)+1;
      try{previousDamage.call(this,e,e.hp+1,...args);}finally{this.__elementalProcDepth=previous;}
      effect(this,"execution",{x:e.x,y:e.y,life:.28});
    }
    if(livingBefore&&e.dead&&p&&level(p,"life_drain")&&p.hp>0&&!state(this).killCredits.has(e)){
      state(this).killCredits.add(e);
      p.hp=Math.min(p.maxHp,p.hp+p.maxHp*.005*level(p,"life_drain"));
    }
    return result;
  };
  const oldGameOver=proto.gameOver;
  proto.gameOver=function generalSecondChance(...args){
    const p=this.player;
    if(p&&p.hp<=0&&enabled(this,"second_chance")&&!p.generalSecondChanceUsed){
      p.generalSecondChanceUsed=true;p.hp=Math.max(1,p.maxHp*value(this.save,"second_chance"));
      p.invuln=Math.max(number(p.invuln),1);
      effect(this,"revive",{x:p.x,y:p.y,r:85,life:.6});
      return;
    }
    return oldGameOver.apply(this,args);
  };
  const oldStart=proto.start;
  proto.start=async function generalStart(...args){
    const result=await oldStart.apply(this,args);
    if(this.player){this.player.generalRunSkills={};this.player.generalSecondChanceUsed=false;states.delete(this);}
    return result;
  };
  const oldUpdate=proto.update;
  proto.update=function generalUpdate(dt){
    const p=this.player,advance=this.mode==="playing"&&p&&p.hp>0&&!(this.__hitStopV085>0);
    if(advance&&projectileSkills(this))launchDelayed(this,Math.max(0,number(dt)));
    const result=oldUpdate.call(this,dt);
    if(advance&&p===this.player&&this.mode==="playing"&&p.hp>0)register(this);
    return result;
  };
  const oldBullets=proto.updateBullets;
  proto.updateBullets=function generalBullets(dt){
    const previous=collisionPasses.get(this);
    collisionPasses.set(this,{useGrid:(this.bullets?.length||0)>=MIN_GRID_BULLETS,dirty:true});
    try {
    if(!this.player||!projectileSkills(this))return oldBullets.call(this,dt);
    const s=state(this);register(this);
    for(const b of this.bullets||[]){
      const m=metadata(this,b);if(!m)continue;
      if(m.kind==="bounce"){
        if(!m.target||m.target.dead)m.target=living(this,b.x,b.y,180,m.hits,1)[0];
        if(!m.target){b.dead=true;continue;}
        b.target=m.target;const dx=m.target.x-b.x,dy=m.target.y-b.y,len=Math.hypot(dx,dy)||1,speed=Math.max(300,Math.hypot(b.vx,b.vy));
        b.vx=dx/len*speed;b.vy=dy/len*speed;
      }
      if(swept(this,b))s.positions.set(b,{x:b.x,y:b.y});
    }
    const result=oldBullets.call(this,dt);
    if(s.pending.length){this.bullets.push(...s.pending);s.pending=[];}
    return result;
    } finally {if(previous)collisionPasses.set(this,previous);else collisionPasses.delete(this);}
  };
  const draw=proto.drawEffect;
  proto.drawEffect=function generalDraw(c,e){
    if(!e?.type?.startsWith("generalFx_"))return draw.call(this,c,e);
    const t=clamp(e.t/Math.max(.001,e.life),0,1);
    c.save();try{
      c.globalAlpha*=1-t;c.lineWidth=2.5;
      if(e.type==="generalFx_lightning"){
        c.strokeStyle="#bdeaff";c.beginPath();c.moveTo(e.x,e.y);
        const dx=e.tx-e.x,dy=e.ty-e.y,len=Math.hypot(dx,dy)||1;
        for(let i=1;i<5;i++){const f=i/5,w=(i%2?1:-1)*8;c.lineTo(e.x+dx*f-dy/len*w,e.y+dy*f+dx/len*w);}
        c.lineTo(e.tx,e.ty);c.stroke();
      }else{
        c.strokeStyle=e.type==="generalFx_thorn"?"#75d49a":e.type==="generalFx_revive"?"#ffdb93":e.type==="generalFx_execution"?"#ff7b99":"#ffc381";
        c.beginPath();c.arc(e.x,e.y,(e.r||32)*(.35+.65*t),0,Math.PI*2);c.stroke();
      }
    }finally{c.restore();}
  };
  function description(game,id,next=false){
    const p=game?.player,save=game?.save,d=definitions[id],v=Math.ceil(Number((value(save,id)*100).toPrecision(12)));
    const en=save?.settings?.language==="en";
    switch(id){
      case "double_shot":return en?"Follow-up shot: "+v+"% damage.":"Második lövés: "+v+"% sebzés.";
      case "ricochet":return en?"3 bounces; "+v+"% loss per bounce.":"3 pattanás; "+v+"% sebzésvesztés/pattanás.";
      case "lightning_strike":return en?"Up to 4 nearby enemies: "+v+"% damage.":"Legfeljebb 4 közeli ellenfél: "+v+"% sebzés.";
      case "piercing_shot":return en?"Unlimited piercing; "+v+"% loss per hit.":"Korlátlan áthatolás; "+v+"% sebzésvesztés/találat.";
      case "explosive_shot":return en?"Area damage: "+v+"% on hit.":"Találati robbanás: "+v+"% területi sebzés.";
      case "execution":return en?"Execute normal enemies below "+v+"% HP.":"Normál ellenfelek kivégzése "+v+"% HP alatt.";
      case "second_chance":return en?"Revive once at "+v+"% HP.":"Egyszeri újjáéledés "+v+"% HP-val.";
      case "life_drain":{const n=Math.min(d.max,level(p,id)+(next?1:0))||1;return (en?"Heal on kill: ":"Gyógyulás ölésenként: ")+(n*.5)+"% Max HP · "+n+"/"+d.max;}
    }
    return "";
  }
  function available(game,upgrade){
    const d=definitions[upgrade.id];
    if(!d)return true;
    if(level(game.player,upgrade.id)>=d.max)return false;
    // Projectile cards should never be offered to strictly melee-only skins.
    if(d.projectile&&(game.player?.attackType==="melee"||game.activeSkinConfig?.()?.attackType==="melee"||["warrior_cherry","beastclaw_cherry","sakura_dance_cherry"].includes(game.player?.skin))&&!["ninja_cherry","succubus_cherry"].includes(game.player.skin))return false;
    return true;
  }
  const data=window.CHERRIFT_DATA;
  data.upgrades=(data.upgrades||[]).filter(u=>u.id!=="multi_strike"&&!definitions[u.id]);
  for(const [id,d] of Object.entries(definitions)){
    data.upgrades.push({id,name:d.name,desc:description(null,id,true),apply:p=>setLevel(p,id,level(p,id)+1)});
  }
  const ui=window.UI;
  if(ui?.showLevelUp){
    const show=ui.showLevelUp;
    ui.showLevelUp=function generalChoices(game,...args){
      const pool=data.upgrades;
      data.upgrades=pool.filter(u=>available(game,u)).map(u=>definitions[u.id]?{...u,desc:description(game,u.id,true)}:u);
      try{return show.call(this,game,...args);}finally{data.upgrades=pool;}
    };
  }
  const apply=proto.applyUpgrade;
  proto.applyUpgrade=function generalApply(up,...args){
    if(definitions[up?.id]&&!available(this,up))return;
    if(up?.id==="double_shot")for(const b of this.bullets||[])state(this).seen.add(b);
    return apply.call(this,up,...args);
  };
  window.CHERRIFT_GENERAL_SKILLS=Object.freeze({definitions,level,setLevel,value,available,description,isBasic,swept,canHit,candidates,sweepCandidates,overlaps,damageBullet,auraTick,collisionStats});
})();
