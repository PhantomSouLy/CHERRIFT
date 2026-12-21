/* World 3–6 and the GM spider-lily training field. Canonical asset dimensions. */
(() => {
  "use strict";
  if (window.CHERRIFT_REWORK_MAPS) return;
  const DEFINITIONS = {"0":{"root":"assets/map/training/spider-lilies/","objects":{"lilySingle1":{"w":52,"h":57,"anchor":0.86478,"solid":false,"rx":0,"ry":0,"count":0},"lilySingle2":{"w":45,"h":54,"anchor":0.86518,"solid":false,"rx":0,"ry":0,"count":0},"lilyDouble":{"w":60,"h":60,"anchor":0.86523,"solid":false,"rx":0,"ry":0,"count":0},"lilyBuds":{"w":47,"h":54,"anchor":0.86694,"solid":false,"rx":0,"ry":0,"count":0},"lilyClump1":{"w":65,"h":62,"anchor":0.86223,"solid":false,"rx":0,"ry":0,"count":0},"lilyClump2":{"w":70,"h":62,"anchor":0.85392,"solid":false,"rx":0,"ry":0,"count":0},"lilyClump3":{"w":77,"h":67,"anchor":0.85144,"solid":false,"rx":0,"ry":0,"count":0},"lilyClump4":{"w":71,"h":65,"anchor":0.85606,"solid":false,"rx":0,"ry":0,"count":0},"lilyLow":{"w":67,"h":49,"anchor":0.82668,"solid":false,"rx":0,"ry":0,"count":0},"lilyTall":{"w":73,"h":70,"anchor":0.86176,"solid":false,"rx":0,"ry":0,"count":0},"rock1":{"w":127,"h":103,"anchor":0.73962,"solid":true,"rx":28,"ry":16,"count":8},"rock2":{"w":104,"h":75,"anchor":0.72846,"solid":true,"rx":25,"ry":13,"count":8},"rockSmall":{"w":37,"h":26,"anchor":0.72618,"solid":false,"rx":0,"ry":0,"count":28},"pebbles":{"w":38,"h":23,"anchor":0.71166,"solid":false,"rx":0,"ry":0,"count":36},"moss":{"w":37,"h":26,"anchor":0.72623,"solid":false,"rx":0,"ry":0,"count":55},"grass":{"w":30,"h":31,"anchor":0.75767,"solid":false,"rx":0,"ry":0,"count":70}}},"3":{"root":"assets/map/world3/savanna/","objects":{"tree1":{"w":286,"h":247,"anchor":0.79095,"solid":true,"rx":20,"ry":12,"count":16},"tree2":{"w":227,"h":214,"anchor":0.79853,"solid":true,"rx":18,"ry":11,"count":16},"tree3":{"w":263,"h":263,"anchor":0.80356,"solid":true,"rx":28,"ry":16,"count":10},"bush1":{"w":114,"h":94,"anchor":0.7411,"solid":false,"rx":0,"ry":0,"count":26},"bush2":{"w":111,"h":85,"anchor":0.7341,"solid":false,"rx":0,"ry":0,"count":26},"deadBush":{"w":90,"h":75,"anchor":0.74253,"solid":false,"rx":0,"ry":0,"count":18},"rock1":{"w":120,"h":97,"anchor":0.73925,"solid":true,"rx":29,"ry":15,"count":17},"rock2":{"w":123,"h":84,"anchor":0.72333,"solid":true,"rx":24,"ry":13,"count":17},"rockSmall":{"w":66,"h":38,"anchor":0.70122,"solid":false,"rx":0,"ry":0,"count":35},"log":{"w":128,"h":84,"anchor":0.71959,"solid":true,"rx":28,"ry":12,"count":12},"stump":{"w":116,"h":79,"anchor":0.72206,"solid":true,"rx":21,"ry":12,"count":12},"bones":{"w":74,"h":46,"anchor":0.71353,"solid":false,"rx":0,"ry":0,"count":12},"grass1":{"w":47,"h":44,"anchor":0.75348,"solid":false,"rx":0,"ry":0,"count":65},"grass2":{"w":50,"h":41,"anchor":0.74134,"solid":false,"rx":0,"ry":0,"count":65},"grass3":{"w":55,"h":39,"anchor":0.72759,"solid":false,"rx":0,"ry":0,"count":65},"pebbles":{"w":51,"h":32,"anchor":0.71429,"solid":false,"rx":0,"ry":0,"count":36}}},"4":{"root":"assets/map/world4/red-desert/","objects":{"butte":{"w":239,"h":203,"anchor":0.74426,"solid":true,"rx":47,"ry":24,"count":8},"spire":{"w":189,"h":244,"anchor":0.80333,"solid":true,"rx":25,"ry":15,"count":8},"arch":{"w":298,"h":200,"anchor":0.72234,"solid":true,"rx":0,"ry":0,"count":4,"collisionParts":[{"x":-0.34,"y":0,"rx":17,"ry":12},{"x":0.34,"y":0,"rx":17,"ry":12}]},"tree":{"w":229,"h":236,"anchor":0.80431,"solid":true,"rx":24,"ry":14,"count":12},"cactus1":{"w":121,"h":182,"anchor":0.80418,"solid":true,"rx":20,"ry":12,"count":22},"cactus2":{"w":111,"h":152,"anchor":0.80359,"solid":true,"rx":18,"ry":11,"count":22},"pricklyPear":{"w":92,"h":90,"anchor":0.75606,"solid":true,"rx":20,"ry":12,"count":18},"barrelCactus":{"w":87,"h":79,"anchor":0.74959,"solid":true,"rx":19,"ry":12,"count":18},"rock1":{"w":128,"h":107,"anchor":0.74167,"solid":true,"rx":30,"ry":17,"count":20},"rock2":{"w":172,"h":102,"anchor":0.70625,"solid":true,"rx":32,"ry":14,"count":20},"rockSmall":{"w":74,"h":42,"anchor":0.70325,"solid":false,"rx":0,"ry":0,"count":30},"bush":{"w":105,"h":83,"anchor":0.73833,"solid":false,"rx":0,"ry":0,"count":28},"grass":{"w":64,"h":52,"anchor":0.74055,"solid":false,"rx":0,"ry":0,"count":50},"bones":{"w":92,"h":63,"anchor":0.72506,"solid":false,"rx":0,"ry":0,"count":15},"log":{"w":110,"h":76,"anchor":0.72537,"solid":true,"rx":29,"ry":11,"count":10},"pebbles":{"w":58,"h":38,"anchor":0.71807,"solid":false,"rx":0,"ry":0,"count":40}}},"5":{"root":"assets/map/world5/sand-desert/","objects":{"mushroomRock":{"w":198,"h":186,"anchor":0.75224,"solid":true,"rx":34,"ry":20,"count":9},"pillar":{"w":190,"h":221,"anchor":0.80333,"solid":true,"rx":23,"ry":14,"count":7},"leaningRock":{"w":184,"h":168,"anchor":0.75071,"solid":true,"rx":33,"ry":16,"count":7},"bigRock":{"w":188,"h":136,"anchor":0.72883,"solid":true,"rx":42,"ry":21,"count":10},"rock1":{"w":139,"h":99,"anchor":0.72721,"solid":true,"rx":27,"ry":15,"count":20},"rockSmall":{"w":62,"h":41,"anchor":0.71776,"solid":false,"rx":0,"ry":0,"count":30},"dune1":{"w":179,"h":115,"anchor":0.71744,"solid":false,"rx":0,"ry":0,"count":16},"dune2":{"w":138,"h":83,"anchor":0.71035,"solid":false,"rx":0,"ry":0,"count":16},"cactus1":{"w":96,"h":100,"anchor":0.80368,"solid":true,"rx":15,"ry":10,"count":12},"cactus2":{"w":106,"h":82,"anchor":0.77753,"solid":true,"rx":18,"ry":11,"count":12},"deadBush":{"w":95,"h":80,"anchor":0.74309,"solid":false,"rx":0,"ry":0,"count":28},"bush":{"w":90,"h":76,"anchor":0.74344,"solid":false,"rx":0,"ry":0,"count":18},"grass":{"w":55,"h":47,"anchor":0.74523,"solid":false,"rx":0,"ry":0,"count":30},"bones":{"w":79,"h":55,"anchor":0.72365,"solid":false,"rx":0,"ry":0,"count":14},"flower":{"w":55,"h":50,"anchor":0.74992,"solid":false,"rx":0,"ry":0,"count":28},"pebbles":{"w":47,"h":33,"anchor":0.7279,"solid":false,"rx":0,"ry":0,"count":40}}},"6":{"root":"assets/map/world6/ruins/","objects":{"pillar1":{"w":147,"h":205,"anchor":0.80447,"solid":true,"rx":24,"ry":15,"count":12},"pillar2":{"w":134,"h":148,"anchor":0.80391,"solid":true,"rx":23,"ry":14,"count":14},"statue1":{"w":207,"h":231,"anchor":0.80353,"solid":true,"rx":34,"ry":22,"count":6},"statue2":{"w":181,"h":223,"anchor":0.80415,"solid":true,"rx":31,"ry":20,"count":6},"runestone":{"w":129,"h":141,"anchor":0.75747,"solid":true,"rx":24,"ry":16,"count":12},"crystal":{"w":100,"h":97,"anchor":0.75435,"solid":true,"rx":18,"ry":12,"count":3},"crystalSmall":{"w":78,"h":62,"anchor":0.73774,"solid":false,"rx":0,"ry":0,"count":5},"tree":{"w":194,"h":238,"anchor":0.80333,"solid":true,"rx":24,"ry":14,"count":14},"rock1":{"w":110,"h":103,"anchor":0.75089,"solid":true,"rx":28,"ry":17,"count":20},"rock2":{"w":113,"h":85,"anchor":0.73382,"solid":true,"rx":25,"ry":13,"count":20},"wall":{"w":172,"h":138,"anchor":0.73897,"solid":true,"rx":40,"ry":17,"count":6},"fallenPillar":{"w":103,"h":81,"anchor":0.73732,"solid":true,"rx":36,"ry":15,"count":10},"bones":{"w":94,"h":57,"anchor":0.71,"solid":false,"rx":0,"ry":0,"count":18},"deadBush":{"w":77,"h":67,"anchor":0.74634,"solid":false,"rx":0,"ry":0,"count":28},"rubble":{"w":67,"h":43,"anchor":0.71537,"solid":false,"rx":0,"ry":0,"count":45},"crystalTiny":{"w":42,"h":34,"anchor":0.73931,"solid":false,"rx":0,"ry":0,"count":8}}}};
  const lilyMotion=Object.freeze({radius:90,bend:.49,stiffness:216,damping:25,wind:.042,pivot:.78});
  // One enemy index per game tick, shared by every biome. The scratch list
  // is consumed synchronously by the current plant, never saved on a stem.
  const contactFrames=new WeakMap(),cellSize=160;
  const cellKey=(x,y)=>x+y*65536;
  const noContacts=[];
  function contacts(g,o,radius,halfWidth=0){
    if(o.exterior || (!g.player && !g.enemies?.length))return noContacts;
    let frame=contactFrames.get(g);
    if(!frame){
      frame={cells:new Map(),near:[]};
      contactFrames.set(g,frame);
    }
    const {cells,near}=frame;
    if(frame.time!==g.t || frame.source!==g.enemies || frame.count!==g.enemies?.length){
      frame.time=g.t;frame.source=g.enemies;frame.count=g.enemies?.length;
      cells.clear();
      for(const e of g.enemies||noContacts){
        if(!e || e.dead || e.hp<=0 || e.isTrainingDummyV094 || !Number.isFinite(e.x) || !Number.isFinite(e.y))continue;
        const id=cellKey(Math.floor(e.x/cellSize),Math.floor(e.y/cellSize));
        let bucket=cells.get(id);
        if(!bucket){bucket=[];cells.set(id,bucket);}
        bucket.push(e);
      }
    }
    near.length=0;
    const reach=radius+halfWidth;
    if(g.player && Math.abs(o.x-g.player.x)<reach && Math.abs(o.y-g.player.y)<radius)near.push(g.player);
    if(!cells.size)return near;
    const x0=Math.floor((o.x-reach)/cellSize),x1=Math.floor((o.x+reach)/cellSize);
    const y0=Math.floor((o.y-radius)/cellSize),y1=Math.floor((o.y+radius)/cellSize);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const bucket=cells.get(cellKey(x,y));
      if(!bucket)continue;
      for(const e of bucket)if(Math.abs(o.x-e.x)<reach && Math.abs(o.y-e.y)<radius)near.push(e);
    }
    return near;
  }

  function bendPlant(o,actors,time,profile) {
    // Blend nearby influences per tip. A crowd cannot push a stem farther
    // than one direct contact, and changing enemy order cannot flip it.
    let targetX=0,targetY=0,total=0;
    for(const p of actors){
      const dx=o.x-p.x,dy=o.y-p.y,d2=dx*dx+dy*dy;
      if(d2>=profile.radius*profile.radius)continue;
      const distance=Math.sqrt(d2),intensity=1-distance/profile.radius;
      const weight=intensity*intensity*(3-2*intensity);
      const scale=profile.bend*weight/Math.max(11,distance);
      const pressed=Math.max(0,1-distance/15)*profile.bend*.72;
      targetX+=dx*scale*weight;
      targetY+=(dy*scale+pressed)*weight;
      total+=weight;
    }
    if(!total && !o.spring)return;
    if(total){targetX/=total;targetY/=total;}
    const a=o.spring ||= {time:time-1/60,x:0,y:0,vx:0,vy:0};
    let elapsed=Math.min(.12,time-a.time);
    a.time=time;
    while(elapsed>0){
      const dt=Math.min(1/120,elapsed);
      a.vx+=((targetX-a.x)*profile.stiffness-a.vx*profile.damping)*dt;
      a.vy+=((targetY-a.y)*profile.stiffness-a.vy*profile.damping)*dt;
      a.x+=a.vx*dt;a.y+=a.vy*dt;
      elapsed-=dt;
    }
    if(!total && Math.abs(a.x)+Math.abs(a.y)+Math.abs(a.vx)+Math.abs(a.vy)<.0005)o.spring=null;
    return a;
  }
  // A fan of overlapping cutouts follows the direction of the stems. Only
  // the top moves; the original ground, roots and rocks are drawn once.
  const shrubMotion={radius:107,bend:.37,stiffness:156,damping:20,wind:.046,pivot:.64};
  const grassMotion={radius:100,bend:.53,stiffness:185,damping:21,wind:.088,pivot:.76};
  const bloomMotion={radius:91,bend:.39,stiffness:142,damping:19,wind:.059,pivot:.65};
  const twigMotion={radius:85,bend:.14,stiffness:135,damping:20,wind:.024,pivot:.57};
  const cactusBloom={...twigMotion,pivot:.23,wind:.046};
  const fernMotion={...shrubMotion,pivot:.475,bend:.23};
  const plantArt=new WeakMap();
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');

  function stems(im,profile,count,spread){
    let cached=plantArt.get(im);
    if(!cached){cached=new Map();plantArt.set(im,cached);}
    const key=profile.pivot+':'+count+':'+spread;
    if(cached.has(key))return cached.get(key);
    const split=Math.round(im.height*profile.pivot),parts=[];
    for(let i=0;i<count;i++){
      const u=(i+.5)/count;
      const slant=(.5-u)*spread;
      const pad=.22/count;
      const left=Math.max(0,Math.floor((i/count-pad+Math.min(0,slant))*im.width));
      const right=Math.min(im.width,Math.ceil(((i+1)/count+pad+Math.max(0,slant))*im.width));
      const width=right-left;
      const tile=document.createElement?.('canvas');
      const ctx=tile?.getContext('2d');
      if(ctx){
        tile.width=width;tile.height=split;
        ctx.drawImage(im,left,0,width,split,0,0,width,split);
        // Soften the borders in the actual direction of this branch.
        const x0=(i/count-pad)*im.width-left;
        const slope=slant*im.width/split;
        const dx=(1/count+2*pad)*im.width/(1+slope*slope);
        const mask=ctx.createLinearGradient(x0,0,x0+dx,-slope*dx);
        mask.addColorStop(0,i===0?'#fff':'#fff0');mask.addColorStop(.12,'#fff');
        mask.addColorStop(.88,'#fff');mask.addColorStop(1,i===count-1?'#fff':'#fff0');
        ctx.globalCompositeOperation='destination-in';ctx.fillStyle=mask;
        ctx.fillRect(0,0,width,split);
      }
      parts.push({sprite:ctx?tile:im,sx:ctx?0:left,left,width,u,
        offset:i*2.39996,rate:1.75+.47*Math.sin(i*3.73+.8)});
    }
    const result={split,parts};
    cached.set(key,result);
    return result;
  }

  // The field can show hundreds of lilies. Cache only their wind poses,
  // indexed by local phase. Contact always uses the individual stem springs.
  const windPoses=new WeakMap();
  function drawLilyPose(c,im,o,phase,count,spread){
    const steps=32,tau=Math.PI*2;
    const frame=(Math.round(phase*steps/tau)%steps+steps)%steps;
    let atlas=windPoses.get(im);
    if(!atlas){
      const canvas=document.createElement('canvas'),w=96,h=Math.round(w*im.height/im.width);
      canvas.width=8*(w+16);canvas.height=4*(h+4);
      const ctx=canvas.getContext('2d');
      if(!ctx)return false;
      atlas={canvas,ctx,w,h,ready:0};
      windPoses.set(im,atlas);
    }
    const {canvas,ctx,w,h}=atlas,x=(frame%8)*(w+16),y=(frame>>3)*(h+4);
    if(!(atlas.ready & (1<<frame))){
      ctx.save();ctx.translate(x+w/2+8,y+2+h*o.anchor);
      drawPlant({t:0},ctx,{x:0,y:0,phase:frame*tau/steps,drawW:w,drawH:h,anchor:o.anchor},im,lilyMotion,count,spread);
      ctx.restore();
      atlas.ready|=1<<frame;
    }
    const sx=o.drawW/w,sy=o.drawH/h;
    c.drawImage(canvas,x,y,w+16,h+4,-o.drawW/2-8*sx,-o.drawH*o.anchor-2*sy,(w+16)*sx,(h+4)*sy);
    return true;
  }

  function drawPlant(g,c,o,im,profile,count,spread){
    const t=g.t||0,phase=o.phase??(o.x*.019+o.y*.011);
    const w=o.drawW,h=o.drawH,top=-o.anchor*h,sign=o.flip?-1:1;
    const actors=contacts(g,o,profile.radius,w*.5);
    const near=actors.length>0;
    const a=o.spring||near?bendPlant(o,actors,t,profile):null;
    const lily=profile===lilyMotion,cycle=t*1.83+phase+(lily&&o.flip?Math.PI:0);
    const responsive=near || a || o.tips?.some(tip=>tip.spring);
    if(o.flower && !responsive && document.createElement
      && drawLilyPose(c,im,o,cycle,count,spread))return;
    const wind=profile.wind*(lily ? .82+.18*Math.cos(2*cycle):.74+.26*Math.sin(t*.73+phase*.21));
    const gust=wind*Math.sin(cycle);
    const {parts,split}=stems(im,profile,count,spread);
    const base=split/im.height*h;
    c.drawImage(im,0,split,im.width,im.height-split,-w/2,top+base,w,h-base);
    const bands=responsive && g.save?.settings?.environmentPerformance!=='on'?3:1;
    for(let i=0;i<parts.length;i++){
      const part=parts[i],p=phase+part.offset;
      // The outside leaves may be in reach while the centre is still untouched.
      let local;
      if(near || o.tips?.[i]?.spring){
        const tips=o.tips ||= [];
        const tip=tips[i] ||= {x:o.x+sign*w*(part.u-.5)*.84,y:o.y};
        local=bendPlant(tip,actors,t,profile);
      }
      const reaction=.36*(a?.x||0)+.64*(local?.x||0);
      const delay=(local?.vx||0)*.023;
      const sway=lily ? wind*(Math.sin(cycle+part.offset)+.22*Math.sin(3*cycle+part.offset*2))
        : wind*(.86*Math.sin(t*part.rate+p)+.37*Math.sin(t*3.65+p*2.3));
      const bend=(lily?1:sign)*(gust*.48+sway)+sign*reaction*(1+.13*Math.cos(p));
      const ripple=lily?Math.sin(2*cycle+part.offset):Math.sin(p+t*2.61);
      const dip=Math.min(.38,.47*(local?.y||0)+reaction*reaction*.56+.38*wind*ripple);
      const left=w*(part.left/im.width-.5),width=w*part.width/im.width;
      let x=0,y=top+base,prev=split;
      for(let j=1;j<=bands;j++){
        const row=Math.round(split*(1-j/bands)),k=1-row/split;
        const nextX=base*k*(bend*(.32+.68*k)-sign*delay*k*k);
        const nextY=top+base*(1-k+dip*k*k);
        const span=y-nextY;
        c.save();c.transform(1,0,(x-nextX)/span,1,x,y);
        c.drawImage(part.sprite,part.sx,row,part.width,prev-row,left,-span,width,span+.3);
        c.restore();x=nextX;y=nextY;prev=row;
      }
    }
  }

  // Coordinates are normalized to the artwork. Each trunk's foot, not the
  // centre of the canopy, is the origin of its collider and depth ordering.
  const groveArt={
    tree1:{foot:.48,fork:.566}, tree2:{foot:.354,fork:.53},
    bush1:{foot:.5}, bush2:{foot:.5}
  };
  const branchMotion={radius:158,bend:.102,stiffness:68,damping:13};

  function plantGrove(seed,half,props,solids){
    const random=randomFor(seed+':grove');
    const plants=[];
    function place(key,x,y){
      const shape=DEFINITIONS[3].objects[key],tree=shape.solid;
      const scale=.9+.21*random(),w=shape.w*scale,h=shape.h*scale;
      const top=y-h*shape.anchor,bottom=top+h;
      if(top<=DUMMY_CLEARING.laneHalfHeight+12 && bottom>=-DUMMY_CLEARING.laneHalfHeight-12)return;
      if(solids.some(o=>Math.hypot(x-o.x,y-o.y)<(tree?126:64)+o.r))return;
      if(plants.some(o=>Math.hypot(x-o.x,y-o.y)<(tree?320:98)))return;
      const rx=shape.rx*scale,ry=shape.ry*scale;
      const o={__cherriftCleanWorld:true,cherriftMapObject:true,reworkMap:true,worldId:0,
        kind:'rework_'+key,objectKey:key,assetKey:'rework_0_'+key,grove:true,
        x,y,drawW:w,drawH:h,boxW:w,boxH:h,anchor:shape.anchor,solid:tree,rx,ry,r:rx,
        collisionRadius:rx,flip:random()<.5,alpha:1,phase:random()*Math.PI*2};
      props.push(o);plants.push(o);if(tree)solids.push(o);
      return true;
    }
    // A pair of small groves within walking distance of the starting lane.
    for(const side of [-1,1]){
      const y=side<0?-580:715;
      for(const sign of [-1,1]){
        for(let i=0;i<5;i++)if(place(sign<0?'tree1':'tree2',sign*(205+i*55),y+side*i*55))break;
      }
    }
    for(let i=0;i<20;i++)for(let n=0;n<24;n++){
      const side=i%2?1:-1;
      if(place(random()<.5?'tree1':'tree2',(random()*2-1)*(half-180),side*(720+random()*(half-880))))break;
    }
    for(const side of [-1,1]){
      place('bush1',-62,side*555);place('bush2',65,side*616);
    }
    for(let i=0;i<52;i++)for(let n=0;n<12;n++){
      if(place(random()<.5?'bush1':'bush2',(random()*2-1)*(half-90),(i%2?1:-1)*(555+random()*(half-655))))break;
    }
    return plants;
  }

  // Open just the foot of each plant, preserving the existing seeded lily field.
  function clearRoots(chunks,plants){
    let removed=0;
    for(const p of plants){
      const rx=p.drawW*(p.solid ? .25 : .43),ry=p.solid?35:29;
      for(let y=Math.floor((p.y-ry)/256);y<=Math.floor((p.y+ry)/256);y++)
        for(let x=Math.floor((p.x-rx)/256);x<=Math.floor((p.x+rx)/256);x++){
          const list=chunks.get(x+','+y);
          if(!list)continue;
          for(let i=list.length-1;i>=0;i--){
            const o=list[i];
            if(((o.x-p.x)/rx)**2+((o.y-p.y)/ry)**2<1){list.splice(i,1);removed++;}
          }
        }
    }
    return removed;
  }

  // Reuse a single canopy buffer. Outer branches flex vertically before
  // the crown bends sideways, leaving the central fork pinned in both axes.
  let branchBuffer;
  function drawTree(g,c,o,im,forkHeight){
    const w=o.drawW,h=o.drawH,left=-(o.grove?groveArt[o.objectKey].foot:.5)*w,top=-o.anchor*h;
    const t=g.t||0,phase=o.phase??(o.x*.019+o.y*.011),sign=o.flip?-1:1;
    const a=bendPlant(o,contacts(g,o,branchMotion.radius),t,branchMotion);
    const gust=.72+.27*Math.sin(t*.72+o.x*.003+o.y*.005);
    const sway=sign*(gust*(.043*Math.sin(t*1.48+phase)+.014*Math.sin(t*2.7+phase*.6))+(a?.x||0));
    const split=Math.round(forkHeight*im.height),height=h*split/im.height;
    const base=top+height;
    // This draw never receives a wind or contact transform.
    c.drawImage(im,0,split,im.width,im.height-split,left,base,w,h-height);
    const simple=g.save?.settings?.environmentPerformance==='on'||g.save?.settings?.effectQuality==='low';
    let source=im,offset=0;
    if(!simple && document.createElement){
      if(!branchBuffer){
        const canvas=document.createElement('canvas');
        canvas.width=384;canvas.height=224;
        branchBuffer=canvas.getContext('2d');
      }
      const b=branchBuffer;
      if(b && im.width<=384 && split+16<=224){
        source=b.canvas;offset=8;
        b.clearRect(0,0,384,224);
        const load=(a?.y||0)*.26,lag=(a?.vx||0)*.025;
        const fork=.5,cols=12;
        let x=0,dy=0;
        for(let i=0;i<=cols;i++){
          const u=i/cols,d=(u-fork)*2;
          const flutter=gust*(.019*Math.sin(t*2.1+phase+d*2)+.008*Math.sin(t*3.6+phase*2-d));
          const end=Math.round(im.width*u),next=split*d*d*(flutter+load+d*(sway*.22-lag));
          if(i){
            b.save();b.translate(x,offset+dy);b.transform(1,(next-dy)/(end-x),0,1,0,0);
            b.drawImage(im,x,0,end-x,split,0,0,end-x,split);b.restore();
          }
          x=end;dy=next;
        }
      }
    }
    const bands=simple?3:7;
    let x=0,y=base,prev=split;
    for(let i=1;i<=bands;i++){
      const row=Math.round(split*(1-i/bands)),k=1-row/split;
      const dx=height*k*(sway*(.62+.38*k)+k*.011*Math.sin(t*2.4+phase-k)-sign*k*(a?.vx||0)*.022);
      const nextY=base-height*k*(1-k*((a?.y||0)*.21+sway*sway*.5));
      const span=y-nextY;
      c.save();c.translate(x,y);c.transform(1,0,(x-dx)/span,1,0,0);
      c.drawImage(source,0,offset+row,im.width,prev-row,left,-span,w,span+.3);
      c.restore();x=dx;y=nextY;prev=row;
    }
  }

  // Match the displayed sprite. Some biomes reuse the same logical spawn
  // for very different art (notably moonlit ferns and desert palms).
  function drawVegetation(g,c,o,im,variant){
    const key=o.objectKey,world=o.worldId;
    if(g.save?.settings?.reducedMotion || reduced?.matches)return false;
    const palm=world===5 && (variant==='prop0'||variant==='prop1');
    if(palm || /^tree/.test(key)){
      const fork=palm ? .46:
        o.grove?groveArt[key].fork:
        world===3?(variant==='prop0' ? .44:.34):
        world===6||world===4 ? .54:
        variant==='sakura' ? .60:world===2&&variant==='prop0' ? .51:.57;
      drawTree(g,c,o,im,fork);
      return true;
    }
    let profile,count,spread;
    if(world===2 && variant==='prop1'){
      // The luminous mushrooms begin below the upper fern fronds.
      profile=fernMotion;count=4;spread=.32;
    }else if(world===2 && variant==='prop3'){
      profile=shrubMotion;count=o.drawW>95?6:4;spread=.32;
    }else if(key==='barrelCactus' || key==='pricklyPear'){
      profile=cactusBloom;count=3;spread=.1;
    }else if(o.flower){
      profile=lilyMotion;
      count=/Single/.test(key)?1:/Buds|Double/.test(key)?2:3;
      spread=.38;
    }else if(/^grass/.test(key) || (world===3 && variant==='prop3')){
      profile=grassMotion;count=Math.max(4,Math.min(10,Math.round(o.drawW/17)));spread=variant==='prop3' ? .025 : .32;
    }else if(/^flower/.test(key)){
      profile=bloomMotion;count=o.drawW>85?6:3;spread=o.springKey ? .03:.24;
    }else if(/^bush/.test(key)){
      profile=world===4?twigMotion:shrubMotion;count=o.drawW>95?6:4;spread=.18;
    }else if(key==='deadBush'){
      profile=twigMotion;count=4;spread=.26;
    }else return false;
    drawPlant(g,c,o,im,profile,count,spread);
    return true;
  }
  window.CHERRIFT_VEGETATION=Object.freeze({draw:drawVegetation});

  // Preserve the full-width, 900-unit testing lane around the dummy.
  const DUMMY_CLEARING = Object.freeze({x:150,y:0,laneHalfHeight:450});
  const PROFILES = Object.freeze({low:{dpr:1},medium:{dpr:1.25},high:{dpr:1.5}});
  const randomFor = seed => {
    let s=2166136261;
    for(const ch of String(seed))s=Math.imul(s^ch.charCodeAt(0),16777619);
    return ()=>{s+=0x6D2B79F5;let n=s;n=Math.imul(n^n>>>15,n|1);n^=n+Math.imul(n^n>>>7,n|61);return ((n^n>>>14)>>>0)/4294967296;};
  };
  // Sprite, width, height and footpoint. World geometry stays on the original
  // object (including the two separate collision shapes under the red arch).
  const scenery={
    3:{
      tree1:[0,302,201,.93],tree2:[0,234,156,.93],
      grass1:[1,65,58,.88],grass2:[3,148,61,.87],bush1:[3,182,75,.87],
      stump:[2,105,54,.8]
    },
    4:{
      butte:[0,226,97,.74],rock2:[0,144,62,.74],pricklyPear:[1,80,80,.92],
      rock1:[2,112,71,.76],bush:[3,83,64,.89]
    },
    5:{
      cactus1:[0,151,189,.94],cactus2:[1,114,126,.94],
      rock1:[2,123,70,.79],rockSmall:[2,59,34,.79],
      flower:[3,61,43,.86],grass:[3,42,29,.86]
    }
  };
  // The new dark sprites are tightly cropped. Align their bases to the existing
  // world-space collision ellipses independently of the old transparent padding.
  const darkRuins={
    pillar1:[102,188,.89],pillar2:[110,112,.84],wall:[168,130,.75],fallenPillar:[121,89,.75],
    statue1:[154,183,.87],statue2:[150,169,.87],runestone:[102,132,.87],tree:[221,232,.91],
    crystal:[84,91,.83],crystalSmall:[62,53,.85],crystalTiny:[44,22,.8],deadBush:[59,54,.88],
    rock1:[85,84,.81],rock2:[98,81,.8],rubble:[53,30,.73],bones:[74,41,.8]
  };
  function dressTerrain(world,props,solids,seed,half){
    const rand=randomFor('landscape:'+seed);
    const surface={dx:Math.floor(rand()*1024),dy:Math.floor(rand()*1024)};
    const groups=solids.filter(o=>world===6?/^(pillar|wall|tree|runestone|statue)/.test(o.objectKey):scenery[world][o.objectKey]);
    const grassBanks=[];
    for(const o of props){
      const style=scenery[world]?.[o.objectKey];
      if(world===6){
        const [width,height,anchor]=darkRuins[o.objectKey];
        o.drawW=width;o.drawH=height;o.anchor=anchor;
      }
      if(style){
        const [index,w,h,foot]=style,scale=o.solid?1:.8+rand()*.4;
        o.terrainKey='prop'+index;
        o.drawW=w*scale;o.drawH=h*scale;o.anchor=foot;
      }
      // Cluster some soft vegetation and debris near trees and rocks.
      // The independent art seed never consumes the obstacle placement RNG.
      if(world===3&&o.terrainKey==='prop3')grassBanks.push(o);
      if(world===6&&o.objectKey==='crystalSmall'&&groups.length){
        const pillar=groups.shift();
        o.x=pillar.x+(rand()<.5?-1:1)*(pillar.rx+20);
        o.y=pillar.y+pillar.ry;
        continue;
      }
      if(o.solid||!groups.length||rand()>.52||/^dune/.test(o.objectKey))continue;
      const near=groups[Math.floor(rand()*groups.length)],angle=rand()*Math.PI*2;
      const x=near.x+Math.cos(angle)*(near.rx+38+rand()*65);
      const y=near.y+Math.sin(angle)*(near.ry+18+rand()*37);
      if(Math.abs(x)<half-50&&Math.abs(y)<half-50&&Math.hypot(x,y)>130){
        o.x=x;o.y=y;
      }
    }
    // Alternate isolated tufts with staggered banks of windblown grass.
    for(let i=1;i<grassBanks.length;i++){
      if(i%3===0)continue;
      const base=grassBanks[i-1],o=grassBanks[i];
      const x=base.x+base.drawW*(.55+rand()*.28),y=base.y+rand()*55-35;
      if(Math.abs(x)>half-80||Math.abs(y)>half-80||Math.hypot(x,y)<170)continue;
      o.x=x;o.y=y;o.flip=base.flip;
    }
    return surface;
  }
  function makeMap(world,def) {
    const training=world===0,cache=new Map();let revision=0;
    const profile=g=>Object.hasOwn(PROFILES,g?.save?.settings?.effectQuality)?g.save.settings.effectQuality:'medium';
    const isWorld=g=>training?!!(g?.stage||g?.getSelectedStage?.())?.training:Number((g?.stage||g?.getSelectedStage?.())?.world)===world;
    const boundary=()=>Math.max(1200,Number(window.CHERRIFT_CONFIG?.worldSize||4200)/2)-200;
    const spec=Object.freeze({ground:def.root+'high/ground.webp',objects:Object.freeze(Object.fromEntries(Object.entries(def.objects).map(([k,v])=>[k,Object.freeze({...v,src:def.root+'high/'+k+'.webp'})])))});
    function image(src) {
      return new Promise((resolve,reject)=>{
        const im=new Image();let done=false;
        const timer=setTimeout(()=>finish(new Error('Map image timed out: '+src)),12000);
        function finish(error){if(done)return;done=true;clearTimeout(timer);im.onload=null;im.onerror=null;error?reject(error):resolve(im);}
        im.decoding='async';im.onload=()=>Promise.resolve(im.decode?.()).then(()=>finish(),finish);
        im.onerror=()=>finish(new Error('Map image unavailable: '+src));im.src=src;
      });
    }
    function load(tier) {
      if(!Object.hasOwn(PROFILES,tier))tier='medium';
      if(!cache.has(tier)){
        const dark=world===6&&window.CHERRIFT_TERRAIN;
        const keys=Object.keys(def.objects);
        if(!dark)keys.unshift('ground');
        const folder=dark?'classic/dark/':tier+'/';
        const layers=keys.map(async key=>[key,await image(def.root+folder+key+'.webp')]);
        if(training)for(const key of Object.keys(groveArt)){
          layers.push(image(DEFINITIONS[3].root+folder+key+'.webp').then(im=>[key,im]));
        }
        if(dark){
          layers.push(image(def.root+'classic/dark/turf.webp').then(im=>['turf',im]));
        }else if(!training&&window.CHERRIFT_TERRAIN)layers.push(...window.CHERRIFT_TERRAIN.classicArt(def.root,image));
        const work=Promise.all(layers)
          .then(entries=>({world,tier,images:new Map(entries),patterns:new WeakMap()})).catch(error=>{if(cache.get(tier)===work)cache.delete(tier);throw error;});
        cache.set(tier,work);
      }
      return cache.get(tier);
    }
    async function selectArt(g) {
      const token=++revision,tier=profile(g),art=await load(tier);
      if(token!==revision||!isWorld(g)||profile(g)!==tier)return false;
      g.__reworkArt=art;g.__cherriftNeedsRender=true;
      for(const key of cache.keys())if(key!==tier)cache.delete(key);
      applyResolution(g);return true;
    }
    function collides(g,x=g.player?.x,y=g.player?.y) {
      const r=Number(g.player?.r)||18;
      const hit=(cx,cy,rx,ry)=>((x-cx)/(rx+r))**2+((y-cy)/(ry+r))**2<1;
      for(const o of g.__cherriftCleanSolidObjects||[]){
        if(o.collisionParts){
          for(const p of o.collisionParts)if(hit(o.x+p.x*o.drawW,o.y+(p.y||0)*o.drawH,p.rx,p.ry))return true;
        }else if(hit(o.x,o.y,o.rx,o.ry))return true;
      }
      return false;
    }
    function object(key,x,y,random) {
      const v=def.objects[key];return {__cherriftCleanWorld:true,cherriftMapObject:true,reworkMap:true,worldId:world,
        kind:'rework_'+key,objectKey:key,assetKey:'rework_'+world+'_'+key,x,y,drawW:v.w,drawH:v.h,boxW:v.w,boxH:v.h,
        anchor:v.anchor,solid:v.solid,rx:v.rx,ry:v.ry,r:Math.max(v.rx,v.ry),collisionRadius:Math.max(v.rx,v.ry),
        collisionParts:v.collisionParts,flip:random()<.5,alpha:1};
    }
    function build(g,seed=g.__reworkMap?.world===world?g.__reworkMap.seed:window.crypto?.randomUUID?.()||Date.now()+'-'+Math.random()) {
      const random=randomFor(seed+':'+g.stage?.id),half=boundary(),props=[],solids=[];
      for(const [key,v] of Object.entries(def.objects))for(let i=0;i<v.count;i++) {
        for(let attempt=0;attempt<100;attempt++) {
          const ruinsEdge=world===6&&key==='wall'&&i===0&&attempt<10;
          const opening=ruinsEdge||(i===0&&attempt<10&&key===({3:'tree1',4:'butte',5:'cactus1',6:'pillar1'})[world]);
          const side=ruinsEdge?-Math.sign(solids[0].x):opening?(random()<.5?-1:1):0;
          const x=opening?side*(360+random()*110):(random()*2-1)*(half-80);
          const y=opening?random()*340-120:(random()*2-1)*(half-80);
          if(Math.hypot(x,y)<(v.solid?340:100))continue;
          if(v.solid&&solids.some(o=>Math.hypot(x-o.x,y-o.y)<Math.max(v.rx,v.ry,45)+o.r+70))continue;
          const o=object(key,x,y,random);props.push(o);if(o.solid)solids.push(o);break;
        }
      }
      const chunks=new Map();let flowerCount=0;
      if(training) {
        const keys=['lilySingle1','lilySingle2','lilyDouble','lilyBuds','lilyClump1','lilyClump2','lilyClump3','lilyClump4','lilyLow','lilyTall'];
        const weights=[8,8,12,4,16,14,12,8,10,8],total=weights.reduce((a,b)=>a+b,0);
        for(let y=-half;y<=half;y+=28)for(let x=-half;x<=half;x+=28) {
          if(random()>.94)continue;
          const px=x+(random()-.5)*28*.84,py=y+(random()-.5)*28*.84;
          if(solids.some(o=>((px-o.x)/(o.rx+20))**2+((py-o.y)/(o.ry+16))**2<1))continue;
          let n=random()*total,index=0;while(index<weights.length-1&&n>=weights[index])n-=weights[index++];
          const o=object(keys[index],px,py,random),scale=.85+random()*.30;
          o.drawW*=scale;o.drawH*=scale;o.flower=true;
          // Remove complete lily sprites, including overhanging petals, from
          // the horizontal testing lane. Other worlds retain their placement.
          const top=o.y-o.drawH*o.anchor,bottom=o.y+o.drawH*(1-o.anchor);
          if(top<=DUMMY_CLEARING.y+DUMMY_CLEARING.laneHalfHeight&&bottom>=DUMMY_CLEARING.y-DUMMY_CLEARING.laneHalfHeight)continue;
          const chunk=Math.floor(px/256)+','+Math.floor(py/256);
          if(!chunks.has(chunk))chunks.set(chunk,[]);chunks.get(chunk).push(o);flowerCount++;
        }
      }
      if(training)flowerCount-=clearRoots(chunks,plantGrove(seed,half,props,solids));
      g.obstacles=props;g.__cherriftCleanSolidObjects=solids;g.__cherriftCleanWorld=world;
      g.__reworkMap={world,seed,chunks,flowerCount};
      if(!training)g.__reworkMap.surface=dressTerrain(world,props,solids,seed+':'+g.stage?.id,half);
      window.CHERRIFT_REACTIVE_FOLIAGE?.refresh?.(g);return props;
    }
    function visible(g,o,margin=260) {
      const z=g.zoom||1,cam=g.camera||{x:0,y:0};
      return Math.abs(o.x-cam.x)<g.w/z/2+margin&&Math.abs(o.y-cam.y)<g.h/z/2+margin;
    }
    function visibleFlowers(g) {
      const chunks=g.__reworkMap?.chunks;if(!chunks?.size)return [];
      const z=g.zoom||1,cam=g.camera||{x:0,y:0},wx=g.w/z/2+120,hy=g.h/z/2+120,out=[];
      for(let cy=Math.floor((cam.y-hy)/256);cy<=Math.floor((cam.y+hy)/256);cy++)
        for(let cx=Math.floor((cam.x-wx)/256);cx<=Math.floor((cam.x+wx)/256);cx++)
          for(const o of chunks.get(cx+','+cy)||[])if(visible(g,o,120))out.push(o);
      return out;
    }
    function drawGround(g,c,zoom=1) {
      const art=g.__reworkArt?.world===world?g.__reworkArt:null,im=art?.images.get('ground');
      const surface=g.__reworkMap?.surface,turf=art?.images.get('turf');
      if(surface&&turf&&window.CHERRIFT_TERRAIN){
        const x=g.w/zoom/2+8,y=g.h/zoom/2+8;
        c.save();c.imageSmoothingQuality='low';
        window.CHERRIFT_TERRAIN.drawFloor(c,surface,turf,null,g.camera.x-x,g.camera.y-y,g.camera.x+x,g.camera.y+y);
        c.restore();return;
      }
      c.save();c.fillStyle=training?'#24272a':world===4?'#a35b42':world===5?'#c7ab73':world===6?'#343139':'#9e914f';
      if(im) {
        let pattern=art.patterns.get(c);
        if(!pattern) {
          const tile=document.createElement('canvas');tile.width=im.width*2;tile.height=im.height*2;const t=tile.getContext('2d');
          for(let row=0;row<2;row++)for(let col=0;col<2;col++){t.save();t.translate(col?im.width*2:0,row?im.height*2:0);t.scale(col?-1:1,row?-1:1);t.drawImage(im,0,0);t.restore();}
          pattern=c.createPattern(tile,'repeat');pattern?.setTransform?.({a:384/im.width,b:0,c:0,d:384/im.height,e:0,f:0});if(pattern)art.patterns.set(c,pattern);
        }
        if(pattern)c.fillStyle=pattern;
      }
      c.fillRect(g.camera.x-g.w/zoom/2-8,g.camera.y-g.h/zoom/2-8,g.w/zoom+16,g.h/zoom+16);c.restore();
    }
    function drawObject(g,c,o) {
      if(!o?.reworkMap||o.worldId!==world||!visible(g,o))return;
      const images=g.__reworkArt?.world===world?g.__reworkArt.images:null;
      const im=images?.get(o.terrainKey)||images?.get(o.objectKey);if(!im)return;
      const top=o.y-o.drawH*o.anchor;
      let overlap=false;
      if(o.flower||o.grove||o.drawH>90){
        const center=o.grove?o.x+(o.flip?-1:1)*(.5-groveArt[o.objectKey].foot)*o.drawW:o.x;
        const behind=p=>p&&p.y<o.y&&p.y>top&&Math.abs(p.x-center)<o.drawW*.42;
        overlap=!!(behind(g.player)||(g.enemies||[]).some(behind)||(g.trainingDummiesV094||[]).some(behind));
      }
      c.save();c.globalAlpha=overlap ? .4 : 1;c.translate(o.x,o.y);if(o.flip)c.scale(-1,1);
      if(o.terrainKey||world===6)c.imageSmoothingQuality='low';
      const variant=o.terrainKey && images.get(o.terrainKey)?o.terrainKey:null;
      if(!drawVegetation(g,c,o,im,variant)){
        const foot=o.grove?groveArt[o.objectKey].foot:.5;
        c.drawImage(im,-o.drawW*foot,-o.drawH*o.anchor,o.drawW,o.drawH);
      }
      c.restore();
    }
    function drawWorld(g,c) {
      g.zoom=Math.max(1.05,Math.min(1.72,Number(g.__cameraZoomV085)||Number(g.zoom)||1.14));
      c.save();c.translate(g.w/2,g.h/2);c.scale(g.zoom,g.zoom);c.translate(-g.camera.x,-g.camera.y);drawGround(g,c,g.zoom);
      if(training && g.__reworkMap?.world===0) {
        c.save();c.strokeStyle="#71233b55";c.lineWidth=2;
        c.setLineDash([12,10]);
        for(const y of [-DUMMY_CLEARING.laneHalfHeight,DUMMY_CLEARING.laneHalfHeight]){
          c.beginPath();c.moveTo(g.camera.x-g.w,y);c.lineTo(g.camera.x+g.w,y);c.stroke();
        }
        c.translate(DUMMY_CLEARING.x,DUMMY_CLEARING.y);
        c.strokeStyle="#64334444";
        for(const r of [112,172]){
          c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
        }
        c.restore();
      }
      window.CHERRIFT_LIGHTING?.ground(g,c);
window.CHERRIFT_ENVIRONMENT?.ground(g,c);
      const floor=[],sorted=[];
      const gather=o=>{if(visible(g,o))(o.reworkMap&&!o.flower&&!o.solid&&/grass|bones|pebbles|rubble|moss/.test(o.objectKey)?floor:sorted).push(o);};
      for(const list of [g.obstacles,visibleFlowers(g),g.pickups,g.enemies,g.bullets,g.effects])for(const o of list||[])gather(o);
      window.CHERRIFT_ELEMENTAL?.gatherVisuals?.(g,gather);
      if(g.player)gather(g.player);
      if(training && g.__reworkMap?.world===0){
        c.save();c.fillStyle="#290f231f";c.beginPath();
        for(const o of sorted)if(o.flower || o.solid || o.grove){
          const rx=o.drawW*(o.grove && o.solid ? .24 : .33);
          c.moveTo(o.x+rx,o.y);c.ellipse(o.x,o.y,rx,o.grove?rx*.31:4,0,0,Math.PI*2);
        }
        c.fill();c.restore();
      }
      for(const o of floor)drawObject(g,c,o);
      window.CHERRIFT_SAKURA_DANCE_VFX?.drawFootsteps(g,c);
      const art=window.CHERRIFT_ENCOUNTER_ART;
      art?.floor(g,c);
      sorted.sort((a,b)=>(a.y||0)-(b.y||0));
      for(const o of sorted) {
        if(o.reworkMap)drawObject(g,c,o);else if(!art?.topLayer(o))g.drawObj(c,o);
      }
      art?.overlay(g,c,sorted);
      c.restore();
    }
    function applyResolution(g) {
      if(!g.canvas||!isWorld(g))return;
      const qualityDpr=PROFILES[profile(g)].dpr;
      const dpr=g.getRenderDpr?.(qualityDpr) ?? Math.min(Number(window.devicePixelRatio)||1,qualityDpr);
      if(g.dpr!==dpr){g.dpr=dpr;g.resize?.();}
    }
    document.addEventListener('change',event=>{
      if(event.target?.id!=='effectQualityV085')return;
      setTimeout(()=>{const g=window.UI?.game;if(g?.mode!=='menu'&&isWorld(g))selectArt(g).catch(e=>{console.error(e);window.UI?.toast?.('A pálya grafikája nem tölthető be. Próbáld újra.');});},0);
    });
    async function prepare(g) {
      const token=++revision,tier=profile(g);
      const art=await load(tier);
      if(token!==revision)return;
      g.__reworkArt=art;
      for(const key of cache.keys())if(key!==tier)cache.delete(key);
      g.__reworkMap=null; // One new placement seed per run; tier switches retain geometry.
    }
    function releaseCache(){++revision;cache.clear();}
    return Object.freeze({spec,splash:def.root+'medium/splash.webp',profiles:PROFILES,profile,isWorld,boundary,load,selectArt,prepare,releaseCache,build,collides,drawGround,drawObject,drawWorld,applyResolution,visibleFlowers});
  }
  window.CHERRIFT_REWORK_MAPS=Object.freeze(Object.fromEntries(Object.entries(DEFINITIONS).map(([w,def])=>[w,makeMap(Number(w),def)])));
})();
