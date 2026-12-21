/* Gunner Cherry: mobile ranged fire and a timed, full-circle twin-pistol volley. */
(() => {
  "use strict";
  if (window.CHERRIFT_GUNNER || !window.CherriftGame) return;
  const ID = "gunner_cherry";
  const ROOT = "assets/player/skins/gunner_cherry/";
  const SHEETS = "assets/player/cherry_skins/gunner_cherry/sheets192/";
  const DIRECTIONS = ["down", "down_left", "left", "up_left", "up", "up_right", "right", "down_right"];
  const TURN_STEP = Math.PI / 4;
  const CELL = 192;
  const PIVOT = {x:96,y:184};
  const SPIN_DURATION = .8;
  const SPIN_PAIRS = 24;
  const SPIN_START = .1;
  const SPIN_END = .65;
  const IDLE_WAIT = 8;
  const animation = (name, frames, fps, duration, headings = DIRECTIONS) => ({
    frames, fps, ...(duration ? {duration} : {}), pivot:PIVOT,
    dirs:Object.fromEntries(headings.map(
      dir => [dir, `${SHEETS}gunner_cherry_${name}_${dir}.png`]
    ))
  });
  const config = {
    id:ID, folder:ID, attackType:"ranged", skillType:"bullet_ballet",
    skillCooldown:8, attackMovementMode:"mobile", attackMoveSpeedMultiplier:1,
    states:{
      idle:animation("idle",6,3), idle2:animation("idle2",6,5,1.2),
      walk:animation("walk",6,8),
      attack:animation("attack",6,18,1/3),
      attackMove:animation("walk_attack",6,8,1/3),
      skill:animation("skill",8,10,SPIN_DURATION,["down"]),
      skillMove:animation("skill_move",8,10,SPIN_DURATION,["down"])
    }
  };
  CHERRIFT_CONFIG.player.skins[ID] = config;
  CHERRIFT_DATA.skins.push({
    id:ID, name:"Gunner Cherry", rarity:"Epic", emoji:"🔫", archetype:"offensive",
    weapon:"Twin Pistols", skill:"Bullet Ballet", passive:"+10% Movement Speed · +10% Critical Damage · Every fifth shot deals double damage",
    desc:"A mobile ranged Cherry with twin pistols and softly glowing pink bullets.",
    skillDesc:"Spins once and fires 48 bullets around her over 0.8 seconds. Each bullet deals 35% ATK damage. After the spin, gain +5% Attack Speed for 3 seconds.",
    stats:{damage:2,speed:4}, gradient:["#ff9bc9","#352038"], element:"blaze",
    icon:"assets/ui/skins/cherry_ui_skins/optimized/gunner_cherry_icon_1.webp", splash:"assets/ui/skins/cherry_ui_skins/optimized/gunner_cherry_1.webp",
    skillIcon:`${ROOT}gunner_cherry_skill_icon.png`
  });
  const proto = CherriftGame.prototype;
  const facing = (dx, dy) => DIRECTIONS[(Math.round((Math.atan2(dy, dx) - Math.PI / 2) / TURN_STEP) + 8) % 8];
  const turnIndex = dir => Math.max(0, DIRECTIONS.indexOf(dir));

  const start = proto.start;
  proto.start = async function startGunner(...args) {
    const result = await start.apply(this, args);
    if (this.player?.skin === ID) {
      this.player.speed *= 1.10;
      this.player.critDamage += .10;
    }
    return result;
  };

  const movePlayer = proto.movePlayer;
  proto.movePlayer = function moveGunner(vector, dt) {
    const p = this.player;
    if (p?.skin !== ID) return movePlayer.call(this, vector, dt);
    const {x,y} = p;
    const result = movePlayer.call(this, vector, dt);
    if (this.player === p) {
      if (Math.hypot(vector.x, vector.y) > .04) p.gunnerFacing = facing(vector.x, vector.y);
      if (dt > 0) p.gunnerStride = (p.gunnerStride || 0) + Math.min(dt, Math.hypot(p.x - x, p.y - y) / (p.speed || 235));
    }
    return result;
  };

  function spawn(game, angle, damage, skill = false, lateral = 0, muzzle = null) {
    const p = game.player;
    const speed = (p.bulletSpeed || 560) * 1.25;
    game.bullets.push({
      gunner:true, skill, gunnerGold:!skill && p.gunnerShotCount===0, gunnerMuzzle:muzzle,
      style:"gunner_bullet", x:p.x + Math.cos(angle)*18 - Math.sin(angle)*lateral,
      y:p.y-10 + Math.sin(angle)*18 + Math.cos(angle)*lateral,
      vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed,
      r:4, dmg:damage, life:1.15
    });
  }

  const autoFire = proto.autoFire;
  proto.autoFire = function autoFireGunner(...args) {
    const p = this.player;
    if (p?.skin !== ID) return autoFire.apply(this,args);
    if (this.mode !== "playing" || p.hp <= 0 || p.fireTimer > 0 || p.skillCastTimer > 0) return;
    const target = this.nearest(760);
    if (!target || target.dead) return;
    const angle = Math.atan2(target.y-(p.y-10),target.x-p.x);
    p.gunnerIdleTime = 0;
    const attackSpeed = p.gunnerAttackSpeedTime > 0 ? 1.05 : 1;
    p.fireTimer = p.fireInterval * (p.skillBuff > 0 ? .55 : 1) / attackSpeed;
    p.attackCastDuration = config.states.attack.duration;
    p.attackCastTimer = p.attackCastDuration;
    p.attackDir = facing(target.x-p.x,target.y-p.y);
    if (!p.moving) p.lastDir = p.gunnerFacing = p.attackDir;
    p.gunnerHand = -(p.gunnerHand || 1);
    p.gunnerShotCount = ((p.gunnerShotCount || 0) + 1) % 5;
    const muzzle = window.CHERRIFT_GUNNER_VFX?.fire(p,angle);
    const damage = p.damage * (p.gunnerShotCount === 0 ? 2 : 1);
    const count = Math.max(1, Math.floor(p.projectileCount || 1));
    for (let i=0;i<count;i++) {
      spawn(this, angle+(i-(count-1)/2)*(p.projectileSpread || .13), damage, false, p.gunnerHand*8, muzzle);
    }
  };

  const skill = proto.skill;
  proto.skill = function skillGunner(...args) {
    const p = this.player;
    if (p?.skin !== ID) return skill.apply(this,args);
    if (this.mode !== "playing" || p.hp <= 0 || p.skillTimer > 0 || p.gunnerSpin) return;
    p.gunnerIdleTime = 0;
    p.skillTimer = p.skillCooldown;
    p.skillCastDuration = SPIN_DURATION;
    p.skillCastTimer = SPIN_DURATION;
    p.attackCastTimer = 0;
    p.skillDir = p.gunnerFacing || p.lastDir || "down";
    p.gunnerSpin = {elapsed:0, emitted:0, moving:!!p.moving, angle:Math.PI / 2 + turnIndex(p.skillDir) * TURN_STEP};
  };

  // Advance on simulation time only: pausing or opening a level-up never fires
  // delayed bullets. Store the cast on the player so a new run cannot inherit it.
  const update = proto.update;
  proto.update = function updateGunner(dt) {
    const p = this.player;
    const advancing = p?.skin === ID && this.mode === "playing" && p.hp > 0 && !(this.__hitStopV085 > 0);
    if (advancing) {
      p.gunnerAttackSpeedTime = Math.max(0, (p.gunnerAttackSpeedTime || 0) - dt);
      window.CHERRIFT_GUNNER_VFX?.tick(p,dt);
    }
    if (advancing && p.gunnerSpin) {
      const cast = p.gunnerSpin;
      cast.elapsed = Math.min(SPIN_DURATION, cast.elapsed + Math.max(0,dt));
      while (cast.emitted < SPIN_PAIRS && cast.elapsed >= SPIN_START + cast.emitted*(SPIN_END-SPIN_START)/(SPIN_PAIRS-1)) {
        const angle = cast.angle + cast.emitted/SPIN_PAIRS*Math.PI*2;
        spawn(this,angle,p.damage*.35,true);
        spawn(this,angle+Math.PI,p.damage*.35,true);
        cast.emitted++;
      }
      if (cast.elapsed >= SPIN_DURATION) {
        p.gunnerSpin = null;
        p.gunnerAttackSpeedTime = 3;
      }
    }
    const result = update.call(this,dt);
    if (advancing && this.player === p && this.mode === "playing" && p.hp > 0) {
      const idleCycle = IDLE_WAIT + config.states.idle2.duration;
      p.gunnerIdleTime = p.moving || p.attackCastTimer > 0 || p.skillCastTimer > 0
        ? 0 : ((p.gunnerIdleTime || 0) + Math.max(0,dt)) % idleCycle;
    }
    return result;
  };

  // Swept collision prevents fast bullets passing through small enemies at
  // low FPS. Keep all other projectile types on their existing update path.
  const updateBullets = proto.updateBullets;
  proto.updateBullets = function updateBulletsGunner(dt) {
    const general = typeof window !== 'undefined' ? window.CHERRIFT_GENERAL_SKILLS : null;
    if (!this.bullets.some(b => b.gunner)) return updateBullets.call(this,dt);
    const custom = this.bullets.filter(b => b.gunner);
    this.bullets = this.bullets.filter(b => !b.gunner);
    updateBullets.call(this,dt);
    for (const b of custom) {
      if (b.dead || b.life <= 0) continue;
      const step = Math.min(Math.max(0,dt),b.life), dx=b.vx*step, dy=b.vy*step;
      if(general?.swept(this,b)){
        b.x+=dx;b.y+=dy;b.life-=dt;
        for(const enemy of general.candidates(this,b)){
          if(!general.overlaps(this,b,enemy))continue;
          const crit=Math.random()<(this.player.crit||0);
          if(crit)enemy.__criticalHit=true;
          const keep=general.damageBullet(this,b,enemy,b.dmg*(crit?this.player.critDamage||1.5:1));
          window.CHERRIFT_GUNNER_VFX?.impact(this,b,enemy,crit);
          if(crit)this.effects.push({type:'crit',x:enemy.x,y:enemy.y,t:0,life:.35});
          if(!keep){b.dead=true;break;}
        }
        continue;
      }
      let hit=null, first=Infinity;
      for (const enemy of general?.sweepCandidates(this,b.x,b.y,b.x+dx,b.y+dy,b.r)||this.enemies) {
        if (enemy.dead) continue;
        const ex=b.x-enemy.x, ey=b.y-enemy.y, radius=b.r+(enemy.r||0);
        const a=dx*dx+dy*dy, c=ex*ex+ey*ey-radius*radius;
        const dot=ex*dx+ey*dy, discriminant=dot*dot-a*c;
        const t=c<=0 ? 0 : a>0 && discriminant>=0 ? (-dot-Math.sqrt(discriminant))/a : Infinity;
        if (t>=0 && t<=1 && t<first) { hit=enemy; first=t; }
      }
      b.x+=dx; b.y+=dy; b.life-=dt;
      if (hit) {
        const crit=Math.random()<(this.player.crit||0);
        const damage=b.dmg*(crit ? this.player.critDamage||1.5 : 1);
        if(crit)hit.__criticalHit=true;
        const keep=general?general.damageBullet(this,b,hit,damage):(this.damageEnemy(hit,damage),false);
        window.CHERRIFT_GUNNER_VFX?.impact(this,b,hit,crit);
        if (crit) this.effects.push({type:"crit",x:hit.x,y:hit.y,t:0,life:.35});
        b.dead=!keep;
      }
    }
    this.bullets.push(...custom.filter(b => !b.dead && b.life>0));
  };

  const drawBullet = proto.drawBullet;
  proto.drawBullet = function drawBulletGunner(ctx,b) {
    if (!b.gunner) return drawBullet.call(this,ctx,b);
    if (window.CHERRIFT_GUNNER_VFX) return window.CHERRIFT_GUNNER_VFX.bullet(this,ctx,b);
    ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(Math.atan2(b.vy,b.vx));
    ctx.shadowColor="#ff70b9"; ctx.shadowBlur=8;
    ctx.fillStyle="#ffb6d8"; ctx.beginPath(); ctx.ellipse(0,0,7,3,0,0,Math.PI*2); ctx.fill();
    ctx.shadowBlur=0; ctx.fillStyle="#fff1d7";
    ctx.beginPath(); ctx.ellipse(2,0,4,1.5,0,0,Math.PI*2); ctx.fill(); ctx.restore();
  };

  const drawPlayer = proto.drawPlayer;
  proto.drawPlayer = function drawPlayerGunner(ctx,p) {
    if (p?.skin !== ID) return drawPlayer.call(this,ctx,p);
    const casting=p.skillCastTimer>0, shooting=!casting && p.attackCastTimer>0;
    const idleTime = p.gunnerIdleTime || 0;
    let name = casting ? (p.gunnerSpin?.moving ? "skillMove" : "skill")
      : shooting ? (p.moving ? "attackMove" : "attack")
      : p.moving ? "walk" : idleTime >= IDLE_WAIT ? "idle2" : "idle";
    const direction = (casting ? p.skillDir : shooting ? p.attackDir : p.gunnerFacing || p.lastDir) || "down";
    const dir = casting ? "down" : DIRECTIONS[turnIndex(direction)];
    let image = this.assets.get(`player_${ID}_${name}_${dir}`)
      || (name === "skillMove" ? this.assets.get(`player_${ID}_skill_down`) : null);
    if (!image && name === "idle2") {
      name = "idle";
      image = this.assets.get(`player_${ID}_idle_${dir}`);
    }
    if (!image) return;
    const anim = config.states[name];
    const elapsed = casting ? p.skillCastDuration - p.skillCastTimer
      : shooting ? p.attackCastDuration - p.attackCastTimer : name === "idle2" ? idleTime - IDLE_WAIT : this.t || 0;
    const phase = !casting && p.moving ? (p.gunnerStride || 0) * anim.fps : Math.max(0, elapsed) * anim.fps;
    let frame, turn;
    if (casting) {
      // Use the same clock as the volley, including its wind-up and recovery.
      const turnTime = (p.gunnerSpin?.elapsed ?? elapsed) - SPIN_START;
      turn = Math.max(0, Math.min(1, turnTime / (SPIN_END - SPIN_START)));
      frame = (turnIndex(direction) + Math.round(turn * anim.frames)) % anim.frames;
    } else {
      frame = shooting && !p.moving ? Math.min(anim.frames - 1, Math.floor(phase)) : Math.floor(phase) % anim.frames;
    }
    const width = (CHERRIFT_CONFIG.player.displayWidth || 116) * .95;
    const height = (CHERRIFT_CONFIG.player.displayHeight || 116) * .95;
    ctx.save(); ctx.globalAlpha *= .2; ctx.fillStyle="#000";
    ctx.beginPath(); ctx.ellipse(p.x,p.y+25,26,8,0,0,Math.PI*2); ctx.fill(); ctx.restore();
    const fx = window.CHERRIFT_GUNNER_VFX;
    fx?.casing(this,ctx,p);
    if (casting && p.gunnerSpin) fx?.ballet(this,ctx,p,turn,false);
    ctx.drawImage(image, frame * CELL, 0, CELL, CELL,
      Math.round(p.x - PIVOT.x * width / CELL), Math.round(p.y + 30 - PIVOT.y * height / CELL), width, height);
    if (casting && p.gunnerSpin) fx?.ballet(this,ctx,p,turn,true);
    fx?.foreground(this,ctx,p,width/CELL,height/CELL);
  };
  window.CHERRIFT_GUNNER = Object.freeze({id:ID,spinDuration:SPIN_DURATION,spinBullets:SPIN_PAIRS*2});
})();
