/* CHERRIFT: presentation-only skill selection UI. No changes to the skill pool. */
(() => {
  'use strict';
  if (window.CHERRIFT_SKILL_SELECTION) return;
  const base = 'assets/ui/skill_selection/';
  const types = Object.freeze(['passive','unique','blaze','tidecall','stoneveil','windborne','celestial','abyssal','legendary']);
  const passiveLogos = new Set([
    'damage_core','quick_core','swift_core','hp_core','pickup_core',
    'crit_core','skill_flow','combat_arc','thorn_aura','life_drain'
  ]);
  const uniqueLogos = new Set([
    'double_shot','ricochet','lightning_strike','piercing_shot',
    'explosive_shot','execution','second_chance'
  ]);
  const elementalLogos = new Set([
    'blaze_meteor','blaze_fireball','blaze_ring',
    'tidecall_wave','tidecall_bomb','tidecall_ring',
    'windborne_tornado','windborne_ring','stoneveil_ring'
  ]);
  const claimDuration = 360;
  const passiveRanks = new WeakMap();
  const sessions = new WeakMap();
  const el = (tag, cls, text) => {const node=document.createElement(tag); if(cls)node.className=cls; if(text!=null)node.textContent=text; return node;};
  function describe(game, upgrade) {
    const p = game.player;
    const general = window.CHERRIFT_GENERAL_SKILLS;
    const elemental = window.CHERRIFT_ELEMENTAL;
    const def = general?.definitions?.[upgrade.id];
    const skill = elemental?.skills?.[upgrade.elementalSkill];
    const unique = !!def && def.max === 1;
    const type = skill && types.includes(skill.element) ? skill.element : unique ? 'unique' : 'passive';
    const old = passiveRanks.get(p)?.get(upgrade.id) || 0;
    let level = `Level ${old+1}`;
    let desc = upgrade.desc || '';
    if (skill) {
      level = `Level ${Math.min(skill.max, elemental.getRunSkillLevel(game,skill.id)+1)}/${skill.max}`;
      desc = elemental.skillCopy(skill.id)?.description || desc;
    } else if (unique) {
      level = 'Unique Skill';
    } else if (def) {
      level = `Level ${Math.min(def.max,general.level(p,upgrade.id)+1)}/${def.max}`;
      desc = desc.replace(/\s*·\s*\d+\/\d+\s*$/, '');
    }
    return {type,level,desc,countPassive:!skill&&!def};
  }
  function render(game, options) {
    const list = document.getElementById('upgrades');
    const modal = document.getElementById('levelModal');
    if(!list||!modal||!game.player||!options.length) return false;
    const session = {player:game.player,locked:false};
    sessions.set(list,session);
    list.replaceChildren();
    modal.classList.add('cr-skill-select');
    list.classList.add('cr-skill-select-grid');
    for (const upgrade of options) {
      const info = describe(game,upgrade);
      const button = el('button','upgrade-card cr-skill-select-card');
      button.type='button';
      button.dataset.skillId=upgrade.id;
      button.dataset.skillType=info.type;
      button.setAttribute('aria-label',`${upgrade.name}, ${info.level}. ${info.desc}. Claim`);
      const art=el('img','cr-skill-select-art');
      art.src=`${base}cards/${info.type}.webp`; art.alt=''; art.draggable=false;
      const content=el('span','cr-skill-select-content');
      const heading=el('span','cr-skill-select-heading');
      heading.append(el('strong','cr-skill-select-name',upgrade.name),el('span','cr-skill-select-level',info.level));
      const icon=el('span','cr-skill-select-icon');
      const iconArt=el('img','cr-skill-select-icon-base');
      iconArt.src=`${base}icons/${info.type}.webp`; iconArt.alt=''; iconArt.draggable=false;
      // Keep the frame and the independent skill artwork on separate layers.
      const logo=el('span','cr-skill-select-logo'); logo.dataset.skillLogo=upgrade.id;
      if((info.type==='passive' && passiveLogos.has(upgrade.id)) ||
         (info.type==='unique' && uniqueLogos.has(upgrade.id)) ||
         (elementalLogos.has(upgrade.elementalSkill) &&
          upgrade.id===`elemental_${upgrade.elementalSkill}` &&
          info.type===upgrade.elementalSkill.split('_')[0])) {
        const logoArt=el('img','cr-skill-select-logo-img');
        logoArt.src=`${base}logos/${upgrade.id}.webp`; logoArt.alt=''; logoArt.draggable=false;
        logoArt.addEventListener('error',()=>{logoArt.hidden=true;});
        logo.append(logoArt);
      }
      icon.append(iconArt,logo);
      const desc=el('span','cr-skill-select-desc',info.desc);
      const claim=el('span','cr-skill-select-claim','CLAIM');
      content.append(heading,icon,desc,claim);
      button.append(art,content);
      button.addEventListener('click',()=>{
        if(session.locked||sessions.get(list)!==session||game.player!==session.player||modal.classList.contains('hidden')||game.mode!=='level')return;
        session.locked=true;
        for(const card of list.children){card.disabled=true;card.classList.toggle('cr-skill-rejected',card!==button);}
        button.classList.add('cr-skill-claimed');
        const finish=()=>{
          if(sessions.get(list)!==session||game.player!==session.player||modal.classList.contains('hidden')||game.mode!=='level')return;
          try {
            const from=icon.getBoundingClientRect?.();
            game.applyUpgrade(upgrade);
            if(modal.classList.contains('hidden')||game.mode!=='level'){
              window.CHERRIFT_RUN_SCENE?.claimed(game,upgrade,from);
              if(info.countPassive){let ranks=passiveRanks.get(session.player);if(!ranks){ranks=new Map();passiveRanks.set(session.player,ranks);}ranks.set(upgrade.id,(ranks.get(upgrade.id)||0)+1);}
            }
          } finally {
            // If the authoritative game logic refused the claim, restore the choices.
            if(sessions.get(list)===session&&!modal.classList.contains('hidden')&&game.mode==='level'){
              session.locked=false;for(const card of list.children){card.disabled=false;card.classList.remove('cr-skill-claimed','cr-skill-rejected');}
            }
          }
        };
        if(game.save?.settings?.reducedMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)finish();else window.setTimeout(finish,claimDuration);
      });
      list.append(button);
    }
    modal.classList.remove('hidden');
    window.CHERRIFT_RUN_SCENE?.level(game,list,modal);
    return true;
  }
  function artFor(up){
    if(passiveLogos.has(up.id)||uniqueLogos.has(up.id)||
      (elementalLogos.has(up.elementalSkill)&&up.id==='elemental_'+up.elementalSkill))
      return base+'logos/'+up.id+'.webp';
    const element=window.CHERRIFT_ELEMENTAL?.skills?.[up.elementalSkill]?.element;
    return base+'icons/'+(types.includes(element)?element:'passive')+'.webp';
  }
  window.CHERRIFT_SKILL_SELECTION=Object.freeze({render,describe,artFor});
})();
