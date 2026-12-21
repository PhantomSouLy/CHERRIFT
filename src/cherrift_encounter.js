/* Encounter pacing and movement. Enemy rolls, damage, loot and checkpoints
   stay with the native systems. All timers below use simulation time. */
(() => {
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const tau=Math.PI*2;
  const active=g=>g.stage && !g.stage.training && g.stageState && g.player;
  const live=e=>e && !e.dead && !e.isBoss && !e.isTrainingDummyV094;
  const kind=e=>e.enemyType||e.type||'';
  const view=(g,o,pad=0)=>Math.abs(o.x-g.camera.x)<g.w/(2*g.zoom)+pad && Math.abs(o.y-g.camera.y)<g.h/(2*g.zoom)+pad;
  const waves={
    surround:['Bekerítés','Surround'],rush:['Roham','Rush wave'],heavy:['Nehéz roham','Heavy wave'],
    elite:['Elit támadás','Elite wave'],mixed:['Vegyes hullám','Mixed wave']
  };
  function title(g,hu){
    return waves[g.stageState?.wave]?.[hu?0:1]?.toUpperCase();
  }
  function steer(g,m,dt){
    if(!active(g)||!dt)return m;
    const p=g.player,prev=p.walkHeading;
    // Smooth small turns without delaying a stop, dodge or reversal.
    if(!prev || p.dashTimer>0 || prev.x*m.x+prev.y*m.y<0 || !Math.hypot(m.x,m.y) || !Math.hypot(prev.x,prev.y)){
      p.walkHeading=m;
      return m;
    }
    const a=1-Math.exp(-dt*38);
    const x=prev.x+(m.x-prev.x)*a,y=prev.y+(m.y-prev.y)*a;
    const factor=Math.hypot(m.x,m.y)/(Math.hypot(x,y)||1);
    return p.walkHeading={x:x*factor,y:y*factor};
  }
  function target(g,best,d,range){
    if(!active(g))return best;
    const p=g.player,last=p.focusEnemy;
    if(last && best && best!==last && !last.dead && last.hp>0 && g.enemies.includes(last)){
      const dist=Math.hypot(last.x-p.x,last.y-p.y);
      if(dist<range && dist<d+Math.min(18,d*.09))return last;
    }
    p.focusEnemy=best;
    return best;
  }

  // Index the same ellipses and multipart silhouettes used for player collisions.
  const scenery=new WeakMap();
  const cell=(x,y)=>Math.floor(x/160)+Math.floor(y/160)*65536;
  function solids(g){
    const objects=g.__cherriftCleanSolidObjects;
    if(!objects?.length)return null;
    let grid=scenery.get(objects);
    if(grid)return grid;
    grid=new Map();
    function insert(x,y,rx,ry){
      if(!(rx>0&&ry>0))return;
      const shape={x,y,rx,ry};
      for(let j=Math.floor((y-ry-40)/160);j<=Math.floor((y+ry+40)/160);j++)
        for(let i=Math.floor((x-rx-40)/160);i<=Math.floor((x+rx+40)/160);i++){
          const key=i+j*65536;
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push(shape);
        }
    }
    for(const o of objects){
      if(o.collisionParts){
        for(const z of o.collisionParts)insert(o.x+z.x*o.drawW,o.y+(z.y||0)*o.drawH,z.rx,z.ry);
      }else insert(o.x,o.y,o.rx,o.ry);
    }
    scenery.set(objects,grid);
    return grid;
  }
  function obstacle(grid,x,y,r){
    const nearby=grid?.get(cell(x,y));
    if(nearby)for(const o of nearby)if(((x-o.x)/(o.rx+r))**2+((y-o.y)/(o.ry+r))**2<1)return o;
  }
  function place(g,e,angle,extra=0){
    const grid=solids(g),p=g.player,z=g.zoom||1;
    const w=g.w/(2*z)+94,h=g.h/(2*z)+94;
    const start=g.camera;
    for(let i=0;i<24;i++){
      const a=angle+(i%2?1:-1)*Math.ceil(i/2)*.24;
      const ux=Math.cos(a),uy=Math.sin(a);
      const dist=Math.min(w/Math.abs(ux),h/Math.abs(uy))+extra;
      const x=start.x+dist*ux,y=start.y+dist*uy;
      if(Math.hypot(x-p.x,y-p.y)<210 || obstacle(grid,x,y,e.r))continue;
      e.x=x;e.y=y;
      return true;
    }
    return false;
  }
  function formation(g,first,raid){
    if(!active(g)||!g.camera)return;
    const pack=g.enemies.slice(first).filter(live);
    if(!pack.length)return;
    const s=g.stageState,n=pack.length;
    const round=s.waveIndex||0;
    let type='normal';
    if(raid){
      const offset=(+g.stage.index||1)-1+2*((+g.stage.world||1)-1);
      const patterns=['surround','rush'];
      if(pack.some(e=>e.r>=28||e.speed<77))patterns.push('heavy');
      if(new Set(pack.map(kind)).size>1)patterns.push('mixed');
      // Large chapters often roll an elite in every pack. Reserve occasional
      // formations for their escort so the other patterns still get a turn.
      type=round%3===0 && pack.some(e=>e.eliteV088)?'elite':patterns[(offset+round)%patterns.length];
      if(type===s.wave && patterns.includes(type))type=patterns[(patterns.indexOf(type)+1)%patterns.length];
      s.waveIndex=round+1;
      s.wave=type;
      s.raidText='Raid wave · '+n+' enemies';
      s.spawnTimer+=clamp(1.05-round*.09,.5,1.05);
    }
    // Arrange the monsters already rolled. Never re-roll a drop or force an elite.
    const facing=(+g.stage.index||1)*1.17+round*2.4+g.t*.18;
    if(type==='rush')pack.sort((a,b)=>b.speed-a.speed);
    if(type==='heavy')pack.sort((a,b)=>b.maxHp-a.maxHp);
    if(type==='elite')pack.sort((a,b)=>Number(!!b.eliteV088)-Number(!!a.eliteV088));
    for(let i=0;i<n;i++){
      const e=pack[i];
      if(!raid){
        if(obstacle(solids(g),e.x,e.y,e.r)||view(g,e,64)||Math.hypot(e.x-g.player.x,e.y-g.player.y)<210)
          place(g,e,Math.atan2(e.y-g.player.y,e.x-g.player.x));
        continue;
      }
      const lane=i%2?1:-1,rank=Math.ceil(i/2);
      let angle=facing,delay=0;
      if(type==='surround')angle+=tau*i/n;
      if(type==='mixed'){angle+=(i%3)*tau/3+.13*Math.floor(i/3);delay=40*Math.floor(i/3);}
      if(type==='rush'){angle+=lane*(.16+.14*(rank%3));delay=77*Math.floor(i/3);if(i<4)e.rushUntil=g.t+1.4;}
      if(type==='heavy'||type==='elite'){
        const row=Math.floor(i/9),slot=Math.ceil((i%9)/2);
        angle+=lane*slot*.21+row*.085;delay=slot*22+row*88;
      }
      place(g,e,angle,delay);
    }
  }

  function prepare(g){
    if(!active(g))return;
    const list=g.enemies;
    for(const e of list){e.separateX=0;e.separateY=0;}
    // Bounded by the stage alive cap. Avoid an allocation per pair.
    for(let i=0;i<list.length;i++){
      const a=list[i];
      if(!live(a))continue;
      for(let j=i+1;j<list.length;j++){
        const b=list[j];
        if(!live(b))continue;
        const r=(a.r+b.r)*.81,dx=a.x-b.x,dy=a.y-b.y;
        if(Math.abs(dx)>=r||Math.abs(dy)>=r)continue;
        const d=Math.hypot(dx,dy);
        if(d>=r)continue;
        const force=(r-d)*3/(d||1),sx=(d?dx:1)*force,sy=dy*force;
        a.separateX+=sx;a.separateY+=sy;b.separateX-=sx;b.separateY-=sy;
      }
    }
  }
  function travel(g,e,x,y,dt){
    const grid=e.spec?.flying?null:solids(g);
    const dx=x*dt,dy=y*dt,r=Math.min(e.r*.76,30);
    const o=obstacle(grid,e.x+dx,e.y+dy,r);
    if(!o){e.x+=dx;e.y+=dy;return;}
    const nx=(e.x-o.x)/(o.rx+r)**2,ny=(e.y-o.y)/(o.ry+r)**2;
    const norm=Math.hypot(nx,ny)||1;
    if(e.wall!==o){
      e.wall=o;
      e.side=nx*dy-ny*dx>=0?1:-1;
    }
    const step=Math.hypot(dx,dy)/norm;
    const tx=step*(.28*nx-e.side*ny),ty=step*(.28*ny+e.side*nx);
    const next=obstacle(grid,e.x+tx,e.y+ty,r);
    if(!next||next===o){e.x+=tx;e.y+=ty;}
    else e.side*=-1;
  }
  const attacks={
    slime:{reach:114,wind:.32,active:.25,range:99,rest:.19},
    spider:{reach:194,wind:.52,active:.33,range:174,rest:.27},
    snake:{reach:206,wind:.4,active:.29,range:193,rest:.28},
    golem:{reach:96,wind:.76,active:.33,radius:103,rest:.42},
    guardian:{reach:247,wind:.86,active:.3,radius:62,rest:.44}
  };
  function advance(g,e,dt,dx,dy,d){
    if(!active(g)||!live(e))return null;
    const p=g.player;
    const family=e.familyE ||= kind(e).match(/slime|spider|snake|golem|guardian|bat/)?.[0]||'walk';
    const spec=attacks[family];
    let a=e.actionE;
    if(a){
      a.age+=dt;
      if(a.age>=spec.wind+spec.active+spec.rest){
        e.actionE=null;e.nextE=g.t+1.1+(e.phase||0)%1;
        a=null;
      }
    }
    const channel=spec?.radius?'areaReadyAt':'chargeReadyAt';
    if(!a && spec && !e.spec?.ranged && d<=spec.reach && d>e.r+p.r*.45 &&
       !(e.nextE>g.t) && !(g.stageState[channel]>g.t)){
      g.stageState[channel]=g.t+(spec.radius ? .68 : .16);
      const reach=Math.min(d+6,spec.range||0);
      a=e.actionE={...spec,age:0,dx:dx/d*reach,dy:dy/d*reach,
        x:family==='guardian'?p.x:e.x,y:family==='guardian'?p.y:e.y};
    }
    if(a){
      const t=a.age-a.wind;
      if(t<0||t-dt>=a.active)return false;
      if(a.radius)return Math.hypot(p.x-a.x,p.y-a.y)<a.radius+p.r*.4;
      const elapsed=Math.min(a.active,t)-Math.max(0,t-dt);
      travel(g,e,a.dx/a.active,a.dy/a.active,elapsed);
      return Math.hypot(p.x-e.x,p.y-e.y)<e.r+p.r;
    }
    if(!e.aimE){
      const t=g.t*4+(e.phase||0);
      const side=family==='bat' ? .68*Math.sin(t):family==='snake' ? .34*Math.sin(1.6*t):0;
      const speed=e.speed*(e.rushUntil>g.t?1.18:1)/Math.sqrt(1+side*side);
      travel(g,e,speed*(dx-side*dy)/d+clamp(e.separateX||0,-48,48),
        speed*(dy+side*dx)/d+clamp(e.separateY||0,-48,48),dt);
    }
    return d<e.r+p.r;
  }
  function aim(g,e,d){
    if(!active(g)||!live(e))return;
    if(d>(e.spec.shootRange||520)){e.aimE=null;return;}
    if(e.shootTimer>.43)return;
    if(!e.aimE){
      if(g.stageState.shotReadyAt>g.t)return {ready:false};
      g.stageState.shotReadyAt=g.t+.12;
      const x=g.player.x-e.x,y=g.player.y-e.y+12,n=Math.hypot(x,y)||1;
      e.aimE={ux:x/n,uy:y/n,wind:.43};
      e.shootTimer=.43;
    }
    const shot=e.aimE;
    shot.age=shot.wind-e.shootTimer;
    shot.ready=e.shootTimer<=0;
    if(shot.ready)e.aimE=null;
    return shot;
  }

  function recover(g){
    if(!active(g)||!g.camera)return;
    for(const e of g.enemies){
      if(!live(e))continue;
      if(view(g,e,90)||e.fairyStunnedUntil>g.t||e.actionE||e.aimE){e.checkE=null;continue;}
      const last=e.checkE;
      if(!last||g.t-last.time>=3){
        if(last && Math.hypot(e.x-last.x,e.y-last.y)<12){
          place(g,e,Math.atan2(e.y-g.player.y,e.x-g.player.x));
          e.wall=null;
        }
        e.checkE={time:g.t,x:e.x,y:e.y};
      }
    }
  }

  function gather(g){
    if(!active(g)||g.pickups.length<32||g.t<g.stageState.groupAt)return;
    g.stageState.groupAt=g.t+.4;
    const groups=new Map();
    const p=g.player;
    let n=0;
    for(const o of g.pickups){
      if(o.type==='xp' && !o.dead && !o.magnet && o.value>0 &&
         Math.hypot(o.x-p.x,o.y-p.y)>p.pickup+35){
        const id=Math.floor(o.x/28)+Math.floor(o.y/28)*65536;
        const cluster=groups.get(id);
        if(cluster){
          cluster.value+=o.value;
          cluster.r=cluster.value>=5?13:10;
          continue;
        }
        groups.set(id,o);
      }
      g.pickups[n++]=o;
    }
    g.pickups.length=n;
  }
  function attract(g,o,d,dt){
    if(!active(g))return false;
    const p=g.player;
    if(!o.magnet)o.magnet={start:g.t,side:Math.sin(o.x*13+o.y*7)>0?1:-1};
    const speed=260+(1-d/p.pickup)*520;
    const a=window.CHERRIFT_ENCOUNTER_ART?.quiet(g)?0:o.magnet.side*.37*Math.min(1,d/80);
    const dx=p.x-o.x,dy=p.y-o.y;
    const k=Math.min(1,speed*dt/(d||1));
    o.x+=(dx-a*dy)*k;
    o.y+=(dy+a*dx)*k;
    return true;
  }
  function finish(g){
    if(!active(g)||g.stageState.sweptE||!g.pickups||g.kills<g.stage.goalKills)return;
    g.stageState.sweptE=true;
    const p=g.player;
    let any=false;
    for(const o of g.pickups){
      if(o.dead||!['coin','key','xp','hp'].includes(o.type))continue;
      if(Math.hypot(o.x-p.x,o.y-p.y)<Math.max(p.pickup,p.r+o.r+6)){
        o.x=p.x;o.y=p.y;any=true;
      }
    }
    // One ordinary pickup pass, including the native skin and account bonuses.
    if(any)g.updatePickups(0);
    window.CHERRIFT_ENCOUNTER_ART?.victory(g);
  }
  function label(g,text,enemy){
    if(!active(g)||enemy.isBoss)return;
    if(Math.abs(text.x-g.player.x)<52 && Math.abs(text.y-g.player.y)<88)
      text.y=Math.min(text.y,g.player.y-83);
    const near=[];
    for(const o of g.effects)if(o!==text && o.type==='damageText' && o.t<.39 &&
      Math.abs(o.x-text.x)<51 && Math.abs(o.y-text.y)<115)near.push(o);
    for(const offset of [0,23,46,69,92]){
      if(near.every(o=>Math.abs(text.y-offset-o.y+o.t*55)>20)){
        text.y-=offset;return;
      }
    }
    text.x+=enemy.x>g.player.x?33:-33;
  }
  window.CHERRIFT_ENCOUNTER=Object.freeze({title,steer,target,formation,prepare,advance,aim,
    recover,attract,gather,finish,label,view});
})();

