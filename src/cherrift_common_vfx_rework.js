/* CHERRIFT Common VFX v1: visual-only sprite-sheet renderer.
   Only the equipped Common skin's three sheets are loaded at run preparation.
   All prior drawing paths stay available if the asset pack is absent. */
(() => {
  'use strict';
  if (!window.CherriftGame || window.CHERRIFT_COMMON_VFX_REWORK ||
      typeof ImageAssets === 'undefined' || typeof ImageAssets.onSkinPrepare !== 'function') return;
  const proto = window.CherriftGame.prototype;
  const root = 'assets/effects/common_vfx_rework/';
  const version = 'common-vfx-rework-preview1';
  const skins = Object.freeze({
    cherry_default: ['base','bloom_dash'],
    sport_cherry: ['defensive','shield'],
    pajama_cherry: ['defensive','shield'],
    school_uniform_cherry: ['hybrid','pink_burst'],
    cake_deliver_cherry: ['hybrid','pink_burst'],
    kimono_cherry: ['support','healing']
  });
  const roles = new Set(['base','offensive','defensive','hybrid','support']);
  const lookup = id => skins[id] || (
    window.CHERRIFT_DATA?.skins?.some(s => s.id === id && s.rarity === 'Common' && s.archetype === 'offensive')
      ? ['offensive',null] : null);
  const defs = {};
  for (const role of roles) {
    defs['projectile_'+role] = [128,4,8,.4,true];
    defs['hit_'+role] = [192,4,10,.28,false];
  }
  Object.assign(defs, {bloom_dash:[256,4,12,.35,false],shield:[256,4,12,.9,true],
    pink_burst:[256,4,12,.72,false],healing:[256,4,12,.95,false]});
  const ready = new WeakMap(), manifestRequests = new WeakMap();
  const key = name => 'commonVfxRework_'+name;
  const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
  function manifest(assets) {
    if (!manifestRequests.has(assets)) {
      const job = fetch(root+'manifest.json?v=1201-common-vfx', {cache:'no-store'})
        .then(r => r.ok ? r.json() : null)
        .then(m => m?.version === version ? m : null).catch(() => null);
      manifestRequests.set(assets,job);
    }
    return manifestRequests.get(assets);
  }
  async function prepare(assets,id) {
    try {
      const role=lookup(id); if(!role) return;
      const names=['projectile_'+role[0],'hit_'+role[0],role[1]].filter(Boolean);
      const m=await manifest(assets); if(!m) return;
      const results=await Promise.all(names.map(async name => {
        const d=defs[name], e=m.effects?.[name];
        if(!e || e.file !== name+'.webp' || e.frameWidth !== d[0] ||
           e.frameHeight !== d[0] || e.columns !== d[1] || e.frames !== d[2]) return false;
        if(!assets.get(key(name))) await assets.loadImage(key(name),root+name+'.webp?v=1201-common-vfx');
        const img=assets.get(key(name)); 
        return !!img && (img.naturalWidth||img.width)===d[0]*d[1] &&
          (img.naturalHeight||img.height)===d[0]*Math.ceil(d[2]/d[1]);
      }));
      if(results.every(Boolean)) {
        let ids=ready.get(assets); if(!ids) ready.set(assets,ids=new Set());
        ids.add(id);
      }
    } catch (_) { /* Missing pack or failed decode must never stop a run. */ }
  }
  const ids=new Set(Object.keys(skins));
  for (const s of window.CHERRIFT_DATA?.skins || []) if(lookup(s.id)) ids.add(s.id);
  for (const id of ids) ImageAssets.onSkinPrepare(id,assets=>prepare(assets,id));
  function isReady(game,id=game.player?.skin) {return !!ready.get(game.assets)?.has(id);}
  function texture(game,name,id) {
    return isReady(game,id) ? game.assets.get(key(name)) : null;
  }
  function frame(game,c,name,x,y,size,age,rotation=0,alpha=1,id) {
    const img=texture(game,name,id),d=defs[name];
    if(!img||!d||!Number.isFinite(x)||!Number.isFinite(y)||!(size>0)) return false;
    const [cell,cols,count,seconds,loop]=d;
    let t=Math.max(0,Number(age)||0)/seconds;
    t=loop?t%1:clamp(t,0,.999999);
    let f=Math.min(count-1,Math.floor(t*count));
    const q=game.save?.settings?.effectQuality;
    if(q==='low') f=Math.min(count-1,Math.floor(f/2)*2);
    c.save();
    try {
      c.translate(x,y);
      if(rotation)c.rotate(rotation);
      c.globalAlpha*=clamp(alpha,0,1);
      c.imageSmoothingEnabled=true;
      c.imageSmoothingQuality=q==='high'?'high':'low';
      c.drawImage(img,(f%cols)*cell,Math.floor(f/cols)*cell,cell,cell,-size/2,-size/2,size,size);
    } finally {c.restore();}
    return true;
  }
  function shotRole(game,b) {
    if(b?.__elementalProjectileV095) return null;
    if(b?.style==='base_petal_trace') return 'base';
    if(b?.style==='sport_bloom_v1') return 'defensive';
    if(b?.style==='common_attack_v091') {
      const role=b.archetype||lookup(game.player?.skin)?.[0];
      return roles.has(role)?role:null;
    }
    return null;
  }
  function impact(game,c,e) {
    const role=e?.type==='basePetalHit'?'base':e?.type==='hit'?shotRole(game,e):null;
    if(!role) return false;
    const t=clamp((Number(e.t)||0)/Math.max(.001,Number(e.life)||.28),0,.999999);
    return frame(game,c,'hit_'+role,e.x,e.y-5,76,t*.28,e.angle||0);
  }
  const bullet=proto.drawBullet;
  proto.drawBullet=function(c,b) {
    // Older world dispatchers route styled hit objects through drawBullet.
    if(b?.type==='hit' && impact(this,c,b)) return;
    if(b?.type==='hit') return bullet.call(this,c,b);
    const role=shotRole(this,b);
    if(role && frame(this,c,'projectile_'+role,b.x,b.y,56,
      Math.max(0,1.45-(Number(b.life)||0)),Math.atan2(b.vy||0,b.vx||0),
      clamp((Number(b.life)||0)/.12,0,1))) return;
    return bullet.call(this,c,b);
  };
  const skill=proto.skill, pulseTypes=new WeakMap();
  proto.skill=function(...args) {
    const name=lookup(this.player?.skin)?.[1];
    if(!name||!isReady(this))return skill.apply(this,args);
    const start=this.effects?.length||0,result=skill.apply(this,args);
    if(name!=='bloom_dash') for(const e of (this.effects||[]).slice(start)) {
      if(e.type==='skillPulseV085') pulseTypes.set(e,name);
    }
    return result;
  };
  const effect=proto.drawEffect;
  proto.drawEffect=function(c,e) {
    if(impact(this,c,e)) return;
    const t=clamp((Number(e?.t)||0)/Math.max(.001,Number(e?.life)||.5),0,.999999);
    if(e?.type==='commonHybridBurstV091' &&
       frame(this,c,'pink_burst',e.x,e.y-12,(e.r||185)*2,t*.72)) return;
    if(e?.type==='commonHealV091' &&
       frame(this,c,'healing',this.player?.x??e.x,(this.player?.y??e.y)-25,166,t*.95)) return;
    if(e?.type==='commonShieldCastV091' && texture(this,'shield')) return;
    if(e?.type==='skillPulseV085' && pulseTypes.has(e) && texture(this,pulseTypes.get(e))) return;
    return effect.call(this,c,e);
  };
  const player=proto.drawPlayer;
  proto.drawPlayer=function(c,p) {
    if(lookup(p?.skin)?.[1]!=='shield'||!(p.commonShieldTimer>0)||!texture(this,'shield',p.skin))
      return player.call(this,c,p);
    const remaining=p.commonShieldTimer;
    let result;
    p.commonShieldTimer=0;
    try{result=player.call(this,c,p);}finally{p.commonShieldTimer=remaining;}
    frame(this,c,'shield',p.x,p.y-12,156,Math.max(0,2-remaining),0,
      clamp(remaining/.15,0,1),p.skin);
    return result;
  };
  function dash(game,c,p) {
    const v=p.dashDir||{x:0,y:1}, t=clamp(1-p.dashTimer/.34,0,.999999);
    const angle=Math.atan2(v.y,v.x);
    return frame(game,c,'bloom_dash',p.x-v.x*18,p.y-10-v.y*18,144,t*.35,angle,.95,p.skin);
  }
  window.CHERRIFT_COMMON_VFX_REWORK=Object.freeze({version,prepare,isReady,dash});
})();
