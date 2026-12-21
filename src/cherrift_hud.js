// Run-local presentation. Ranks follow successful claims only, never the saved account.
(() => {
  "use strict";
  const id = name => document.getElementById(name);
  const ranks = new WeakMap();
  const colors = {blaze:"#ff936e",tidecall:"#7ee9ff",stoneveil:"#ffca70",windborne:"#8eeac1",celestial:"#ffe3a1",abyssal:"#cf9aff",cute:"#ffa5c4"};
  const labels = {
    damage:["Sebzés","Damage"],attackSpeed:["Támadás","Attack speed"],crit:["Kritikus","Crit"],
    moveSpeed:["Mozgás","Speed"],maxHp:["Élet","Health"],cooldown:["Töltés","Cooldown"],
    coin:["Érme","Coins"],chestDrop:["Láda","Chest"],itemDrop:["Tárgy","Loot"],xp:["XP","XP"]
  };
  let owner, lastBuffs, bossOwner, lastHp, lastLevel, lastStars;
  function text(el,value){
    const s=String(value);
    if(el.textContent!==s)el.textContent=s;
  }
  function learn(g,up){
    let list=ranks.get(g.player);
    if(!list)ranks.set(g.player,list=new Map());
    const key=up.id || up.name;
    list.set(key,{...up,rank:(list.get(key)?.rank||0)+1});
    if(owner===g.player)renderBuild(g.player);
  }
  function renderBuild(p){
    const root=id("runBuild");
    root.replaceChildren();
    for(const up of ranks.get(p)?.values()||[]){
      const badge=document.createElement("span");
      badge.dataset.upgrade=up.id;
      badge.title=up.name+" · "+up.rank+"\n"+(up.desc||"");
      badge.setAttribute("aria-label",badge.title);
      const img=document.createElement("img");
      img.alt="";
      const art=window.CHERRIFT_SKILL_SELECTION?.artFor?.(up);
      img.src=art||"assets/ui/skill_selection/icons/passive.webp";
      const rank=document.createElement("b");
      rank.textContent=up.rank;
      badge.append(img,rank);
      root.append(badge);
    }
  }
  function hurt(g,angle,shield){
    const el=id("runHit");
    if(!el||g.save?.settings?.reducedMotion||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
    el.style.setProperty("--hit-angle",(angle+Math.PI/2)+"rad");
    el.style.setProperty("--hit-color",shield?"#7edcff77":"#ef396879");
    el.animate?.([{opacity:1},{opacity:0}],{duration:225,easing:"ease-out"});
  }
  function sync(g){
    const p=g.player,stage=g.stage,root=id("hud");
    if(!p||!stage||!root||g.mode!=="playing")return;
    const en=g.save?.settings?.language==="en";
    if(owner!==p){
      owner=p;lastBuffs=null;lastHp=p.hp;lastLevel=p.level;bossOwner=null;lastStars=null;
      const ui=window.CHERRIFT_SKIN_UI;
      const el=ui?.skinElement({id:p.skin});
      root.style.setProperty("--affinity",colors[el?.id]||colors.cute);
      id("skill").style.setProperty("--affinity",colors[el?.id]||colors.cute);
      id("runPortrait").src=ui?.assetsForSkin(p.skin)?.icon||"assets/ui/avatar_guest.png";
      id("pause").setAttribute("aria-label",en?"Pause":"Szünet");
      id("skill").dataset.key=en?"Space":"Szóköz";
      id("stageHud").classList.toggle("cr-training",!!stage.training);
      renderBuild(p);
    }
    root.classList.toggle("cr-still",!!g.save?.settings?.reducedMotion);
    root.classList.toggle("cr-low",p.hp/p.maxHp<=.25);
    const motion=!g.save?.settings?.reducedMotion&&!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if(lastHp!==p.hp||lastLevel!==p.level){
      if(motion&&(lastLevel!==p.level||Math.abs(lastHp-p.hp)>=1)){
        const node=id(lastLevel!==p.level?"xpFill":"hpFill");
        node.animate?.([{filter:lastHp<p.hp?"brightness(1.6) hue-rotate(95deg)":"brightness(1.7)"},{filter:"none"}],{duration:320});
      }
      lastHp=p.hp;lastLevel=p.level;
    }
    const stars=id("runStarsV0931");
    window.CHERRIFT_RUN_SCENE?.track(g);
    if(stars && stars.textContent!==lastStars){
      window.CHERRIFT_RUN_SCENE?.stars(g,stars,lastStars);
      lastStars=stars.textContent;
    }
    text(id("runLevel"),p.level);
    text(id("xpText"),"XP "+Math.floor(p.xp)+" / "+p.xpNext);
    const shield=Math.ceil(p.soulShield||0);
    id("runShield").hidden=!shield;
    if(shield)text(id("runShield"),"⬡ +"+shield);
    const goal=Number(stage.goalKills),kills=g.kills||0;
    id("runProgress").style.setProperty("--progress",(goal>0?Math.min(100,kills/goal*100):0)+"%");
    const next=g.stageState?.nextRaidAt;
    text(id("runRaid"),next>kills&&next<goal-5&&!stage.training?(en?"Raid in ":"Raid · ")+(next-kills):"");
    const btn=id("skill"),cd=Math.max(0,p.skillTimer||0);
    btn.style.setProperty("--cd",Math.min(1,cd/Math.max(.01,p.skillCooldown||1))*360+"deg");
    btn.setAttribute("aria-disabled",String(cd>0));
    const buffs=g.__v080BuffSnapshot;
    if(lastBuffs!==buffs||!id("runTimed")){
      lastBuffs=buffs;
      const panel=id("runBuffs");
      panel.replaceChildren();
      for(const [key,names] of Object.entries(labels)){
        if(!(buffs?.[key]>0))continue;
        const item=document.createElement("span");
        item.textContent=names[+en]+" +"+Math.round(buffs[key]*100)+"%";
        panel.append(item);
      }
      const timed=document.createElement("span");
      timed.id="runTimed";
      panel.prepend(timed);
    }
    const timed=id("runTimed"), speed=Math.max(p.ninjaSpeedBuff||0,p.commonSpeedBuffTimer||0);
    if(timed){
      const parts=[];
      if(p.invuln>.2)parts.push((en?"Guard ":"Védelem ")+p.invuln.toFixed(1)+"s");
      if(speed>0)parts.push((en?"Speed ":"Gyorsaság ")+speed.toFixed(1)+"s");
      timed.hidden=!parts.length;
      text(timed,parts.join(" · "));
    }
    const boss=g.enemies?.find(e=>e.isBoss&&!e.dead),bar=id("bossHudV040");
    if(!boss||!bar){bossOwner=null;return;}
    if(!bar.querySelector(".boss-echo")){
      const echo=document.createElement("span");
      echo.className="boss-echo";
      bar.querySelector(".boss-bar").prepend(echo);
    }
    const ratio=Math.max(0,Math.min(1,boss.hp/boss.maxHp));
    if(bossOwner!==boss && motion)bar.animate?.([{opacity:0,translate:"0 -8px"},{opacity:1,translate:"0 0"}],{duration:280});
    bossOwner=boss;
    bar.style.setProperty("--boss-life",ratio*100+"%");
    bar.dataset.phase=(ratio<.5?"II":"I")+" · "+Math.ceil(ratio*100)+"%";
    bar.classList.toggle("cr-charging",boss.__bossTelegraphV088>0);
  }
  const learned=p=>Array.from(ranks.get(p)?.values()||[],up=>({...up}));
  window.CHERRIFT_HUD=Object.freeze({sync,hurt,learn,learned});
})();
