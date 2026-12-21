/* Run presentation only. The game loop owns simulation time, including on skip. */
(() => {
  'use strict';
  const id = key => document.getElementById(key);
  const copy = (hu,en) => window.UI?.save?.settings?.language === 'hu' ? hu : en;
  const still = g => !!g.save?.settings?.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ease = t => { t=Math.min(1,Math.max(0,t)); return t*t*(3-2*t); };
  function add(root, tag, cls, label) {
    const node=document.createElement(tag);
    node.className=cls;
    if(label!=null) node.textContent=label;
    root.append(node);
    return node;
  }
  function load(name) {
    const img=new Image();
    img.src='assets/ui/world/rift-gallery/hero-'+name+'.webp';
    return img;
  }
  const frame=load('frame'), mask=load('opening'), flow=load('flow');
  let scene, well, progress, feed;
  const arriving = g => scene?.game===g && scene?.type==='arrival';
  const emergence = g => !arriving(g)||scene.reduced ? 1 : ease((scene.t-.35)/.31);
  function cancel(g) {
    if(!scene || (g && g!==scene.game))return;
    if(scene.game.input)scene.game.input.skillQueued=false;
    scene.layer.remove();
    document.body.classList.remove('rs-arriving','rs-counting','rs-no-motion');
    scene=null;
  }
  function open(g,type,duration) {
    cancel();
    const layer=add(id('app'),'div','rs-scene');
    layer.setAttribute('data-i18n-ignore','true');
    const skip=add(layer,'button','rs-skip',copy('Átugrás','Skip')+'  »');
    skip.type='button';
    skip.addEventListener('click',()=>cancel(g));
    layer.addEventListener('pointerdown',e=>e.stopPropagation());
    const reduced=still(g);
    if(reduced)layer.classList.add('rs-static');
    document.body.classList.toggle('rs-no-motion',!!reduced);
    document.body.classList.add(type==='arrival'?'rs-arriving':'rs-counting');
    scene={game:g,player:g.player,stage:g.stageState,type,layer,start:performance.now(),duration,reduced,t:0};
    return layer;
  }
  window.addEventListener('keydown',event=>{
    if(!scene || scene.game.mode!=='playing')return;
    if([' ','Enter','Escape','e','E','Shift'].includes(event.key)){
      event.stopImmediatePropagation();
      event.preventDefault();
      if(!event.repeat && [' ','Enter','Escape'].includes(event.key))cancel();
    }
  },true);
  function stageName(stage) {
    if(stage.training)return copy('Gyakorlás','Training');
    return copy('Világ ','World ')+stage.world+'   ·   '+copy('Fejezet ','Chapter ')+stage.index;
  }
  function begin(g) {
    clearFeed();
    track(g);
    if(!g.stage||!g.player)return;
    const layer=open(g,'arrival',still(g)?1100:1900);
    const heading=add(layer,'div','rs-heading');
    heading.setAttribute('role','status');
    add(heading,'small','',stageName(g.stage));
    add(heading,'strong','',g.stage.title||g.stage.name);
    if(!g.stage.training && g.stage.goalKills)
      add(layer,'div','rs-goal',copy('Győzz le '+g.stage.goalKills+' ellenfelet','Defeat '+g.stage.goalKills+' enemies'));
  }
  function resume(g) {
    if(!id('resumeCountdown')?.checked || g.mode!=='playing')return;
    const counter=add(open(g,'count',3400),'strong','rs-count','3');
    counter.setAttribute('role','status');
    scene.counter=counter;
  }
  function hold(g,now) {
    if(!scene)return false;
    const s=scene;
    if(s.game!==g || s.player!==g.player || s.stage!==g.stageState || g.mode!=='playing' || now-s.start>=s.duration){
      cancel();return false;
    }
    const ms=Math.max(0,now-s.start);
    s.t=ms/s.duration;
    if(s.counter){
      const label=['3','2','1',copy('Rajta!','Go!')][Math.floor(ms/1000)];
      if(s.counter.textContent!==label){
        s.counter.textContent=label;
        if(!s.reduced)s.counter.animate?.([{opacity:.55,transform:'scale(.86)'},{opacity:1,transform:'none'}],{duration:190});
      }
    }
    return true;
  }
  // A pair of independently moving spiral fields gives the rift depth. Bake
  // the polar texture once, then composite only the small aperture each frame.
  function makeSwirl() {
    const field=document.createElement('canvas');
    const size=field.width=field.height=288;
    const c=field.getContext('2d'), pixels=c.createImageData(size,size);
    for(let i=0;i<size*size;i++){
      const x=(i%size+.5)*2/size-1,y=(Math.floor(i/size)+.5)*2/size-1;
      const r=Math.sqrt(x*x+y*y);
      if(r>=1)continue;
      const a=Math.atan2(y,x);
      const curl=a+2.35*Math.log(.12+r);
      const wave=5*curl+.74*Math.sin(3*curl+7*r)+.34*Math.sin(8*a+19*r);
      const cloud=.5+.5*Math.cos(wave);
      const thread=.5+.5*Math.cos(21*curl+1.6*Math.sin(wave)+.5*Math.sin(34*r+5*a));
      const hot=cloud**5*(.4+.6*thread**4);
      const frost=.5+.5*Math.cos(2*a-10*r);
      pixels.data.set([37+cloud*58+hot*116,10+38*cloud+hot*(36+99*frost),
        90+92*cloud+120*hot,255*ease(r*7)*ease((1-r)*4)],i*4);
    }
    c.putImageData(pixels,0,0);
    return field;
  }
  function shine(c,x,y,w,h,center,edge) {
    c.save();c.translate(x,y);c.scale(w,h);
    const light=c.createRadialGradient(0,0,0,0,0,1);
    light.addColorStop(0,center);light.addColorStop(.38,edge);light.addColorStop(1,'#750cff00');
    c.fillStyle=light;c.fillRect(-1,-1,2,2);
    c.restore();
  }
  function portalWell(t,step) {
    if(!well){
      const canvas=document.createElement('canvas');
      canvas.width=392;canvas.height=284;
      well={surface:canvas,ctx:canvas.getContext('2d'),swirl:makeSwirl()};
    }
    const {ctx:c,surface,swirl}=well;
    c.clearRect(0,0,392,284);
    c.save();
    c.translate(196,142);c.scale(1.6,1.6);
    c.fillStyle='#190c43';c.fillRect(-123,-89,246,178);
    c.save();
    c.rotate(-.64);
    c.scale(1,.66);
    for(let i=0;i<3;i++){
      const depth=(t*1.35+i/3)%1;
      const r=31+depth*106;
      c.save();
      c.rotate(t*4.8+i*2.7+depth*.46);
      c.globalCompositeOperation='lighter';
      c.globalAlpha=.78*Math.sin(Math.PI*depth);
      c.drawImage(swirl,-r,-r,2*r,2*r);
      c.restore();
    }
    c.restore();
    const flash=Math.sin(Math.PI*step);
    shine(c,0,0,51+flash*33,47+flash*33,'#fffaff','#e9a1ffd9');
    c.restore();
    if(mask.naturalWidth){
      c.globalCompositeOperation='destination-in';
      c.drawImage(mask,0,0,392,284);
      c.globalCompositeOperation='source-over';
    }
    return surface;
  }
  function drawRift(c,t,step,fit) {
    // The tips travel along the diagonal first. Only then do the two lips
    // separate. The opening narrows into a seam before the tips retract.
    const length=ease(t/.18)*(1-ease((t-.78)/.17));
    const gap=ease((t-.105)/.26)*(1-ease((t-.61)/.24));
    if(length<=0)return;
    const seam=1-gap;
    const twist=-.64+.035*Math.sin(t*9)*gap;
    c.save();
    c.scale(fit,fit);
    c.globalAlpha*=Math.min(1,length*4);
    c.globalCompositeOperation='lighter';
    if(gap>0)shine(c,0,40,94*gap,20*gap,'#ffb8ed98','#ec539350');
    c.rotate(twist);
    shine(c,0,0,149*length,22+gap*78,'#ffc1ffb3','#9a59ec61');
    c.save();
    c.scale(length,.014+.986*gap);
    c.rotate(.64);
    const rect=[-123,-89,246,178];
    c.globalCompositeOperation='source-over';
    c.drawImage(portalWell(t,step),...rect);
    c.drawImage(frame,...rect);
    if(flow.naturalWidth){
      const f=t*39, i=Math.floor(f)%20;
      c.globalCompositeOperation='lighter';
      const opacity=c.globalAlpha;
      for(const [k,a] of [[i,1-f%1],[(i+1)%20,f%1]]){
        c.globalAlpha=opacity*a*.76;
        c.drawImage(flow,k%5*352,Math.floor(k/5)*200,352,200,...rect);
      }
    }
    c.restore();
    // Two current ribbons follow the contour. Their highlights travel in
    // opposite directions and stay attached to the gate, including on close.
    const tip=124*length;
    for(const side of [-1,1]){
      const phase=t*15+side*2;
      const h=side*(gap*(52+3*Math.sin(phase))+1.5);
      const highlight=c.createLinearGradient(-tip,0,tip,0);
      const pos=.5+.39*Math.sin(phase);
      highlight.addColorStop(0,'#ff88f400');
      highlight.addColorStop(pos-.1,'#aabaff45');
      highlight.addColorStop(pos,'#fff7fd');
      highlight.addColorStop(pos+.1,'#ff70e75a');
      highlight.addColorStop(1,'#ffa0de00');
      c.beginPath();c.moveTo(-tip,0);
      c.bezierCurveTo(-tip*.43,h*.17,-tip*.5,h*1.09,0,h);
      c.bezierCurveTo(tip*.48,h*.91,tip*.59,h*.1,tip,0);
      c.lineWidth=1.2+seam*1.3;c.strokeStyle=highlight;c.stroke();
      const size=9+seam*10+Math.sin(phase)*2;
      shine(c,side*tip,0,size*1.7,size,'#ffe8efde','#ff56cd61');
      shine(c,side*tip,0,size*.14,size*1.3,'#fff5ffdb','#ffa1ff3d');
    }
    if(seam>0){
      c.globalAlpha*=seam;
      shine(c,0,0,tip,5+seam*5,'#fff6ff','#ff79ce9d');
    }
    c.restore();
  }
  function drawCherry(g,c,p) {
    if(!arriving(g))return false;
    const {reduced}=scene;
    const t=reduced ? .42 : scene.t;
    const step=emergence(g);
    if(frame.naturalWidth && mask.naturalWidth) {
      c.save();
      const fit=Math.min(1,Math.max(.66,(window.innerHeight-126)/300));
      c.translate(p.x,p.y-37*fit);
      drawRift(c,t,step,fit);
      c.restore();
    }
    if(step>0) {
      c.save();
      const size=.4+.6*step;
      c.translate(p.x,p.y-28*(1-step));
      c.scale(size,size);
      c.translate(-p.x,-p.y);
      c.globalAlpha*=Math.min(1,step*2.2);
      g.drawPlayer(c,p);
      c.restore();
    }
    return true;
  }

  function showSkills(card,skills) {
    card.querySelector('.rs-build')?.remove();
    if(!skills.length)return;
    const groups=[
      ['passive',copy('Passzív','Passive')],
      ['unique',copy('Egyedi','Unique')],
      ['elemental',copy('Elemi','Elemental')]
    ];
    const build=add(card,'section','rs-build');
    build.setAttribute('aria-label',copy('Megszerzett képességek','Acquired skills'));
    for(const [type,title] of groups){
      const entries=skills.filter(up=>up.category===type);
      if(!entries.length)continue;
      const row=add(build,'div','rs-group rs-'+type);
      add(row,'strong','',title);
      const list=add(row,'div','rs-icons');
      list.style.setProperty('--count',entries.length);
      for(const up of entries){
        const badge=add(list,'span','rs-badge');
        const icon=add(badge,'img','');
        icon.src=window.CHERRIFT_SKILL_SELECTION.artFor(up);
        icon.alt='';icon.draggable=false;
        add(badge,'b','',up.rank);
        const label=up.name+' · '+copy(up.rank+'. szint','Lv. '+up.rank);
        const tip=[label,up.description].filter(Boolean).join('\n');
        badge.setAttribute('aria-label',label);
        if(window.CHERRIFT_UI?.hint)window.CHERRIFT_UI.hint(badge,tip);
        else badge.title=tip;
      }
    }
  }
  function pause(g,modal) {
    if(!g.stage||!g.player||!modal)return;
    const card=modal.querySelector('.modal-card');
    let stats=card.querySelector('.rs-summary');
    if(!stats){
      stats=add(card,'section','rs-summary');
      card.insertBefore(stats,id('resume'));
    }
    const skills=(window.CHERRIFT_HUD?.learned?.(g.player)||[]).map(up=>{
      const info=window.CHERRIFT_SKILL_SELECTION.describe(g,up);
      const category=up.elementalSkill?'elemental':info.type==='unique'?'unique':'passive';
      return {...up,category,description:info.desc||up.desc};
    });
    const key=[g.time,g.kills,g.stage.id,g.save.settings.language,g.__runEscrowV0931?.currentStar,g.player.level,
      ...skills.map(up=>up.id+'-'+up.rank)].join('/');
    if(stats.dataset.key===key)return;
    stats.dataset.key=key;
    stats.replaceChildren();
    add(stats,'strong','',(g.stage.training?'':g.stage.world+'–'+g.stage.index+' · ')+(g.stage.title||g.stage.name));
    add(stats,'div','',window.UI.fmt(g.time)+'   ·   '+g.kills+copy(' ölés',' kills')+'   ·   Lv. '+g.player.level);
    if(!g.stage.training){
      const n=Math.min(3,g.__runEscrowV0931?.currentStar||0);
      add(stats,'span','rs-stars','★'.repeat(n)+'☆'.repeat(3-n));
    }
    showSkills(card,skills);
  }

  // Read only the scalar stats changed by the corresponding core upgrade.
  function statChange(p,key) {
    const stats={
      damage_core:[p.damage,p.damage*1.15],
      quick_core:[p.fireInterval,p.fireInterval*.88,'s',3],
      swift_core:[p.speed,p.speed*1.1],
      hp_core:[p.maxHp,p.maxHp+24,' HP'],
      pickup_core:[p.pickup,p.pickup+32],
      skill_flow:[p.skillCooldown,Math.max(2.5,p.skillCooldown*.85),'s',2]
    };
    const [a,b,unit='',digits=1]=stats[key]||[];
    if(!Number.isFinite(a)||!Number.isFinite(b)||a===b)return '';
    const fmt=v=>Number(v.toFixed(digits))+unit;
    return fmt(a)+' → '+fmt(b);
  }
  function fitCards(list) {
    if(!list?.offsetWidth)return;
    for(const node of list.querySelectorAll('.cr-skill-select-desc,.cr-skill-select-name')){
      node.style.removeProperty('font-size');
      const box=node.classList.contains('cr-skill-select-name')?node.parentElement:node;
      let size=parseFloat(getComputedStyle(node).fontSize);
      while(size>7 && (box.scrollHeight>box.clientHeight+1||box.scrollWidth>box.clientWidth+1)){
        size-=.5;
        node.style.setProperty('font-size',size+'px','important');
      }
    }
  }
  window.addEventListener('resize',()=>fitCards(id('upgrades')));
  function level(g,list,modal) {
    const heading=modal.querySelector('h2');
    if(heading)heading.textContent=copy('Szintlépés','Level up')+'  ·  '+g.player.level;
    const reduced=still(g);
    modal.classList.toggle('rs-static',!!reduced);
    for(const [i,card] of Array.from(list.children).entries()){
      const rank=card.querySelector('.cr-skill-select-level');
      const match=rank.textContent.match(/^Level (\d+)(.*)$/);
      if(match)rank.textContent='Lv. '+(+match[1]-1)+' → '+match[1]+match[2];
      const change=statChange(g.player,card.dataset.skillId);
      if(change){
        add(card.querySelector('.cr-skill-select-desc'),'span','rs-stat-change',change);
        card.setAttribute('aria-label',card.getAttribute('aria-label')+'. '+change);
      }
      if(!reduced)card.animate?.([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],{duration:245,delay:i*65,fill:'backwards',easing:'ease-out'});
    }
    fitCards(list);
    if(reduced)return;
    const light=add(modal,'div','rs-flare');
    setTimeout(()=>light.remove(),560);
  }
  function claimed(g,up,from) {
    if(!from||still(g)||!document.body.animate)return;
    requestAnimationFrame(()=>{
      if(g.mode!=='playing')return;
      const badge=Array.from(id('runBuild')?.children||[]).find(b=>b.dataset.upgrade===up.id);
      if(!badge)return;
      const to=badge.getBoundingClientRect();
      if(!to.width)return;
      const img=add(id('app'),'img','rs-flight');
      img.alt=''; img.src=window.CHERRIFT_SKILL_SELECTION.artFor(up);
      const pos=r=>'translate('+(r.left+r.width/2-24)+'px,'+(r.top+r.height/2-24)+'px)';
      img.animate([{transform:pos(from)},{transform:pos(to)+' scale(.65)'}],{duration:345,easing:'cubic-bezier(.3,0,.25,1)'}).onfinish=()=>{
        img.remove();
        badge.animate([{filter:'brightness(2.5)'},{filter:'none'}],{duration:300});
      };
    });
  }

  const icons='assets/ui/sakura-elegance/high/icons/';
  const rows=new Map();
  function clearFeed(){
    for(const entry of rows.values())clearTimeout(entry.timer);
    rows.clear();feed?.remove();feed=null;progress=null;
  }
  function notice(key,label,icon,amount=0) {
    if(!feed){
      feed=add(id('app'),'aside','rs-feed');
      feed.setAttribute('role','status');
      feed.setAttribute('data-i18n-ignore','true');
    }
    function remove(k){
      const entry=rows.get(k);
      clearTimeout(entry.timer);entry.node.remove();rows.delete(k);
    }
    let entry=rows.get(key);
    if(!entry){
      if(rows.size>=3)remove(rows.keys().next().value);
      const node=add(feed,'div','rs-note rs-'+key.split(':')[0]);
      const img=add(node,'img','');
      img.alt='';img.src=icon;
      entry={node,text:add(node,'span',''),amount:0};
      rows.set(key,entry);
    }
    entry.amount+=amount;
    entry.text.textContent=(entry.amount?'+'+entry.amount+' ':'')+label;
    clearTimeout(entry.timer);
    entry.timer=setTimeout(()=>remove(key),key==='checkpoint'?2100:1400);
  }
  function pickup(text){
    const hp=/^\+(\d+) HP$/.exec(text);
    if(!hp||!progress)return false;
    notice('heal','HP',icons+'icon-round-heart.webp',+hp[1]);
    return true;
  }
  function track(g) {
    const old=progress;
    const coins=g.runCoins||0, keys=g.save.keys||0, shield=Math.ceil(g.player?.soulShield||0);
    const elites=g.runStatsV089?.elites||0, gear=g.save.inventory?.length||0;
    if(old && old.player===g.player && old.coins===coins && old.keys===keys &&
       old.shield===shield && old.elites===elites && old.gear===gear)return;
    const next={player:g.player,coins,keys,shield,elites,gear};
    progress=next;
    if(!old||old.player!==g.player||scene)return;
    const gain=(key,label,icon)=>{
      if(next[key]>old[key])notice(key,label,icon,next[key]-old[key]);
    };
    gain('coins',copy('érme','coins'),'assets/ui/currency/high/ccoin.webp');
    gain('keys',copy('ládakulcs','chest key'),icons+'icon-round-gift.webp');
    gain('shield',copy('pajzs','shield'),icons+'icon-round-crystal.webp');
    gain('elites',copy('elit legyőzve','elite defeated'),icons+'icon-square-crown.webp');
    if(next.gear>old.gear)for(const item of g.save.inventory.slice(old.gear)){
      if(!/^(Rare|Epic|Legendary|Mythical|Extreme)/i.test(item?.rarity))continue;
      const name=window.CHERRIFT_GEAR_REWORK?.identity?.(item)?.name||item.name||item.slot;
      notice('loot:'+name,item.rarity+' · '+name,icons+'icon-round-gift.webp',1);
    }
  }
  function stars(g,node,before) {
    if(g.stage?.training)return;
    const n=node.textContent.split('★').length-1;
    const prev=(before||'').split('★').length-1;
    if(!still(g)){
      const chars=Array.from(node.textContent);
      node.replaceChildren();
      const symbols=chars.map(ch=>add(node,'span','',ch));
      for(let i=prev;i<n;i++)symbols[i]?.animate?.([{filter:'brightness(3)',scale:'1.36'},{filter:'none',scale:'1'}],
        {duration:420,delay:(i-prev)*130,easing:'ease-out'});
    }
    if(before && n>prev)notice('checkpoint','★'.repeat(n)+'  '+copy('Jutalmak biztosítva','Rewards secured'),icons+'icon-round-star.webp');
  }
  function remaining(g,n) {
    const stage=g.stage;
    if(!stage?.goalKills||stage.training||n>=3)return '';
    if(!n&&stage.id==='world_1_1'){
      const left=Math.ceil(60-g.time);
      return left>0?left+' '+copy('mp','s'):'';
    }
    const goal=+stage.goalKills;
    const target=[Math.min(goal,+stage.raidEvery||Math.ceil(goal/4)),Math.ceil(goal/2),goal][n];
    const left=target-g.kills;
    return left>0?left+' '+copy('ellenfél','enemies'):'';
  }
  function result(modal,g,receipt,best) {
    const scroll=modal.querySelector('.bo-scroll');
    const win=modal.id==='stageClearModal';
    const stats=scroll.querySelector('.bo-performance');
    const n=Math.min(3,Math.max(0,Number(receipt.stars)||0));
    const label=scroll.querySelector('.bo-label');
    if(!win && receipt.confirmed)label.textContent=copy('Biztosított jutalmak','Secured rewards');
    const hint=!win && receipt.confirmed && remaining(g,n);
    const record=win && receipt.confirmed && !g.stage?.training && best>0 && g.time>0 && g.time<best && g.save.stageStats?.[g.stage.id]?.bestTime===g.time;
    if(hint||record){
      const text=add(scroll,'div','rs-record',record?copy('Új időrekord!','New best time!'):copy('A következő csillagig még ','To next star · ')+hint);
      stats.after(text);
    }
    const stat=(title,value)=>{
      const cell=add(stats,'div','');
      add(cell,'small','',title);
      add(cell,'b','',value);
    };
    stat(copy('Elitek','Elites'),g.runStatsV089?.elites||0);
    stat(copy('Szint','Level'),g.player?.level||1);
    if(still(g)||!modal.animate)return;
    const star=scroll.querySelector('.bo-stars');
    if(star){
      const chars=Array.from(star.textContent);star.replaceChildren();
      chars.forEach((char,i)=>{
        const icon=add(star,'span','',char);
        if(i<n)icon.animate([{opacity:.25,scale:'.7'},{opacity:1,scale:'1'}],{duration:280,delay:140*i,fill:'backwards',easing:'ease-out'});
      });
    }
    const counters=[];
    for(const node of scroll.querySelectorAll('.bo-stats b:not(.bo-stars),.bo-reward-count')){
      const text=node.textContent;
      if(/^\d+:\d\d$/.test(text))counters.push({node,text,value:g.time,format:v=>window.UI.fmt(v)});
      else if(/^(× )?[\d\s,.]+$/.test(text)){
        const value=Number(text.replace(/\D/g,''));
        if(value>1)counters.push({node,text,value,format:v=>(text.startsWith('×')?'× ':'')+v.toLocaleString()});
      }
    }
    const start=window.performance.now();
    function tick(now){
      if(!stats.isConnected||!modal.open)return;
      const t=ease((now-start)/560);
      for(const row of counters)row.node.textContent=t===1?row.text:row.format(Math.floor(row.value*t));
      if(t<1)requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  window.addEventListener('cherrift:run-exit',()=>{cancel();clearFeed();});
  window.CHERRIFT_RUN_SCENE=Object.freeze({begin,hold,cancel,arriving,emergence,drawCherry,pause,resume,level,claimed,track,pickup,stars,result});
})();

