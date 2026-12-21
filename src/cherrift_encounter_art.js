/* Gameplay visual layers. Render warnings in world coordinates with the same
   camera and zoom as the character. No collision or reward decisions here. */
(() => {
  'use strict';
  const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const quiet=g=>!!(g.save?.settings?.reducedMotion||motion?.matches);
  const low=g=>g.save?.settings?.effectQuality==='low';
  const tau=Math.PI*2;
  const cap=x=>Math.min(1,Math.max(0,x));
  const {view}=window.CHERRIFT_ENCOUNTER;
  const tiles=new Map();
  function tile(key,size,paint){
    if(tiles.has(key))return tiles.get(key);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const c=canvas.getContext('2d');
    c.translate(size/2,size/2);
    paint(c);
    tiles.set(key,canvas);
    return canvas;
  }
  function image(name){
    const im=new Image();im.src='assets/'+name;
    return im;
  }
  const coin=image('ui/currency/high/ccoin.webp');
  const potion=image('items/sakura_potion.png');
  const crown=image('ui/sakura-elegance/high/icons/icon-square-crown.webp');
  function stamp(c,img,x,y,w,h,ang=0,opacity=1){
    if(!img||img.naturalWidth===0||!(w>0&&h>0&&opacity>0))return;
    c.save();c.translate(x,y);
    if(ang)c.rotate(ang);
    c.globalAlpha*=cap(opacity);
    c.drawImage(img,-w/2,-h/2,w,h);
    c.restore();
  }
  const glow=(c,color,x,y,w,h,alpha=1,angle=0,shape='light')=>
    stamp(c,window.CHERRIFT_FEEL.sprite(shape,color),x,y,w,h,angle,alpha);
  function polygon(c,points,fill,outline,width=1){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();
    if(outline){c.strokeStyle=outline;c.lineWidth=width;c.stroke();}
    if(fill){c.fillStyle=fill;c.fill();}
  }
  function metal(c,colors,h){
    const gradient=c.createLinearGradient(0,-h,0,h);
    colors.forEach((v,i)=>gradient.addColorStop(i/(colors.length-1),v));
    return gradient;
  }
  const gold=['#fff5b0','#ffb43d','#fffbd5','#f49324','#9f4b24'];
  function keyIcon(){
    return tile('key',96,c=>{
      c.rotate(-.8);
      polygon(c,[-8,-7,8,-7,8,14,20,14,20,23,8,23,8,28,17,28,17,37,-8,37],metal(c,gold,36),'#602037',5);
      polygon(c,[0,-43,12,-33,21,-24,18,-11,0,1,-18,-11,-21,-24,-12,-33],metal(c,gold,37),'#652344',4);
      polygon(c,[0,-34,11,-22,0,-10,-11,-22],'#f33587','#8c3453',3);
      polygon(c,[0,-33,8,-22,-9,-22],'#ffcbec');
    });
  }
  function crystal(big){
    return tile(big?'bright':'small',96,c=>{
      const facets=big?['#6f114b','#ff419e','#ff8bb2','#ffd9ed']:['#43227f','#9262ff','#64ceff','#e1faff'];
      polygon(c,[0,-42,27,-11,21,21,0,42,-21,21,-27,-11],facets[1],facets[0],6);
      polygon(c,[0,-40,-25,-10,-8,-4,9,-14],facets[3]);
      polygon(c,[0,-40,9,-14,25,-10],facets[2]);
      polygon(c,[-25,-10,-8,-4,0,39,-20,19],facets[0]);
      polygon(c,[-8,-4,9,-14,0,39],facets[2]);
      polygon(c,[9,-14,25,-10,20,19,0,39],facets[1]);
      polygon(c,[25,-10,20,19,0,39],facets[0]);
      polygon(c,[-20,-12,-7,-24,-10,-13,4,-10,-9,-6,-12,6,-14,-7],'#ffffff');
    });
  }
  const rarity={Common:'#fff5ed',Uncommon:'#6ff799',Rare:'#57bcff',Epic:'#c477ff','Epic+':'#d684ff',
    Legendary:'#ffd353','Legendary+':'#ffb932',Mythical:'#ff3b76',Extreme:'#ffa2f7'};
  // Gear goes straight into inventory. This beacon belongs to the existing
  // gearDropText event, never to another collectible.
  function gear(g,c,o){
    const tint=rarity[o.rarity]||rarity.Common;
    const t=cap(o.t/o.life),alpha=Math.min(1,t*12,(1-t)*4);
    const valuable=/Legendary|Mythical|Extreme/.test(o.rarity);
    const rise=quiet(g)?0:18*(1-(1-t)**3);
    const height=valuable?108:o.rarity==='Common'?25:55;
    c.save();
    c.translate(o.x,o.y+12);
    c.globalAlpha*=alpha;
    glow(c,tint,0,0,height,22,.86);
    glow(c,tint,0,-height*.4,1.2*height,valuable?28:17,.95,-Math.PI/2,'blade');
    if(o.rarity==='Extreme'){
      for(const side of [-1,1])glow(c,'#90dcff',side*8,-37,91,16,.91,-Math.PI/2+side*.23,'blade');
    }
    glow(c,tint,0,-5,valuable?50:29,35,.96,quiet(g)?0:t*2,'spark');
    const y=-height*.57-13-rise;
    c.font='800 14px system-ui, sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    const label=String(o.value||'Gear'),w=c.measureText(label).width/2+10;
    c.translate(0,y);
    polygon(c,[-w-6,0,-w,-11,w,-11,w+6,0,w,11,-w,11],'#240f22eb',tint,1.4);
    c.fillStyle=tint;c.fillText(label,0,0);
    c.restore();
    return true;
  }
  function pickup(g,c,o){
    if(g.stage?.training||o.bossDropV089)return false;
    const xp=o.type==='xp',key=o.type==='key',hp=o.type==='hp',big=xp&&o.value>=5;
    if(!xp&&!key&&!hp&&o.type!=='coin')return false;
    const art=xp?crystal(big):key?keyIcon():hp?potion:coin;
    if(art.naturalWidth===0)return false;
    const phase=o.phaseV089||0,t=quiet(g)?0:g.t;
    const size=xp?(big?26:18):key?32:hp?29:22;
    const tint=rarity[o.rarity]||(xp?(big?'#ff59a6':'#9577ff'):hp?'#ff5984':'#ffc852');
    const moving=o.magnet&&g.t-o.magnet.start<1 && !quiet(g);
    const x=o.x,y=o.y-(moving?3:5+Math.sin(phase+t*3)*2.5);
    const tilt=xp||key?Math.sin(phase+t*3)*.17:0;
    if(!low(g)||!xp||big)glow(c,tint,x,y,size*2.15,size*2.15,.66);
    if(moving){
      const a=Math.atan2(g.player.y-y,g.player.x-x);
      glow(c,tint,x-Math.cos(a)*13,y-Math.sin(a)*13,51,13,.83,a,'blade');
    }else{
      glow(c,'#301932',x,o.y+5,size*1.35,8,.52);
      if(key||o.rarity && !['Common','Uncommon'].includes(o.rarity)){
        const high=/Legendary|Mythical|Extreme/.test(o.rarity||'');
        const h=high?100:54;
        glow(c,tint,x,y-h*.26,h,18,.87,-Math.PI/2,'blade');
        if(o.rarity==='Extreme')glow(c,'#93e7ff',x,y-24,72,16,.91,-1.37,'blade');
      }
    }
    const w=xp?size*(.84+.16*Math.cos(phase+t*4)):size;
    stamp(c,art,x,y,w,size,tilt);
    const spark=Math.max(0,Math.sin(t*4+phase))**9;
    if(!low(g)&&!moving&&spark>.04)glow(c,'#fff2e3',x-3,y-size*.25,16,16,spark,t,'spark');
    return true;
  }
  function seal(arcane){
    return tile(arcane?'glyph':'rupture',256,c=>{
      const tint=arcane?'#f547a5':'#ff511f';
      const haze=c.createRadialGradient(0,0,0,0,0,123);
      haze.addColorStop(0,'#47153047');haze.addColorStop(.7,tint+'5e');
      haze.addColorStop(.9,tint+'a6');haze.addColorStop(1,tint+'00');
      c.fillStyle=haze;c.fillRect(-128,-128,256,256);
      const spokes=arcane?12:18;
      for(let i=0;i<spokes;i++){
        c.rotate(tau/spokes);
        const j=arcane?0:Math.sin(i*17)*11;
        polygon(c,[-16,106,-3,99+j,0,89+j,4,99+j,16,106,0,117],metal(c,['#ffd19d',tint],107),'#712238',3);
        polygon(c,[-15,108,0,109,14,105,0,113],'#fff4c0');
        if(arcane){
          polygon(c,[-16,61,0,84,16,61,0,i%2?54:24],null,'#ffc1de',2.4);
          polygon(c,[0,76,6,63,0,51,-6,63],'#ffe4b9');
        }else if(i%2===0){
          polygon(c,[0,99,-8,75+j,2,63,-7,22+j,7,63,-3,76+j,8,96],'#ffb668','#ad231b',2);
        }
      }
    });
  }
  function lane(c,x,y,angle,length,width,k,elite){
    c.save();c.translate(x,y);c.rotate(angle);
    const grad=c.createLinearGradient(0,0,length,0);
    grad.addColorStop(0,'#63072310');grad.addColorStop(.7,'#a7102eaa');grad.addColorStop(1,'#ff553070');
    polygon(c,[0,-width*.36,length*.78,-width*.63,length,0,length*.78,width*.63,0,width*.36],grad);
    glow(c,'#ff5935',length*.58,0,length*1.13,width*1.35,.8,0,'blade');
    const edge=elite?'#fff39c':'#ffcbad';
    for(let i=1;i<=3;i++){
      const n=length*(.23*i+.18*k),w=width*.44;
      polygon(c,[n-7,-w,n+4,0,n-7,w,n-1,0],edge,'#a53620',1);
    }
    c.restore();
  }
  function floor(g,c){
    if(g.stage?.training)return;
    for(const e of g.enemies){
      if(e.isBoss||e.dead||!view(g,e,330))continue;
      if(e.eliteV088){
        const phase=quiet(g)?0:g.t*4+(e.phase||0);
        const r=e.r*(1+.085*Math.sin(phase));
        glow(c,'#fc7213',e.x,e.y+8,r*5.7,r*3.4,.95);
        for(let i=0;i<5;i++){
          const a=i*tau/5+phase*.33;
          glow(c,'#ffcc42',e.x+Math.cos(a)*r*1.35,e.y+Math.sin(a)*r*.52,
            r*(1.55+.33*Math.sin(phase+i)),12,.93,Math.cos(a)*.3-Math.PI/2,'blade');
        }
      }
      const a=e.actionE||e.aimE;
      if(!a)continue;
      const k=cap(a.age/a.wind);
      if(a.radius){
        if(a.age>a.wind+a.active)continue;
        const size=a.radius*2.2;
        stamp(c,seal(e.familyE==='guardian'),a.x,a.y,size,size,0,.68+.32*k);
        glow(c,'#ff613d',a.x,a.y,size*k,size*k,k<1 ? .56 : .95);
        if(k===1)glow(c,'#ff9749',a.x,a.y,size*1.2,size*.53,.96,0,'spark');
      }else if(a.age<=a.wind){
        const shot=a===e.aimE;
        const x=shot?a.ux:a.dx,y=shot?a.uy:a.dy;
        lane(c,e.x,e.y-(shot?12:0),Math.atan2(y,x),shot?Math.min(e.spec.shootRange||520,355):Math.hypot(x,y),shot?19:e.r*1.45,quiet(g)?1:k,e.eliteV088);
      }
    }
  }

  function pose(g,c,e,w,h){
    const p=g.player;
    if(!p||g.stage?.training)return;
    const dx=Math.abs(p.x-e.x),dy=e.y-p.y;
    if(dy>=0&&dy<h*.55+22&&dx<w*.36+12)c.globalAlpha*=.54;
    const a=e.actionE||e.aimE;
    if(!a||quiet(g))return;
    const charge=cap(a.age/a.wind);
    const jump=cap((a.age-a.wind)/(a.active||.1));
    const stretch=Math.sin(jump*Math.PI);
    const squash=charge*(1-cap(jump*5))*(e.familyE==='slime' ? .27 : .115);
    const lift=a.radius?0:stretch*(e.familyE==='spider'?32:15);
    c.translate(e.x,e.y+h*.31-lift);
    c.scale(1+squash*.7-stretch*.08,1-squash+stretch*.12);
    c.translate(-e.x,-e.y-h*.31);
  }
  function bar(c,e,y){
    const life=cap(e.hp/Math.max(1,e.maxHp));
    c.save();c.translate(e.x,y);
    polygon(c,[-37,0,-29,-5,29,-5,37,0,29,5,-29,5],'#431729','#ffde8a',1.6);
    c.fillStyle=metal(c,['#fffbb0','#ffc634','#f45524'],3);
    c.fillRect(-28,-2.8,56*life,5.6);
    stamp(c,crown,-37,0,23,23);
    glow(c,'#ffe184',33,0,14,14,1,0,'gem');
    c.restore();
  }
  function arrow(g,c,e){
    const z=g.zoom||1;
    const x=(e.x-g.camera.x)*z,y=(e.y-g.camera.y)*z;
    const halfW=g.w/2,halfH=g.h/2;
    if(Math.abs(x)<halfW && Math.abs(y)<halfH)return;
    const top=g.w<580?123:90;
    const limitX=Math.max(42,halfW-32);
    const limitY=Math.max(38,halfH-(y<0?top:82));
    const k=Math.min(limitX/(Math.abs(x)||1),limitY/(Math.abs(y)||1));
    const size=cap(1.3-Math.hypot(x,y)/2200)*.35+.68;
    const u=size/z;
    c.save();c.translate(g.camera.x+k*x/z,g.camera.y+k*y/z);c.scale(u,u);
    c.rotate(Math.atan2(y,x));
    if(!quiet(g))c.translate(Math.sin(g.t*4)*2,0);
    glow(c,'#fa4f62',0,0,62,47,.87);
    polygon(c,[-12,-14,17,0,-12,14,-5,0],metal(c,gold,15),'#541731',4);
    polygon(c,[-8,-10,11,0,-4,0],'#fff4d2');
    polygon(c,[-19,0,-14,-5,-9,0,-14,5],'#ff8b89','#581329',2);
    c.restore();
  }
  const topLayer=o=>o.type==='enemyProjectile'||o.type==='damageText'||o.type==='gearDropText';
  function overlay(g,c,objects){
    if(!g.stage?.training){
      const last=g.stage?.goalKills-g.kills<=3;
      for(const e of g.enemies){
        if(!e||e.dead||e.isBoss)continue;
        if(last)arrow(g,c,e);
        if(!view(g,e,90))continue;
        if(e.eliteV088)bar(c,e,e.y-e.r*1.52-12);
        const a=e.actionE||e.aimE;
        if(a&&a.age<=a.wind){
          const k=cap(a.age/a.wind);
          const x=e.x+Math.sign(g.player.x-e.x)*e.r*.35,y=e.y-e.r*.38;
          glow(c,'#fc2a3d',x,y,30+k*13,23,.9);
          glow(c,'#fff6b8',x,y,19+k*15,14+k*7,1,0,'spark');
        }
      }
    }
    for(const o of objects){
      if(o.type==='damageText'||o.type==='gearDropText')g.drawObj(c,o);
      if(o.type==='eliteBreakV088' && !quiet(g)){
        const t=cap(o.t/o.life);
        for(let i=0;i<6;i++){
          const a=i*tau/6+.55,dist=51*(1-(1-t)**3);
          glow(c,'#ffd344',o.x+Math.cos(a)*dist,o.y+Math.sin(a)*dist-15+30*t*t,28,21,1-t,a+t*3,'gem');
        }
      }
    }
    for(const o of objects)if(o.type==='enemyProjectile')g.drawObj(c,o);
  }
  function victory(g){
    if(quiet(g)||!g.camera)return;
    const app=document.getElementById('app');
    if(!app?.animate)return;
    const fx=document.createElement('div');
    fx.className='encounter-finish';
    const last=g.effects.findLast?.(fx=>fx.type==='death')||g.enemies.find(e=>e.dead&&!e.isBoss)||g.player;
    const x=50+(last.x-g.camera.x)*g.zoom/g.w*100;
    const y=50+(last.y-g.camera.y)*g.zoom/g.h*100;
    fx.style.left=clampScreen(x)+'%';fx.style.top=clampScreen(y)+'%';
    app.append(fx);
    const animation=fx.animate([{opacity:0,scale:'.3'},{opacity:.9,offset:.21},{opacity:0,scale:'1.38'}],{duration:540,easing:'ease-out'});
    animation.onfinish=animation.oncancel=()=>fx.remove();
  }
  const clampScreen=v=>Math.min(90,Math.max(10,v));
  window.CHERRIFT_ENCOUNTER_ART=Object.freeze({quiet,pickup,gear,floor,pose,topLayer,overlay,victory});
})();

