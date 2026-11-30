/* Archer Cherry Base Cherry-style whole-character sheets and bow release timing. */
(() => {
  "use strict";
  if (!window.CherriftGame || !window.CHERRIFT_CONFIG || window.CHERRIFT_ARCHER_CHIBI) return;
  const ID="archer_cherry", skin=CHERRIFT_CONFIG.player.skins[ID];
  if (!skin) return;
  const ROOT="assets/player/cherry_skins/archer_cherry/sheets192";
  const DIRS=["right","down_right","down","down_left","left","up_left","up","up_right"];
  const PIVOT={x:96,y:184};
  const attackDuration=skin.states?.attack?.duration || .40;
  const skillDuration=skin.states?.skill?.duration || .40;
  const specs={idle:[6,3],idle2:[6,3],walk:[6,8],
    attack:[6,6/attackDuration],walk_attack:[6,6/attackDuration],skill:[6,6/skillDuration]};
  skin.states=Object.fromEntries(Object.entries(specs).map(([name,[frames,fps]])=>[name,{
    frames,fps,duration:frames/fps,pivot:PIVOT,loop:["idle","walk"].includes(name),
    dirs:Object.fromEntries(DIRS.map(dir=>[dir,`${ROOT}/archer_cherry_${name}_${dir}.png?v=1126-archer-bow`]))
  }]));
  const RELEASE_FRAME = 3;
  const RELEASE_POINTS = {
  "attack":{
    "down":[
      100,
      149
    ],
    "down_left":[
      44,
      124
    ],
    "left":[
      40,
      112
    ],
    "up_left":[
      40,
      86
    ],
    "up":[
      66,
      62
    ],
    "up_right":[
      151,
      86
    ],
    "right":[
      151,
      112
    ],
    "down_right":[
      147,
      124
    ]
  },
  "walk_attack":{
    "down":[
      101,
      154
    ],
    "down_left":[
      37,
      134
    ],
    "left":[
      34,
      116
    ],
    "up_left":[
      33,
      86
    ],
    "up":[
      67,
      57
    ],
    "up_right":[
      158,
      86
    ],
    "right":[
      157,
      116
    ],
    "down_right":[
      154,
      134
    ]
  },
  "skill":{
    "down":[
      99,
      145
    ],
    "down_left":[
      43,
      127
    ],
    "left":[
      39,
      113
    ],
    "up_left":[
      23,
      75
    ],
    "up":[
      66,
      60
    ],
    "up_right":[
      168,
      75
    ],
    "right":[
      152,
      113
    ],
    "down_right":[
      148,
      127
    ]
  }
};
  // Use one clock for the drawn pose and the existing projectiles.
  function castFrame(elapsed, duration, count) {
    return Math.min(count - 1, Math.floor((elapsed / duration) * count + 1e-8));
  }
  function takeShot(game, bulletStart, effectStart, style) {
    const arrows = game.bullets.slice(bulletStart).filter(bullet => bullet.style === style);
    if (!arrows.length) return null;
    game.bullets.splice(bulletStart, game.bullets.length - bulletStart,
      ...game.bullets.slice(bulletStart).filter(bullet => !arrows.includes(bullet)));
    return {arrows, effects:game.effects.splice(effectStart)};
  }
  function spriteSize() {
    const {displayWidth=116,displayHeight=116}=CHERRIFT_CONFIG.player;
    return {width:displayWidth*.95,height:displayHeight*.95};
  }
  function releaseShot(game, player, shot, state) {
    if (!shot?.arrows) return;
    const point=RELEASE_POINTS?.[state]?.[shot.dir];
    let x=player.x, y=player.y-10, cosine=1, sine=0;
    if (point) {
      const {width,height}=spriteSize();
      x+=(point[0]-PIVOT.x)*width/192;
      y=player.y+30+(point[1]-PIVOT.y)*height/192;
      const aim=shot.arrows[0].archerAim;
      if (aim) {
        const lockedAngle=Math.atan2(aim.y-aim.originY,aim.x-aim.originX);
        const aimedAngle=Math.atan2(aim.y-y,aim.x-x);
        const difference=Math.atan2(Math.sin(aimedAngle-lockedAngle),Math.cos(aimedAngle-lockedAngle));
        if (Math.abs(difference)<=Math.PI/8) {
          cosine=Math.cos(difference);
          sine=Math.sin(difference);
        }
      }
    }
    for (const arrow of shot.arrows) {
      arrow.x=x;
      arrow.y=y;
      const {vx,vy}=arrow;
      arrow.vx=cosine*vx-sine*vy;
      arrow.vy=sine*vx+cosine*vy;
      delete arrow.archerAim;
      game.bullets.push(arrow);
    }
    const aimVector=shot.arrows.reduce((sum,arrow)=>({
      x:sum.x+arrow.vx,
      y:sum.y+arrow.vy
    }),{x:0,y:0});
    for (const effect of shot.effects) {
      effect.x=x;
      effect.y=y;
      effect.angle=Math.atan2(aimVector.y,aimVector.x);
      game.effects.push(effect);
    }
    shot.arrows=null;
  }
  function facing(x,y,fallback="down") {
    if (Math.hypot(x,y)<.04) return DIRS.includes(fallback)?fallback:"down";
    return DIRS[(Math.round(Math.atan2(y,x)/(Math.PI/4))+8)%8];
  }
  const proto=CherriftGame.prototype;
  const move=proto.movePlayer;
  proto.movePlayer=function moveArcherChibi(vector,dt) {
    const result=move.call(this,vector,dt), p=this.player;
    if (p?.skin===ID && Math.hypot(vector.x,vector.y)>.04) {
      p.archerChibiFacing=facing(vector.x,vector.y);
    }
    return result;
  };
  const fire=proto.autoFire;
  proto.autoFire=function fireArcherChibi(...args) {
    const p=this.player;
    if (p?.skin!==ID) return fire.apply(this,args);
    if (p.archerChibiAttack?.arrows) return;
    const bulletStart=this.bullets.length, effectStart=this.effects.length;
    const result=fire.apply(this,args);
    const shot=takeShot(this,bulletStart,effectStart,"archer_arrow");
    if (shot && this.player===p) {
      const [arrow]=shot.arrows;
      const dir=facing(arrow.vx,arrow.vy,p.archerChibiFacing || p.lastDir);
      const duration=Math.min(p.attackCastDuration || attackDuration, 2*p.fireTimer || attackDuration);
      p.archerChibiAttack={...shot,dir,elapsed:0,duration};
      if (!p.moving) p.archerChibiFacing=dir;
      p.archerChibiIdle=0;
    }
    return result;
  };
  const skill=proto.skill;
  proto.skill=function skillArcherChibi(...args) {
    const p=this.player;
    if (p?.skin!==ID || p.skillTimer>0) return skill.apply(this,args);
    const bulletStart=this.bullets.length, effectStart=this.effects.length;
    p.lastDir=p.archerChibiFacing || p.lastDir;
    const result=skill.apply(this,args);
    const shot=takeShot(this,bulletStart,effectStart,"archer_arrow_skill");
    if (shot && this.player===p) {
      const vector=shot.arrows.reduce((v,b)=>({x:v.x+b.vx,y:v.y+b.vy}),{x:0,y:0});
      p.archerChibiSkillFacing=facing(vector.x,vector.y,p.archerChibiFacing || p.skillDir);
      p.archerChibiFacing=p.archerChibiSkillFacing;
      p.archerChibiSkill={...shot,dir:p.archerChibiSkillFacing};
      p.archerChibiAttack=null;
      p.archerChibiIdle=0;
    }
    return result;
  };
  const update=proto.update;
  proto.update=function updateArcherChibi(dt) {
    const p=this.player, active=this.mode==="playing", before=p?.archerChibiAttack;
    const result=update.call(this,dt);
    if (p?.skin!==ID || this.player!==p || !active || this.mode!=="playing") return result;
    const attack=p.archerChibiAttack;
    if (attack && attack===before) {
      attack.elapsed+=Math.max(0,dt);
      if (castFrame(attack.elapsed,attack.duration,specs.attack[0])>=RELEASE_FRAME) releaseShot(this,p,attack,p.moving?"walk_attack":"attack");
      if (attack.elapsed>=attack.duration) p.archerChibiAttack=null;
    }
    const cast=p.archerChibiSkill;
    if (cast) {
      const duration=p.skillCastDuration || skillDuration;
      if (castFrame(Math.max(0,duration-p.skillCastTimer),duration,specs.skill[0])>=RELEASE_FRAME) releaseShot(this,p,cast,"skill");
      if (p.skillCastTimer<=0) p.archerChibiSkill=null;
    }
    if (p.moving || p.archerChibiAttack || p.skillCastTimer>0) p.archerChibiIdle=0;
    else p.archerChibiIdle=(p.archerChibiIdle || 0)+Math.max(0,dt);
    return result;
  };
  const draw=proto.drawPlayer;
  proto.drawPlayer=function drawArcherChibi(ctx,p) {
    if (p?.skin!==ID) return draw.call(this,ctx,p);
    const cast=p.skillCastTimer>0, attack=!cast && p.archerChibiAttack, idle=p.archerChibiIdle || 0;
    let name=cast?"skill":attack?(p.moving?"walk_attack":"attack"):
      p.moving?"walk":idle%8>=6?"idle2":"idle";
    const requested=cast?p.archerChibiSkillFacing || p.skillDir:
      attack?attack.dir:p.archerChibiFacing || p.lastDir;
    let dir=DIRS.includes(requested)?requested:"down";
    let image=this.assets.get(`player_${ID}_${name}_${dir}`);
    if (!image) {name="idle";image=this.assets.get(`player_${ID}_idle_${dir}`);}
    if (!image) {dir="down";image=this.assets.get(`player_${ID}_idle_down`);}
    if (!image) return;
    const state=skin.states[name], count=Math.min(state.frames,Math.floor((image.naturalWidth || image.width)/192));
    if (count<1) return;
    let frame;
    if (name==="skill") {
      const duration=p.skillCastDuration || skillDuration;
      frame=castFrame(Math.max(0,duration-p.skillCastTimer),duration,count);
    } else if (attack && (name==="attack" || name==="walk_attack")) {
      frame=castFrame(attack.elapsed,attack.duration,count);
    } else if (name==="idle2") frame=Math.min(count-1,Math.floor((idle%8-6)*state.fps));
    else frame=Math.floor((this.t || 0)*state.fps)%count;
    if (p.moving && name === "walk") frame=window.CHERRIFT_CHERRY_MOTION?.walkFrame(p,count) ?? frame;
    const {width,height}=spriteSize();
    ctx.save();ctx.globalAlpha*=.2;ctx.fillStyle="#000";
    ctx.beginPath();ctx.ellipse(p.x,p.y+25,26,8,0,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
    ctx.drawImage(image,frame*192,0,192,192,
      p.x-PIVOT.x*width/192,p.y+30-PIVOT.y*height/192,width,height);
    ctx.restore();
  };
  window.CHERRIFT_ARCHER_CHIBI=Object.freeze({version:"1126-archer-bow",directions:[...DIRS]});
})();

