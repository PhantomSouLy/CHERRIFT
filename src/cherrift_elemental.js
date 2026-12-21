/*
 * CHERRIFT Elemental Resonance
 * Isolated progression, affinity and in-run elemental combat module.
 */
(() => {
  "use strict";

  if (window.CHERRIFT_ELEMENTAL) return;
  if (!window.CherriftStorage || !window.CherriftGame || !window.UI || !window.CHERRIFT_DATA) {
    console.error("[CHERRIFT Elemental] Runtime dependencies are missing.");
    return;
  }

  const VERSION = "0.9.5-elemental.1";
  const ELEMENT_IDS = Object.freeze(["blaze", "tidecall", "stoneveil", "windborne", "celestial", "abyssal"]);
  const NODE_ORDER = Object.freeze(["power", "skillDamage", "skinAttackSpeed", "calling", "ring", "passive", "skin", "capstone"]);
  const NODE_MAX = Object.freeze({power:5, skillDamage:3, skinAttackSpeed:1, calling:1, ring:3, passive:3, skin:3, capstone:1});
  const EMPTY_RANKS = Object.freeze({power:0, skillDamage:0, skinAttackSpeed:0, calling:0, ring:0, passive:0, skin:0, capstone:0});

  const ELEMENTS = Object.freeze({
    blaze:Object.freeze({id:"blaze", name:"Blaze", color:"#ff6b35", glow:"#ffb04d", icon:"assets/ui/elemental_resonance/elements/blaze.png"}),
    tidecall:Object.freeze({id:"tidecall", name:"Tidecall", color:"#45c8ff", glow:"#b9f4ff", icon:"assets/ui/elemental_resonance/elements/tidecall.png"}),
    stoneveil:Object.freeze({id:"stoneveil", name:"Stoneveil", color:"#c39458", glow:"#f2d69f", icon:"assets/ui/elemental_resonance/elements/stoneveil.png"}),
    windborne:Object.freeze({id:"windborne", name:"Windborne", color:"#8be7c4", glow:"#e4fff3", icon:"assets/ui/elemental_resonance/elements/windborne.png"}),
    celestial:Object.freeze({id:"celestial", name:"Celestial", color:"#ffe48a", glow:"#fff9d7", icon:"assets/ui/elemental_resonance/elements/celestial.png"}),
    abyssal:Object.freeze({id:"abyssal", name:"Abyssal", color:"#a36bff", glow:"#e0c3ff", icon:"assets/ui/elemental_resonance/elements/abyssal.png"}),
    cute:Object.freeze({id:"cute", name:"Cute", color:"#ff8fca", glow:"#ffd9ed", icon:"assets/ui/elemental_resonance/common/cute_affinity.png", cosmetic:true})
  });

  const SKIN_ELEMENTS = Object.freeze({
    cherry_default:"cute",
    gunner_cherry:"blaze",
    archer_cherry:"windborne",
    beastclaw_cherry:"stoneveil",
    cake_deliver_cherry:"blaze",
    fairy_cherry:"windborne",
    kimono_cherry:"tidecall",
    mage_cherry:"blaze",
    ninja_cherry:"abyssal",
    pajama_cherry:"tidecall",
    school_uniform_cherry:"blaze",
    sport_cherry:"stoneveil",
    succubus_cherry:"abyssal",
    warrior_cherry:"stoneveil",
    sakura_dance_cherry:"celestial"
  });

  const UI_ASSETS = Object.freeze({
    point:"assets/ui/elemental_resonance/common/resonance_point.png",
    locked:"assets/ui/elemental_resonance/common/resonance_locked.png",
    nodeLocked:"assets/ui/elemental_resonance/nodes/node_locked.png",
    nodeAvailable:"assets/ui/elemental_resonance/nodes/node_available.png",
    nodeInvested:"assets/ui/elemental_resonance/nodes/node_invested.png",
    nodeMaxed:"assets/ui/elemental_resonance/nodes/node_maxed.png"
  });

  const EFFECT_ASSETS = Object.freeze({
    blazeSheet:"assets/effects/elemental/awakened/blaze.webp",
    tidecallSheet:"assets/effects/elemental/awakened/tidecall.webp",
    stoneveilSheet:"assets/effects/elemental/awakened/stoneveil.webp",
    windborneSheet:"assets/effects/elemental/awakened/windborne.webp",
    blazeRange:"assets/effects/elemental/blaze/fire_damage_range_ring.png",
    celestialProjectile:"assets/effects/elemental/celestial/holy_projectile.png",
    celestialImpact:"assets/effects/elemental/celestial/holy_impact.png",
    celestialMark:"assets/effects/elemental/celestial/holy_mark.png",
    celestialBurst:"assets/effects/elemental/celestial/celestial_aoe_burst.png",
    abyssalProjectile:"assets/effects/elemental/abyssal/whisper_soul_projectile.png",
    abyssalImpact:"assets/effects/elemental/abyssal/whisper_soul_impact.png",
    abyssalStatus:"assets/effects/elemental/abyssal/whisper_soul_status.png",
    abyssalBurst:"assets/effects/elemental/abyssal/abyssal_aoe_burst.png",
    ringCelestial:"assets/effects/elemental/rings/ring_light.png",
    ringAbyssal:"assets/effects/elemental/rings/ring_dark.png"
  });

  const SKILLS = Object.freeze({
    blaze_meteor:Object.freeze({id:"blaze_meteor", element:"blaze", max:5, kind:"meteor", cooldown:[8,7.5,7,6.5,5.5]}),
    blaze_fireball:Object.freeze({id:"blaze_fireball", element:"blaze", max:5, kind:"projectile", cooldown:[5,4.7,4.4,4.1,3.7]}),
    blaze_ring:Object.freeze({id:"blaze_ring", element:"blaze", max:4, kind:"ring"}),
    tidecall_wave:Object.freeze({id:"tidecall_wave", element:"tidecall", max:5, kind:"wave", cooldown:[7,6.5,6,5.5,5]}),
    tidecall_bomb:Object.freeze({id:"tidecall_bomb", element:"tidecall", max:5, kind:"bomb", cooldown:[6.2,5.8,5.4,5,4.5]}),
    tidecall_ring:Object.freeze({id:"tidecall_ring", element:"tidecall", max:4, kind:"ring"}),
    stoneveil_ring:Object.freeze({id:"stoneveil_ring", element:"stoneveil", max:4, kind:"ring"}),
    windborne_tornado:Object.freeze({id:"windborne_tornado", element:"windborne", max:5, kind:"tornado", cooldown:[8,7.7,7.4,7.1,6.6]}),
    windborne_ring:Object.freeze({id:"windborne_ring", element:"windborne", max:4, kind:"ring"})
  });

  const COPY = Object.freeze({
    hu:Object.freeze({
      player:"Player Upgrade", resonance:"Elemental Resonance", locked:"Az Elemental Resonance még zárolva van", unlockAt:"Feloldás játékosszinten", gmHint:"A viselt GM title ideiglenesen feloldja és 20 tesztpontot ad.", points:"Resonance Point", testPoints:"GM tesztpont", reset:"Ágak visszaállítása", freeReset:"INGYENES", resetConfirm:"Biztosan visszaállítod mind a hat Resonance ágat?", resetDone:"Az Elemental Resonance ágak visszaállítva.", notEnoughGems:"Nincs elég Bloom Gem.", branch:"Resonance ág", rank:"Szint", max:"MAX", requires:"Előbb maxold ki az előző node-ot.", noPoints:"Nincs elkölthető Resonance Point.", gmTemporary:"Ideiglenes GM tesztmód · a kiosztás nem kerül mentésre", cute:"A Cute csak egy kozmetikai jelző. Nem ad element sebzést vagy passzívat.",
      nodeNames:{power:"Elemental Power",skillDamage:"Skill Resonance",skinAttackSpeed:"Affinity Tempo",calling:"Elemental Calling",ring:"Ring Resonance",passive:"Passive Mastery",skin:"Skin Resonance",capstone:"Capstone"},
      skills:{
        blaze_meteor:["Meteor","Időnként meteor csapódik az ellenfelek közé. Max szinten meteorzápor."],
        blaze_fireball:["Fireball","Tűzgolyót lő a célpontra. Max szinten AOE robbanást okoz."],
        blaze_ring:["Ring of Blaze","Forgó Blaze gömbök Cherry körül. Szintenként +1 gömb."],
        tidecall_wave:["Water Wave","Áthatoló vízhullám, amely Soaked stacket ad. Max szinten szélesebb és lassít."],
        tidecall_bomb:["Water Bomb","Vízi bomba, amely becsapódáskor területi Tidecall sebzést okoz."],
        tidecall_ring:["Tidecall Ring","Forgó Tidecall gömbök Cherry körül. Szintenként +1 gömb."],
        stoneveil_ring:["Stoneveil Ring","Forgó Stoneveil gömbök Cherry körül. Szintenként +1 gömb."],
        windborne_tornado:["Tornado","Áthatoló tornádókat lő ki. Szintenként +1 tornádó."],
        windborne_ring:["Windborne Ring","Forgó Windborne gömbök Cherry körül. Szintenként +1 gömb."]
      }
    }),
    en:Object.freeze({
      player:"Player Upgrade", resonance:"Elemental Resonance", locked:"Elemental Resonance is still locked", unlockAt:"Unlocks at Player Level", gmHint:"An equipped GM title temporarily unlocks it and grants 20 test points.", points:"Resonance Point", testPoints:"GM test points", reset:"Reset branches", freeReset:"FREE", resetConfirm:"Reset all six Elemental Resonance branches?", resetDone:"Elemental Resonance branches reset.", notEnoughGems:"Not enough Bloom Gem.", branch:"Resonance branch", rank:"Rank", max:"MAX", requires:"Max the previous node first.", noPoints:"No Resonance Points available.", gmTemporary:"Temporary GM test mode · allocations are not saved", cute:"Cute is a cosmetic affinity tag. It grants no elemental damage or passive.",
      nodeNames:{power:"Elemental Power",skillDamage:"Skill Resonance",skinAttackSpeed:"Affinity Tempo",calling:"Elemental Calling",ring:"Ring Resonance",passive:"Passive Mastery",skin:"Skin Resonance",capstone:"Capstone"},
      skills:{
        blaze_meteor:["Meteor","Periodically drops a meteor into the enemy pack. Becomes a meteor rain at max rank."],
        blaze_fireball:["Fireball","Fires a flame projectile. It gains an AOE explosion at max rank."],
        blaze_ring:["Ring of Blaze","Blaze orbs orbit Cherry. Adds one orb per rank."],
        tidecall_wave:["Water Wave","A piercing wave that applies Soaked. Wider and slowing at max rank."],
        tidecall_bomb:["Water Bomb","A water bomb that deals area Tidecall damage on impact."],
        tidecall_ring:["Tidecall Ring","Tidecall orbs orbit Cherry. Adds one orb per rank."],
        stoneveil_ring:["Stoneveil Ring","Stoneveil orbs orbit Cherry. Adds one orb per rank."],
        windborne_tornado:["Tornado","Launches piercing tornadoes. Adds one tornado per rank."],
        windborne_ring:["Windborne Ring","Windborne orbs orbit Cherry. Adds one orb per rank."]
      }
    })
  });

  const runtime = {
    view:"player",
    selectedElement:"blaze",
    gmActive:false,
    gmPoints:20,
    gmRanks:null,
    uiBound:false
  };

  const isObject = value => !!value && typeof value === "object" && !Array.isArray(value);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
  const integer = (value, max=Number.MAX_SAFE_INTEGER) => Math.min(max, Math.max(0, Math.floor(Number(value) || 0)));
  const language = () => window.CHERRIFT_I18N?.language === "en" || window.UI?.save?.settings?.language === "en" ? "en" : "hu";
  const text = key => COPY[language()][key];
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
  const currentChannel = () => String(window.CHERRIFT_BUILD?.channel || (/beta/i.test(window.CHERRIFT_BUILD?.version || "") ? "beta" : "live")).toLowerCase() === "live" ? "live" : "beta";
  const unlockLevel = () => currentChannel() === "live" ? 30 : 15;
  const accountLevel = save => Math.max(1, integer(save?.account?.level || 1));

  function emptyBranches() {
    return Object.fromEntries(ELEMENT_IDS.map(element => [element, {...EMPTY_RANKS}]));
  }

  function limit(element,node) {
    if (node==="skin" && ["celestial","windborne"].includes(element)) return 4;
    if (node==="passive" && !["blaze","abyssal"].includes(element)) return 0;
    if (element==="celestial" && ["skillDamage","calling","ring"].includes(node)) return 0;
    return NODE_MAX[node] || 0;
  }
  const pathFor = element => element==="cute" ? [] : NODE_ORDER.filter(node=>limit(element,node));
  const capacity = element => pathFor(element).reduce((sum,node)=>sum+limit(element,node),0);
  const affinityPercent = rank => (20 + 16*rank)/10;

  function normalizedRanks(value,element,state) {
    const ranks = {};
    for (const node of NODE_ORDER) {
      // Retired nodes return their points once.
      if (!limit(element,node)) state.points += integer(value?.[node],NODE_MAX[node]);
      ranks[node] = integer(value?.[node],limit(element,node));
    }
    return ranks;
  }

  function createResonanceState(level=1) {
    return {
      schema:1,
      channel:currentChannel(),
      points:0,
      totalEarned:0,
      lastRewardedLevel:Math.max(1, integer(level)),
      resetsUsed:0,
      branches:emptyBranches()
    };
  }

  function normalizeSave(save, options={}) {
    if (!isObject(save)) return save;
    const level = accountLevel(save);
    const channel = currentChannel();
    const existed = isObject(save.elementalResonance);
    const state = existed ? save.elementalResonance : createResonanceState(level);

    state.schema = 1;
    state.points = integer(state.points, 9999);
    state.totalEarned = integer(state.totalEarned, 9999);
    state.resetsUsed = integer(state.resetsUsed, 9999);
    state.branches = isObject(state.branches) ? state.branches : {};
    for (const element of ELEMENT_IDS) state.branches[element] = normalizedRanks(state.branches[element],element,state);

    if (!existed) {
      const retroactive = Math.max(0, level - unlockLevel() + 1);
      state.points = retroactive;
      state.totalEarned = retroactive;
      state.lastRewardedLevel = level;
      state.channel = channel;
    } else if (String(state.channel || channel) !== channel) {
      // Changing Beta to Live never grants the skipped release-channel levels
      // and never turns the Beta threshold into a permanent unlock.
      state.channel = channel;
      state.lastRewardedLevel = level;
    } else {
      state.channel = channel;
      const previousLevel = Math.max(1, integer(state.lastRewardedLevel || 1));
      if (level > previousLevel && options.award !== false) {
        const firstRewarded = Math.max(previousLevel + 1, unlockLevel());
        const gained = Math.max(0, level - firstRewarded + 1);
        if (gained) {
          state.points = integer(state.points + gained, 9999);
          state.totalEarned = integer(state.totalEarned + gained, 9999);
          options.onAward?.(gained);
        }
        state.lastRewardedLevel = level;
      } else if (!Number.isFinite(Number(state.lastRewardedLevel))) {
        state.lastRewardedLevel = level;
      }
    }

    save.elementalResonance = state;
    return save;
  }

  function hasActiveGm(save) {
    if (window.CHERRIFT_PREBETA?.hasActiveGmAccess) return !!window.CHERRIFT_PREBETA.hasActiveGmAccess(save);
    const active = String(save?.profile?.activeTitle || save?.activeTitle || save?.selectedTitle || "");
    return ["gm", "senior_gm", "head_gm"].includes(active) && (save?.ownedTitles || []).includes(active);
  }

  function syncGm(save) {
    const active = hasActiveGm(save);
    if (active && !runtime.gmActive) {
      runtime.gmActive = true;
      runtime.gmPoints = 20;
      runtime.gmRanks = emptyBranches();
    } else if (!active && runtime.gmActive) {
      runtime.gmActive = false;
      runtime.gmPoints = 20;
      runtime.gmRanks = null;
    }
    return active;
  }

  function isUnlocked(save=window.UI?.save) {
    return syncGm(save) || accountLevel(save) >= unlockLevel();
  }

  function permanentRank(save, element, node) {
    if (!save?.elementalResonance) normalizeSave(save,{award:false});
    return integer(save?.elementalResonance?.branches?.[element]?.[node], limit(element,node));
  }

  function effectiveRank(save, element, node) {
    if (!isUnlocked(save) || !ELEMENTS[element] || !limit(element,node)) return 0;
    const permanent = permanentRank(save, element, node);
    const temporary = runtime.gmActive ? integer(runtime.gmRanks?.[element]?.[node], limit(element,node)) : 0;
    return Math.min(limit(element,node), permanent + temporary);
  }

  function availablePoints(save) {
    normalizeSave(save, {award:false});
    return runtime.gmActive ? runtime.gmPoints : integer(save?.elementalResonance?.points, 9999);
  }

  function branchSpent(save, element) {
    return NODE_ORDER.reduce((sum, node) => sum + effectiveRank(save, element, node), 0);
  }

  function canSpend(save, element, node) {
    const index = pathFor(element).indexOf(node);
    if (!isUnlocked(save) || index < 0 || !ELEMENT_IDS.includes(element)) return false;
    if (availablePoints(save) < 1 || effectiveRank(save, element, node) >= limit(element,node)) return false;
    if (index > 0) {
      const previous = pathFor(element)[index - 1];
      if (effectiveRank(save, element, previous) < limit(element,previous)) return false;
    }
    return true;
  }

  function persist(save) {
    window.CherriftStorage.save(save);
    window.UI?.refreshMenu?.();
  }

  function spendPoint(element, node) {
    const save = normalizeSave(window.UI?.save || {}, {award:false});
    if (!canSpend(save, element, node)) {
      const previousIndex = pathFor(element).indexOf(node) - 1;
      window.UI?.toast?.(availablePoints(save) < 1 ? text("noPoints") : previousIndex >= 0 ? text("requires") : text("noPoints"));
      return false;
    }
    if (runtime.gmActive) {
      runtime.gmRanks[element][node] = integer(runtime.gmRanks[element][node] + 1, limit(element,node));
      runtime.gmPoints--;
    } else {
      save.elementalResonance.branches[element][node]++;
      save.elementalResonance.points--;
      persist(save);
    }
    renderResonance();
    return true;
  }

  function permanentSpent(save) {
    normalizeSave(save, {award:false});
    return ELEMENT_IDS.reduce((total, element) => total + NODE_ORDER.reduce((sum, node) => sum + permanentRank(save, element, node), 0), 0);
  }

  function resetCost(save) {
    const state = normalizeSave(save, {award:false}).elementalResonance;
    if (state.resetsUsed < 2) return 0;
    const raw = 10 + permanentSpent(save) * 2;
    return Math.min(100, Math.ceil(raw / 5) * 5);
  }

  function applyReset() {
    const save = normalizeSave(window.UI?.save || {}, {award:false});
    if (runtime.gmActive) {
      runtime.gmRanks = emptyBranches();
      runtime.gmPoints = 20;
      renderResonance();
      return true;
    }
    const spent = permanentSpent(save);
    if (!spent) return false;
    const cost = resetCost(save);
    const gems = Math.max(0, Number(save.bloomGems ?? save.blossomGems) || 0);
    if (gems < cost) {
      window.UI?.toast?.(text("notEnoughGems"));
      return false;
    }
    save.bloomGems = gems - cost;
    save.blossomGems = save.bloomGems;
    save.elementalResonance.points += spent;
    save.elementalResonance.branches = emptyBranches();
    save.elementalResonance.resetsUsed++;
    persist(save);
    window.UI?.toast?.(text("resetDone"));
    renderResonance();
    return true;
  }

  function nodeDescription(element, node) {
    const lang = language();
    const name = ELEMENTS[element].name;
    if (node==="power") return lang==="en" ? "Basic hit bonus 2% → 10% (+1.6 points/rank). Element damage +1% per rank." : "Alaptalálat bónusza 2% → 10% (+1,6 százalékpont/szint). Elemi sebzés +1% szintenként.";
    const unique = {
      hu:{
        blaze:{passive:"A Burn DOT +5% Base ATK sebzést kap szintenként.",skin:"A Blaze skinek Base ATK-ja +1% szintenként.",capstone:"Minden 4. találat gyújt fel az 5. helyett."},
        tidecall:{"skin":"+1% Max HP szintenként.","capstone":"4 × 2% lassítás. A célpont +4%, teljes töltésnél +10% sebzést kap."},
        stoneveil:{"skin":"+2% Max HP szintenként.","capstone":"20% pajzs és 40% visszaverés."},
        windborne:{"skin":"+0,5% mozgási sebesség szintenként.","capstone":"Bármely irányban +2% töltésenként. Megálláskor 5 mp alatt lecsengő támadási sebesség."},
        celestial:{"skin":"+0,5% Max HP és regeneráció szintenként.","capstone":"8% gyógyulás 2 mp-enként. Minden 6. támadás hátralök és +1 töltést ad."},
        abyssal:{passive:"A Whisper Soul +5% Base ATK sebzést kap szintenként.",skin:"Az Abyssal skinek Base ATK-ja +1% szintenként.",capstone:"A Whisper Soul 4 helyett 5 célpont között pattog."}
      },
      en:{
        blaze:{passive:"Burn DOT gains +5% Base ATK damage per rank.",skin:"Blaze skins gain +1% Base ATK per rank.",capstone:"Every 4th hit ignites instead of every 5th."},
        tidecall:{"skin":"+1% Max HP per rank.","capstone":"4 × 2% slow. Target takes +4% damage, +10% at full stacks."},
        stoneveil:{"skin":"+2% Max HP per rank.","capstone":"20% shield and 40% reflection."},
        windborne:{"skin":"+0.5% movement speed per rank.","capstone":"+2% per stack in any direction. Stop to gain attack speed fading over 5s."},
        celestial:{"skin":"+0.5% Max HP and regen per rank.","capstone":"8% healing every 2s. Every 6th attack knocks back and adds a stack."},
        abyssal:{passive:"Whisper Soul gains +5% Base ATK damage per rank.",skin:"Abyssal skins gain +1% Base ATK per rank.",capstone:"Whisper Soul ricochets across 5 targets instead of 4."}
      }
    };
    if (unique[lang][element]?.[node]) return unique[lang][element][node];
    const generic = lang === "hu" ? {
      skillDamage:`+1% ${name} aktív skill sebzés szintenként.`,
      skinAttackSpeed:`A ${name} skinek +2% Attack Speedet kapnak.`,
      calling:`${name} skillek kiválasztási súlya 0,35 → 0,40.`,
      ring:`Szintenként +2% Ring sebzés és +1% keringési sebesség.`
    } : {
      skillDamage:`+1% ${name} active skill damage per rank.`,
      skinAttackSpeed:`${name} skins gain +2% Attack Speed.`,
      calling:`${name} skill selection weight 0.35 → 0.40.`,
      ring:`+2% Ring damage and +1% orbit speed per rank.`
    };
    return generic[node] || "";
  }

  function ensureUi() {
    const panel = document.getElementById("playerUpgrade");
    if (!panel || document.getElementById("elementalUpgradeTabsV095")) return;
    const header = panel.querySelector(":scope > .panel-head");
    const tabs = document.createElement("nav");
    tabs.id = "elementalUpgradeTabsV095";
    tabs.className = "elemental-upgrade-tabs-v095";
    tabs.innerHTML = `<button type="button" data-elemental-mode="player">${escapeHtml(text("player"))}</button><button type="button" data-elemental-mode="resonance"><img src="${UI_ASSETS.point}" alt="">${escapeHtml(text("resonance"))}<i data-elemental-tab-lock></i></button>`;
    if (header) header.insertAdjacentElement("afterend", tabs);
    else panel.prepend(tabs);

    const root = document.createElement("section");
    root.id = "elementalResonanceV095";
    root.className = "elemental-resonance-v095";
    root.hidden = true;
    panel.appendChild(root);
    updateUpgradeMode();
  }

  function updateUpgradeMode() {
    const panel = document.getElementById("playerUpgrade");
    const root = document.getElementById("elementalResonanceV095");
    if (!panel || !root) return;
    const resonance = runtime.view === "resonance";
    panel.classList.toggle("resonance-mode-v095", resonance);
    root.hidden = !resonance;
    panel.querySelectorAll("[data-elemental-mode]").forEach(button => button.classList.toggle("active", button.dataset.elementalMode === runtime.view));
    const lock = panel.querySelector("[data-elemental-tab-lock]");
    if (lock) lock.textContent = isUnlocked(window.UI?.save) ? "" : `🔒 ${accountLevel(window.UI?.save)}/${unlockLevel()}`;
    if (resonance) renderResonance();
    else if(document.getElementById("astralResonance")?.open){
      closeResetDialog();
      document.getElementById("astralResonance")?.close();
    }
  }

  function nodeState(save, element, node) {
    const rank = effectiveRank(save, element, node);
    if (rank >= limit(element,node)) return {name:"maxed", asset:UI_ASSETS.nodeMaxed};
    const index = pathFor(element).indexOf(node);
    const gated = index > 0 && effectiveRank(save, element, pathFor(element)[index - 1]) < limit(element,pathFor(element)[index - 1]);
    if (gated) return {name:"locked", asset:UI_ASSETS.nodeLocked};
    if (rank > 0) return {name:"invested", asset:UI_ASSETS.nodeInvested};
    return {name:"available", asset:UI_ASSETS.nodeAvailable};
  }

  function renderResonance() {
    ensureUi();
    const root = document.getElementById("elementalResonanceV095");
    const save = normalizeSave(window.UI?.save || {}, {award:false});
    if (!root || runtime.view !== "resonance") return;
    const unlocked = isUnlocked(save);
    if (!unlocked) {
      closeResetDialog();
      document.getElementById("astralResonance")?.close();
      root.innerHTML = `<article class="elemental-locked-v095"><img src="${UI_ASSETS.locked}" alt=""><small>${escapeHtml(text("resonance"))}</small><h2>${escapeHtml(text("locked"))}</h2><p>${escapeHtml(text("unlockAt"))} <b>${unlockLevel()}</b></p><div><i style="width:${clamp(accountLevel(save) / unlockLevel() * 100,0,100)}%"></i></div><em>${accountLevel(save)} / ${unlockLevel()}</em><p class="gm-hint-v095">${escapeHtml(text("gmHint"))}</p></article>`;
      return;
    }

    if (!ELEMENT_IDS.includes(runtime.selectedElement)) runtime.selectedElement = "blaze";
    // The existing save action can consume the confirm click before bindUi.
    // Close only after the refreshed ranks actually show a completed reset.
    if(document.getElementById("elementalResetModalV095")?.matches(":not(.hidden)") && !permanentSpent(save)){
      closeResetDialog();
      runtime.selectedNode=null;
    }
    root.replaceChildren();
    const element = runtime.selectedElement, def=ELEMENTS[element], en=language()==="en";
    const path=pathFor(element),names=COPY[language()].nodeNames;
    const next=path.find(n=>effectiveRank(save,element,n)<limit(element,n));
    const selected=path.includes(runtime.selectedNode)?runtime.selectedNode:next||path.at(-1);
    const rank=effectiveRank(save,element,selected),max=limit(element,selected);
    const state=nodeState(save,element,selected).name;
    const spent=branchSpent(save,element);
    const burn=effectiveRank(save,element,"passive")*5+20;
    const cap=effectiveRank(save,element,"capstone");
    const passive={
      blaze:en?`Every ${cap?4:5}th hit ignites for 5s.`:`Minden ${cap?4:5}. találat 5 mp-re felgyújt.`,
      tidecall:"Soaked · "+(cap?"4 × 2%":"3 × 1.5%")+(en?" slow for 8s.":" lassítás 8 mp-re."),
      stoneveil:"Shield · "+(cap?20:15)+(en?"% shield after 13s without damage. +5% speed when unshielded.":"% pajzs 13 sérülésmentes mp után. Pajzs nélkül +5% mozgás."),
      windborne:"Wind Blow · +5% "+(en?"speed":"mozgás")+" + 5 × "+(cap?2:1)+(en?"% while running. Damage interrupts.":"% futáskor. Sérülés megszakítja."),
      celestial:"Holy · +4% ATK, "+((cap?8:4)+effectiveRank(save,element,"skin")*.5)+"% HP / 2s. "+(en?"Full HP":"Teljes HP")+" · +0.1% ATK / 10s × 100",
      abyssal:en?"Whisper Soul · Every 5th hit ricochets.":"Whisper Soul · Minden 5. találat továbbpattan."
    }[element];
    const fire=element==="blaze"&&selected==="passive";
    const title=fire?"Burn":names[selected];
    const details=fire?passive:nodeDescription(element,selected);
    const value=r=>selected==="power"?affinityPercent(r):fire?20+r*5:r;
    const units=fire?(en?"% ATK/s":"% ATK/mp"):selected==="power"?"%":"";
    const progress=selected==="power"||fire
      ? `${value(rank)}${units?"%":""}${rank<max?` → <b>${value(rank+1)}${units}</b>`:units.slice(1)}`
      : state==="maxed"?"✓ MAX":(en?"Rank ":"Szint ")+rank+" → <b>"+(rank+1)+"</b>";
    const icons={power:"burn",skillDamage:"meteor",skinAttackSpeed:"tempo",calling:"star",ring:"ring",passive:"burn",skin:"star",capstone:"phoenix"};
    const affinityIcon=id=>id==="abyssal"?"assets/ui/elemental_resonance/astral/void.webp":ELEMENTS[id].icon;
    const icon=n=>element!=="blaze"&&(n==="power"||n==="passive")
      ? `<img alt="" class="ar-affinity" src="${affinityIcon(element)}">`
      : `<img alt="" class="ar-glyph" src="assets/ui/elemental_resonance/astral/${icons[n]}.webp">`;
    const cost=resetCost(save);
    const hint=state==="locked"?names[path[path.indexOf(selected)-1]]+" · MAX":state==="maxed"?"✓ MAX":text("noPoints");
    const points=availablePoints(save);
    const allowed=canSpend(save,element,selected);
    let dialog=document.getElementById("astralResonance");
    if(!dialog){
      dialog=document.createElement("dialog");
      dialog.id="astralResonance";
      dialog.setAttribute("role","dialog");
      dialog.setAttribute("aria-modal","true");
      dialog.setAttribute("aria-label",text("resonance"));
      dialog.innerHTML='<div class="ar-stage"></div>';
      dialog.addEventListener("close",()=>dialog.removeAttribute("aria-modal"));
      dialog.addEventListener("cancel",e=>{
        e.preventDefault();
        if(dialog.querySelector(".elemental-reset-modal-v095:not(.hidden)"))closeResetDialog();
        else {runtime.view="player";updateUpgradeMode();}
      });
      document.body.appendChild(dialog);
    }
    const stage=dialog.firstElementChild;
    const summary=runtime.selectedNode==="overview";
    const showSummary=summary?Object.keys(SKILLS).filter(id=>SKILLS[id].element===element).map(id=>skillCopy(id).name).join(" · "):"";
    const focus=dialog.contains(document.activeElement)?document.activeElement?.dataset?.astralFocus:null;
    const key=[element,language(),spent,points,!!runtime.gmActive,selected,summary,cost,!!save.settings?.reducedMotion].join("/");
    if(stage.dataset.key===key && dialog.open)return;
    const phase=stage.dataset.key?.startsWith(element+"/")?stage.querySelector(".ar-sheet")?.getAnimations?.()[0]?.currentTime:0;
    stage.dataset.key=key;
    stage.style.cssText=`--tone:${def.color};--light:${def.glow};--hue:${[0,190,20,133,30,253][ELEMENT_IDS.indexOf(element)]}deg`;
    const buttons=path.map((n,i)=>{
      const angle=(155+255*i/(path.length-1))*Math.PI/180;
      const locked=nodeState(save,element,n).name==="locked";
      const label=names[n]+" · "+effectiveRank(save,element,n)+"/"+limit(element,n);
      return `<button class="ar-node ${locked?"ar-locked":""}" style="left:${50+39*Math.cos(angle)}%;top:${50+39*Math.sin(angle)}%" data-ar-select="${n}" data-astral-focus="${n}" aria-pressed="${!summary&&selected===n}" title="${label}" aria-label="${label}">${locked?'<i></i>':icon(n)}</button>`;
    }).join("");
    const description=summary?passive+(element==="blaze"?" "+burn+(en?"% ATK/s":"% ATK/mp"):""):details;
    stage.innerHTML=`
      <div class="ar-header">
        <button data-elemental-mode="player" aria-label="${text("player")}"><span>❮</span></button>
        <strong>Elemental Resonance</strong>
        <span class="ar-points" title="${runtime.gmActive?text("gmTemporary"):text("points")}"><img src="${UI_ASSETS.point}" alt="">${runtime.gmActive?"GM · ":""}${points} RP</span>
        <button data-elemental-reset aria-label="${text("reset")}" title="${text("reset")} · ${cost?cost+' Bloom Gem':text('freeReset')}" ${!runtime.gmActive&&!permanentSpent(save)?"disabled":""}>↺ <span>${en?"Reset":"Visszaállítás"}</span></button>
      </div>
      <nav class="ar-elements">${ELEMENT_IDS.map(id=>`<button data-astral-focus="${id}" data-elemental-branch="${id}" aria-pressed="${id===element}" title="${ELEMENTS[id].name} · ${branchSpent(save,id)} / ${capacity(id)}"><img alt="" src="${affinityIcon(id)}"><span>${ELEMENTS[id].name}</span></button>`).join("")}</nav>
      <div class="ar-wheel">
        <div class="ar-orbit"></div>
        <button class="ar-center" data-ar-select="overview" data-astral-focus="overview" title="${en?"Affinity details":"Elem részletei"}">
          <span class="ar-sheet" style="background-image:url(assets/ui/elemental_resonance/astral/${element}.webp);${save.settings?.reducedMotion?"animation:none":""}"></span>
          <strong>${def.name}</strong><i></i><b>${spent} / ${capacity(element)}</b>
        </button>
        ${buttons}
      </div>
      <section class="ar-detail" aria-live="polite">
        ${summary?`<img class="ar-affinity" alt="" src="${affinityIcon(element)}">`:icon(selected)}
        <strong>${summary?def.name:title}</strong>
        <span class="ar-rank">${summary?spent:rank} / ${summary?capacity(element):max}</span>
        <p>${escapeHtml(description)}</p>
        <div class="ar-value">${summary?showSummary||"+"+affinityPercent(effectiveRank(save,element,"power"))+"%":progress}</div>
        ${summary?`<button class="ar-buy" data-ar-select="${next||path.at(-1)}">${en?"Upgrades":"Fejlesztések"}</button>`:
        `<button class="ar-buy" data-astral-focus="buy" data-elemental-node="${selected}" ${allowed?"":"disabled"}>${allowed?(en?"Upgrade":"Fejlesztés")+' <img alt="" src="'+UI_ASSETS.point+'"> 1 RP':state==="locked"?(en?"Requires ":"Feltétel · ")+hint:hint}</button>`}
      </section>
      ${runtime.gmActive?`<small class="ar-gm">${text("gmTemporary")}</small>`:""}`;
    if(!dialog.open){dialog.setAttribute("aria-modal","true");dialog.showModal();dialog.scrollTop=0;}
    if(phase)for(const track of stage.querySelector(".ar-sheet").getAnimations())track.currentTime=phase;
    if(focus)stage.querySelector('[data-astral-focus="'+focus+'"]')?.focus({preventScroll:true});
  }

  function showResetDialog() {
    const save = normalizeSave(window.UI?.save || {}, {award:false});
    if (runtime.gmActive) {runtime.selectedNode=null;return applyReset();}
    if (!permanentSpent(save)) return;
    const cost = resetCost(save);
    const insufficient=cost > (Number(save.bloomGems ?? save.blossomGems)||0);
    let modal = document.getElementById("elementalResetModalV095");
    if (!modal) {
      modal = document.createElement("section");
      modal.id = "elementalResetModalV095";
      modal.className = "elemental-reset-modal-v095 hidden";
      (document.getElementById("astralResonance")||document.body).appendChild(modal);
    }
    modal.innerHTML = `<button type="button" class="backdrop" data-elemental-reset-close></button><article><img src="${UI_ASSETS.point}" alt=""><h2>${escapeHtml(text("reset"))}</h2><p>${escapeHtml(text("resetConfirm"))}</p><strong>${cost ? `${cost} Bloom Gem` : text("freeReset")}</strong><div><button type="button" data-elemental-reset-close>${language()==="en"?"Cancel":"Mégse"}</button><button type="button" class="primary" data-elemental-reset-confirm ${insufficient?"disabled":""}>${insufficient?text("notEnoughGems"):"OK"}</button></div></article>`;
    modal.classList.remove("hidden");
    document.querySelector("#astralResonance .ar-stage").inert=true;
    modal.querySelector("article button").focus();
  }

  function closeResetDialog() {
    document.getElementById("elementalResetModalV095")?.classList.add("hidden");
    const stage=document.getElementById("astralResonance")?.firstElementChild;
    if(stage)stage.inert=false;
  }

  function decorateSkins() {
    for (const skin of window.CHERRIFT_DATA.skins || []) {
      skin.elementalAffinity = SKIN_ELEMENTS[skin.id] || "cute";
      const config = window.CHERRIFT_CONFIG?.player?.skins?.[skin.id];
      if (config) config.elementalAffinity = skin.elementalAffinity;
    }
    const skin = window.CHERRIFT_DATA.skins?.[window.UI?.skinIndex || 0];
    const target = document.getElementById("skinRarity")?.parentElement || document.getElementById("skinName")?.parentElement;
    if (!skin || !target) return;
    const element = ELEMENTS[SKIN_ELEMENTS[skin.id] || "cute"];
    let badge = document.getElementById("skinElementBadgeV095");
    if (!badge) {
      badge = document.createElement("div");
      badge.id = "skinElementBadgeV095";
      badge.className = "skin-element-badge-v095";
      document.getElementById("skinRarity")?.insertAdjacentElement("afterend", badge);
    }
    badge.style.setProperty("--element", element.color);
    badge.innerHTML = `<img src="${element.icon}" alt=""><span>${escapeHtml(element.name)}<small>${element.cosmetic ? escapeHtml(text("cute")) : "ELEMENTAL AFFINITY"}</small></span>`;
  }

  function bindUi() {
    if (runtime.uiBound) return;
    runtime.uiBound = true;
    document.addEventListener("click", event => {
      const mode = event.target.closest("[data-elemental-mode]");
      if (mode) {
        event.preventDefault();
        runtime.view = mode.dataset.elementalMode === "resonance" ? "resonance" : "player";
        updateUpgradeMode();
        return;
      }
      const branch = event.target.closest("[data-elemental-branch]");
      if (branch) {
        runtime.selectedElement = branch.dataset.elementalBranch;
        runtime.selectedNode = null;
        renderResonance();
        return;
      }
      const choice=event.target.closest("[data-ar-select]");
      if(choice){
        runtime.selectedNode=choice.dataset.arSelect;
        renderResonance();
        return;
      }
      const node = event.target.closest("[data-elemental-node]");
      if (node) {
        event.preventDefault();
        spendPoint(runtime.selectedElement, node.dataset.elementalNode);
        return;
      }
      if (event.target.closest("[data-elemental-reset]")) {
        event.preventDefault();
        showResetDialog();
        return;
      }
      if (event.target.closest("[data-elemental-reset-close]")) {
        event.preventDefault();
        closeResetDialog();
        return;
      }
      if (event.target.closest("[data-elemental-reset-confirm]")) {
        event.preventDefault();
        closeResetDialog();
        runtime.selectedNode=null;
        applyReset();
      }
    });
  }

  function patchStorage() {
    const previousLoad = window.CherriftStorage.load.bind(window.CherriftStorage);
    const previousSave = window.CherriftStorage.save.bind(window.CherriftStorage);
    window.CherriftStorage.load = function loadElementalSave() {
      return normalizeSave(previousLoad());
    };
    window.CherriftStorage.save = function saveElementalProgress(save) {
      const before = Number(save?.elementalResonance?.points) || 0;
      normalizeSave(save, {
        onAward:amount => queueMicrotask(() => {
          if (window.UI?.save === save && amount > 0 && (Number(save.elementalResonance?.points) || 0) > before) {
            window.UI.toast?.(`+${amount} ${text("points")}`);
          }
        })
      });
      return previousSave(save);
    };
  }

  function patchUi() {
    const previousInit = window.UI.init?.bind(window.UI);
    if (previousInit) window.UI.init = function initElemental(save, game) {
      normalizeSave(save);
      const result = previousInit(save, game);
      ensureUi();
      decorateSkins();
      return result;
    };

    const previousOpen = window.UI.open?.bind(window.UI);
    if (previousOpen) window.UI.open = function openElemental(panel, ...args) {
      if(panel!=="playerUpgrade" && runtime.view==="resonance"){runtime.view="player";updateUpgradeMode();}
      const result = previousOpen(panel, ...args);
      if (panel === "playerUpgrade") {
        ensureUi();
        updateUpgradeMode();
      }
      return result;
    };

    const previousRefresh = window.UI.refreshMenu?.bind(window.UI);
    if (previousRefresh) window.UI.refreshMenu = function refreshElemental(...args) {
      normalizeSave(this.save);
      syncGm(this.save);
      const result = previousRefresh(...args);
      if (document.getElementById("playerUpgrade") && !document.getElementById("playerUpgrade").classList.contains("hidden")) updateUpgradeMode();
      decorateSkins();
      return result;
    };

    const previousSkin = window.UI.renderSkinCarousel?.bind(window.UI);
    if (previousSkin) window.UI.renderSkinCarousel = function renderElementalSkin(...args) {
      const result = previousSkin(...args);
      decorateSkins();
      return result;
    };
  }

  function gearElementBonus(game, element) {
    const aliases = {
      blaze:["blazeDamage","fireDamage","fireDmg"],
      tidecall:["tidecallDamage","waterDamage","waterDmg"],
      stoneveil:["stoneveilDamage","earthDamage","earthDmg"],
      windborne:["windborneDamage","airDamage","airDmg"],
      celestial:["celestialDamage","lightDamage","lightDmg"],
      abyssal:["abyssalDamage","darkDamage","darkDmg"]
    }[element] || [];
    let total = 0;
    for (const item of Object.values(game?.save?.equipped || {})) {
      for (const key of aliases) total += Number(item?.stats?.[key]) || 0;
    }
    return Math.max(0, total > 0 && total <= 1 ? total : total / 100);
  }

  function elementalMultiplier(game, element, flags={}) {
    const save = game.save;
    let bonus = gearElementBonus(game, element) + effectiveRank(save, element, "power") * .01;
    if (flags.skill) bonus += effectiveRank(save, element, "skillDamage") * .01;
    if (flags.ring) bonus += effectiveRank(save, element, "ring") * .02;
    return 1 + bonus;
  }

  function dealElementalDamage(game, enemy, baseDamage, element, flags={}) {
    if (!enemy || enemy.dead || !(baseDamage > 0)) return 0;
    const amount = flags.fixed ? baseDamage : baseDamage * elementalMultiplier(game, element, flags);
    const before=game.effects?.length||0;
    game.__elementalProcDepth = (game.__elementalProcDepth || 0) + 1;
    try {
      game.damageEnemy(enemy, amount);
      tintDamage(game,before,element,enemy);
    } finally {
      game.__elementalProcDepth--;
    }
    return amount;
  }

  function tintDamage(game,start,element,enemy) {
    const fx=game.effects?.findLast?.((e,i)=>i>=start && e.type==="damageText");
    if (!fx) return;
    fx.affinityTint=ELEMENTS[element].color;
    // Aggregate multi-hit bursts per target and element, leaving basic hits separate.
    const labels=status(enemy).labels ||= {};
    const previous=labels[element];
    if(previous && previous.t<.22 && game.effects.includes(previous)) {
      previous.value+=fx.value;
      game.effects.splice(game.effects.indexOf(fx),1);
      return;
    }
    labels[element]=fx;
    const index=ELEMENT_IDS.indexOf(element);
    fx.x=enemy.x+(index%2?1:-1)*36;
    fx.y=enemy.y-(enemy.r||18)-48-Math.floor(index/2)*22;
  }

  function addEffect(game, type, data={}) {
    game.effects ||= [];
    if (game.effects.length > 220) return;
    if(type==="elemental_sprite_v095") scatter(game,data);
    game.effects.push({type, t:0, life:.4, ...data});
  }

  function livingEnemies(game) {
    return (game.enemies || []).filter(enemy => enemy && !enemy.dead);
  }

  function nearestFrom(game, x, y, range=1000, exclude=null) {
    let selected = null;
    let distance = range;
    for (const enemy of game.enemies || []) {
      if (!enemy || enemy.dead || enemy === exclude) continue;
      const current = Math.hypot(enemy.x - x, enemy.y - y);
      if (current < distance) {
        selected = enemy;
        distance = current;
      }
    }
    return selected;
  }

  function status(enemy) {
    return enemy.__elementalStatusV095 || (enemy.__elementalStatusV095 = {});
  }

  function applySoaked(game,enemy, stacks=1) {
    if (!enemy || enemy.dead) return;
    const state = status(enemy);
    state.tidalCap=!!effectiveRank(game.save,"tidecall","capstone");
    state.soaked = Math.min(state.tidalCap?4:3, integer(state.soaked) + stacks);
    state.soakedTimer = 8;
  }

  function travelEffect(game, element, from, to, assetKey, impactKey) {
    addEffect(game, "elemental_travel_v095", {element, assetKey, impactKey, x:from.x, y:from.y, x2:to.x, y2:to.y, life:.34});
  }

  function triggerPassive(game, enemy, swing) {
    const player = game.player;
    if (!player || !isUnlocked(game.save)) return;
    const element = SKIN_ELEMENTS[player.skin] || "cute";
    if (element === "cute") return;
    player.__elementalHitCounters ||= {};
    const count = player.__elementalHitCounters[element] = integer(player.__elementalHitCounters[element]) + 1;
    const passive = effectiveRank(game.save, element, "passive");
    const capstone = effectiveRank(game.save, element, "capstone") > 0;

    if (element === "blaze") {
      const every = capstone ? 4 : 5;
      if (count % every || !enemy || enemy.dead) return;
      const state = status(enemy);
      state.burn = {remaining:5, ticks:5, tick:state.burn?.tick || 1, damage:player.damage * (.20 + passive * .05)};
      addEffect(game, "elemental_sprite_v095", {element,  x:enemy.x, y:enemy.y, size:76, endSize:98, life:.42});
      return;
    }

    if (element==="tidecall") applySoaked(game,enemy);
    if (element==="celestial" && capstone) {
      const a=player.affinityState;
      if (!a) return;
      if (!swing || swing!==a.swing) {
        a.swing=swing;
        a.strikes++;
        if (a.strikes%6===0) a.holy=Math.min(100,a.holy+1);
      }
      if (a.strikes%6===0 && !enemy.dead) {
        if (!enemy.isTrainingDummyV094 && !enemy.isBoss) status(enemy).push=.16;
        pulse(game,element,enemy);
      }
    }

    if (element === "abyssal" && count % 5 === 0) {
      const limit = capstone ? 5 : 4;
      const x=enemy?.x||player.x,y=enemy?.y||player.y;
      const targets = livingEnemies(game).map(e=>({e,d:Math.hypot(e.x-x,e.y-y)})).sort((a,b)=>a.d-b.d).slice(0,limit).map(entry=>entry.e);
      const base = player.damage * (2 + passive * .05);
      let from = {x:player.x,y:player.y-16};
      for (const target of targets) {
        travelEffect(game, element, from, target, "abyssalProjectile", "abyssalImpact");
        dealElementalDamage(game, target, base, element, {passive:true});
        status(target).abyssalTimer = 1.3;
        from = target;
      }
    }
  }

  function incomingHit(game,amount,source) {
    const p=game.player,a=p?.affinityState;
    if (!a || !(amount>0)) return;
    a.hit=true;
    a.charge=a.buff=a.stacksWind=a.full=0;
    const attacker=source?.type==="enemyProjectile"?source.source:source;
    if (a.id==="stoneveil" && a.cap && attacker && !attacker.dead) {
      // The incoming amount already includes armour and world scaling.
      dealElementalDamage(game,attacker,amount*.4,"stoneveil",{fixed:true});
      pulse(game,"stoneveil",attacker);
    }
  }

  function pulse(game,element,target) {
    addEffect(game,"elemental_sprite_v095",{element,x:target.x,y:target.y,size:44,endSize:106,life:.46});
  }

  function updateAffinity(game,dt,dx,dy) {
    const p=game.player,a=p.affinityState;
    if (!a || p.hp<=0) return;
    if (a.id==="stoneveil") {
      const max=p.soulShieldMax=p.maxHp*(a.cap ? .20 : .15);
      if (a.hit || p.soulShield>=max) a.charge=0;
      else if ((a.charge+=dt)>=13-1e-8) {
        p.soulShield=max;
        a.charge=0;
        pulse(game,a.id,p);
      }
    }
    if (a.id==="windborne" && !a.hit) {
      const length=Math.hypot(dx,dy);
      if (length>.001) {
        const x=dx/length,y=dy/length;
        if (!a.cap && a.charge && x*a.x+y*a.y<.985) a.charge=0;
        if (!a.charge || a.cap) {a.x=x;a.y=y;}
        a.buff=0;
        a.charge=Math.min(5,a.charge+dt);
        a.stacksWind=Math.floor(a.charge+1e-8);
      } else {
        if (a.cap && a.stacksWind) {
          a.buff=5;
          a.tempo=a.stacksWind*.02;
          pulse(game,a.id,p);
        } else a.buff=Math.max(0,a.buff-dt);
        a.charge=a.stacksWind=0;
      }
    }
    if (a.id==="celestial") {
      a.full=!a.hit && p.hp>=p.maxHp?a.full+dt:0;
      if (a.full>=10-1e-8) {a.full=0;a.holy=Math.min(100,a.holy+1);}
      if ((a.regen+=dt)>=2-1e-8) {
        a.regen-=2;
        if (p.hp<p.maxHp) {
          p.hp=Math.min(p.maxHp,p.hp+p.maxHp*((a.cap ? .08 : .04)+a.rank*.005));
          pulse(game,a.id,p);
        }
      }
    }
    a.hit=false;
  }

  // Scope dynamic modifiers to simulation so permanent level-up stats stay independent.
  function simulate(game,dt,update) {
    const p=game.player,a=p?.affinityState;
    if (!p || window.CHERRIFT_RUN_SCENE?.arriving?.(game) || game.mode!=="playing" || game.__hitStopV085>0) return update.call(game,dt);
    const x=p.x,y=p.y;
    let speed=1,tempo=1,atk=1;
    if (a?.id==="windborne") {
      speed+=.05+a.stacksWind*(a.cap ? .02 : .01);
      tempo+=a.tempo*a.buff/5;
    }
    if (a?.id==="stoneveil" && !p.soulShield) speed+=.05;
    if (a?.id==="celestial") atk+=.04+a.holy*.001;
    p.speed*=speed;
    p.fireInterval/=tempo;
    p.damage*=atk;
    try {
      const result=update.call(game,dt);
      if (game.player===p && game.mode==="playing" && p.hp>0 && !game.stageState?.victoryPending) {
        updateAffinity(game,dt,p.x-x,p.y-y);
        updateElemental(game,dt);
      }
      return result;
    } finally {
      p.speed/=speed;
      p.fireInterval*=tempo;
      p.damage/=atk;
    }
  }

  function applySkinResonance(game) {
    const player = game.player;
    if (!player || !isUnlocked(game.save)) return;
    const element = SKIN_ELEMENTS[player.skin] || "cute";
    if (element === "cute") return;
    const attackSpeed = effectiveRank(game.save, element, "skinAttackSpeed");
    if (attackSpeed) player.fireInterval /= 1.02;
    const ranks = effectiveRank(game.save, element, "skin");
    player.affinityState={id:element,rank:ranks,cap:!!effectiveRank(game.save,element,"capstone"),
      charge:0,buff:0,tempo:0,stacksWind:0,regen:0,full:0,holy:0,strikes:0};
    if (!ranks) return;
    if (element === "blaze" || element === "abyssal") player.damage *= 1 + ranks * .01;
    if (element === "tidecall") {
      const extra = player.maxHp * ranks * .01;
      player.maxHp += extra;
      player.hp += extra;
    }
    if (element === "stoneveil") {
      const extra = player.maxHp * ranks * .02;
      player.maxHp += extra;
      player.hp += extra;
    }
    if (element === "windborne") player.speed *= 1 + ranks * .005;
    if (element === "celestial") {
      player.hp+=player.maxHp*ranks*.005;
      player.maxHp*=1+ranks*.005;
    }
  }

  function skillLevel(game, id) {
    return integer(game.player?.elementalSkills?.[id], SKILLS[id]?.max || 0);
  }

  function learnSkill(game, id) {
    const skill = SKILLS[id];
    if (!skill || !game.player || !isUnlocked(game.save)) return;
    game.player.elementalSkills ||= {};
    const next = Math.min(skill.max, skillLevel(game,id) + 1);
    game.player.elementalSkills[id] = next;
    game.player.elementalCooldowns ||= {};
    if (skill.kind !== "ring" && !Number.isFinite(game.player.elementalCooldowns[id])) game.player.elementalCooldowns[id] = .35;
    const copy = COPY[language()].skills[id];
    window.UI?.toast?.(`${copy[0]} ${text("rank")} ${next}/${skill.max}`);
  }

  // Test Map tooling uses these helpers to change only the current run. They
  // deliberately never touch the save or Resonance point allocation.
  function setRunSkillLevel(game, id, value) {
    const skill = SKILLS[id];
    if (!skill || !game?.player || !isUnlocked(game.save)) return false;
    const next = integer(value, skill.max);
    game.player.elementalSkills ||= {};
    game.player.elementalCooldowns ||= {};
    if (next > 0) {
      game.player.elementalSkills[id] = next;
      if (skill.kind !== "ring" && !Number.isFinite(Number(game.player.elementalCooldowns[id]))) game.player.elementalCooldowns[id] = .12;
    } else {
      delete game.player.elementalSkills[id];
      delete game.player.elementalCooldowns[id];
      game.__elementalProjectiles = (game.__elementalProjectiles || []).filter(projectile => projectile.skillId !== id);
      if (id === "blaze_meteor") game.__elementalDelayed = [];
    }
    updateRings(game,false);
    return next;
  }

  function resetRunSkills(game) {
    if (!game?.player) return false;
    game.player.elementalSkills = {};
    game.player.elementalCooldowns = {};
    game.__elementalProjectiles = [];
    game.__elementalDelayed = [];
    updateRings(game);
    return true;
  }

  function skillCopy(id) {
    const copy = COPY[language()].skills[id];
    return copy ? {name:copy[0], description:copy[1]} : null;
  }

  function weightedOptions(game, count=3) {
    const general = (window.CHERRIFT_DATA.upgrades || []).map(upgrade => ({value:upgrade, weight:1}));
    if (!isUnlocked(game.save)) return general.sort(() => Math.random() - .5).slice(0,count).map(entry => entry.value);
    const elemental = Object.values(SKILLS).filter(skill => skillLevel(game,skill.id) < skill.max).map(skill => {
      const copy = COPY[language()].skills[skill.id];
      return {
        weight:.35 + effectiveRank(game.save, skill.element, "calling") * .05,
        value:{
          id:`elemental_${skill.id}`,
          name:copy[0],
          desc:`${ELEMENTS[skill.element].name} · ${copy[1]} · ${text("rank")} ${skillLevel(game,skill.id)+1}/${skill.max}`,
          elementalSkill:skill.id,
          elementalIcon:ELEMENTS[skill.element].icon,
          apply:() => learnSkill(game,skill.id)
        }
      };
    });
    const pool = [...general, ...elemental];
    const selected = [];
    while (pool.length && selected.length < count) {
      const total = pool.reduce((sum,entry) => sum + entry.weight, 0);
      let roll = Math.random() * total;
      let index = 0;
      for (; index < pool.length - 1; index++) {
        roll -= pool[index].weight;
        if (roll <= 0) break;
      }
      selected.push(pool.splice(index,1)[0].value);
    }
    return selected;
  }

  function patchLevelUpChoices() {
    window.UI.showLevelUp = function showElementalLevelUp(game) {
      const list = document.getElementById("upgrades");
      if (!list) return;
      list.innerHTML = "";
      if (window.CHERRIFT_SKILL_SELECTION?.render(game, weightedOptions(game,3))) return;
      for (const upgrade of weightedOptions(game,3)) {
        const button = document.createElement("button");
        button.className = `upgrade-card${upgrade.elementalSkill ? " elemental-upgrade-card-v095" : ""}`;
        button.innerHTML = `${upgrade.elementalIcon ? `<img src="${upgrade.elementalIcon}" alt="">` : ""}<strong>${escapeHtml(upgrade.name)}</strong><span>${escapeHtml(upgrade.desc)}</span>`;
        button.onclick = () => game.applyUpgrade(upgrade);
        list.appendChild(button);
      }
      document.getElementById("levelModal")?.classList.remove("hidden");
    };
  }

  function loadElementalAssets(game) {
    if (game.__elementalAssetsV095) return game.__elementalAssetsV095;
    game.__elementalAssetsV095 = Promise.all(Object.entries(EFFECT_ASSETS).map(([key,source]) => game.assets.get(key) ? true : game.assets.loadImage(key, `${source}?v=el0951`)));
    return game.__elementalAssetsV095;
  }

  function initializeRun(game) {
    const player = game.player;
    if (!player) return;
    player.affinityState=null;
    game.__sparkCursor=0;
    game.__embers=[];
    player.elementalAffinity = SKIN_ELEMENTS[player.skin] || "cute";
    player.elementalSkills = {};
    player.elementalCooldowns = {};
    player.__elementalHitCounters = {};
    game.__elementalProjectiles = [];
    game.__elementalDelayed = [];
    game.__elementalRingVisuals = [];
    applySkinResonance(game);
  }

  function schedule(game, delay, callback) {
    game.__elementalDelayed ||= [];
    game.__elementalDelayed.push({delay, callback});
  }

  function explode(game, x, y, element, radius, baseDamage) {
    addEffect(game, "elemental_sprite_v095", {element, x, y, size:radius*1.35, endSize:radius*2.05, life:.46});
    addEffect(game, "elemental_range_v095", {element, assetKey:element === "blaze" ? "blazeRange" : null, x, y, radius, life:.52});
    for (const enemy of livingEnemies(game)) if (Math.hypot(enemy.x-x,enemy.y-y) <= radius + (enemy.r || 0)) dealElementalDamage(game,enemy,baseDamage,element,{skill:true});
  }

  function spawnProjectile(game, projectile) {
    game.__elementalProjectiles ||= [];
    projectile.y=game.player.y;
    if(!projectile.tornado || projectile.first) addEffect(game,"elemental_cast",{x:projectile.x,y:projectile.y,element:projectile.element,life:.24});
    game.__elementalProjectiles.push({
      __elementalProjectileV095:true,
      style:"elemental_projectile_v095",
      life:2,
      maxLife:2,
      r:12,
      hitIds:new Set(),
      pierce:1,
      ...projectile
    });
  }

  function castSkill(game, skill, level) {
    const player = game.player;
    const target = nearestFrom(game, player.x, player.y, 980);
    if (!target) return false;
    const dx = target.x-player.x;
    const dy = target.y-player.y;
    const length = Math.hypot(dx,dy) || 1;

    if (skill.id === "blaze_meteor") {
      const count = level >= skill.max ? 3 : 1;
      for (let index=0; index<count; index++) {
        const x = target.x + (index ? (Math.random()-.5)*150 : 0);
        const y = target.y + (index ? (Math.random()-.5)*150 : 0);
        const delay = index * .22;
        schedule(game, delay, () => addEffect(game,"elemental_meteor_v095",{element:"blaze",x,y,radius:level>=skill.max?118:94,life:.52}));
        schedule(game, delay+.52, () => explode(game,x,y,"blaze",level>=skill.max?118:94,player.damage*(1.7+level*.18)));
      }
      return true;
    }

    if (skill.id === "blaze_fireball") {
      spawnProjectile(game,{skillId:skill.id,element:"blaze",x:player.x,y:player.y-12,vx:dx/length*510,vy:dy/length*510,r:12,size:48,baseDamage:player.damage*(1.12+level*.08),explodeAtMax:level>=skill.max,life:2.1,maxLife:2.1});
      return true;
    }

    if (skill.id === "tidecall_wave") {
      spawnProjectile(game,{skillId:skill.id,element:"tidecall",x:player.x,y:player.y-8,vx:dx/length*390,vy:dy/length*390,r:level>=skill.max?64:42,size:level>=skill.max?126:94,drawWidth:level>=skill.max?142:108,drawHeight:70,baseDamage:player.damage*(.72+level*.06),pierce:999,life:2.2,maxLife:2.2,maxRank:level>=skill.max});
      return true;
    }

    if (skill.id === "tidecall_bomb") {
      spawnProjectile(game,{skillId:skill.id,element:"tidecall",x:player.x,y:player.y-12,vx:dx/length*410,vy:dy/length*410,r:15,size:54,baseDamage:player.damage*(.85+level*.08),explosionDamage:player.damage*(1.05+level*.10),explosionRadius:96+level*6,life:2.4,maxLife:2.4});
      return true;
    }

    if (skill.id === "windborne_tornado") {
      const count = level;
      const baseAngle = Math.atan2(dy,dx);
      const spread = Math.min(.52, (count-1)*.11);
      for (let index=0; index<count; index++) {
        const angle = baseAngle + (count === 1 ? 0 : -spread/2 + spread*index/(count-1));
        const speed = level>=skill.max ? 520 : 450;
        spawnProjectile(game,{skillId:skill.id,element:"windborne",x:player.x,y:player.y-8,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,r:level>=skill.max?30:23,size:level>=skill.max?88:68,baseDamage:player.damage*(.48+level*.05),pierce:999,life:2.25,maxLife:2.25,tornado:true,first:index===0});
      }
      return true;
    }
    return false;
  }

  function projectileHit(game, projectile, enemy) {
    if (projectile.hitIds.has(enemy)) return;
    projectile.hitIds.add(enemy);
    dealElementalDamage(game,enemy,projectile.baseDamage,projectile.element,{skill:true});

    if (projectile.skillId === "blaze_fireball") {
      addEffect(game,"elemental_sprite_v095",{element:"blaze",x:enemy.x,y:enemy.y,size:70,endSize:98,life:.38});
      if (projectile.explodeAtMax) explode(game,enemy.x,enemy.y,"blaze",112,game.player.damage*.85);
    }
    if (projectile.skillId === "tidecall_wave") {
      applySoaked(game,enemy,1);
      addEffect(game,"elemental_sprite_v095",{element:"tidecall",x:enemy.x,y:enemy.y,size:62,endSize:84,life:.32});
      if (projectile.maxRank) {
        const state = status(enemy);
        state.wave=2;
      }
    }
    if (projectile.skillId === "tidecall_bomb") {
      applySoaked(game,enemy,1);
      explode(game,enemy.x,enemy.y,"tidecall",projectile.explosionRadius,projectile.explosionDamage);
    }
    if (projectile.tornado) {
      const state = status(enemy);
      state.gust=1.7;
      addEffect(game,"elemental_sprite_v095",{element:"windborne",x:enemy.x,y:enemy.y,size:60,endSize:80,life:.30});
    }
    projectile.pierce--;
    if (projectile.pierce <= 0) projectile.dead = true;
  }

  function updateProjectiles(game, dt) {
    const projectiles = game.__elementalProjectiles || [];
    for (const projectile of projectiles) {
      if (projectile.dead) continue;
      const x=projectile.x,y=projectile.y;
      projectile.x += projectile.vx * dt;
      projectile.y += projectile.vy * dt;
      projectile.life -= dt;
      for (const enemy of livingEnemies(game)) {
        if (projectile.hitIds.has(enemy)) continue;
        const dx=projectile.x-x,dy=projectile.y-y;
        const k=clamp(((enemy.x-x)*dx+(enemy.y-y)*dy)/(dx*dx+dy*dy||1),0,1);
        if (Math.hypot(x+k*dx-enemy.x,y+k*dy-enemy.y) <= projectile.r+(enemy.r||0)) {
          projectileHit(game,projectile,enemy);
          if (projectile.dead) break;
        }
      }
    }
    game.__elementalProjectiles = projectiles.filter(projectile => !projectile.dead && projectile.life > 0);
  }

  function updateDelayed(game, dt) {
    const keep = [];
    for (const item of game.__elementalDelayed || []) {
      item.delay -= dt;
      if (item.delay <= 0) {
        try { item.callback(); } catch (error) { console.error("[CHERRIFT Elemental] Delayed effect failed", error); }
      } else keep.push(item);
    }
    game.__elementalDelayed = keep;
  }

  function updateStatuses(game, dt) {
    for (const enemy of game.enemies || []) {
      const state = enemy?.__elementalStatusV095;
      if (!state || enemy.dead) continue;
      if (state.burn?.remaining > 0) {
        state.burn.remaining -= dt;
        state.burn.tick -= dt;
        while (state.burn.tick <= 1e-8 && state.burn.ticks>0 && !enemy.dead) {
          state.burn.tick += 1;
          state.burn.ticks--;
          dealElementalDamage(game,enemy,state.burn.damage,"blaze",{passive:true});
          addEffect(game,"elemental_sprite_v095",{element:"blaze",x:enemy.x,y:enemy.y,size:44,endSize:62,life:.28});
        }
        if (!state.burn.ticks) state.burn = null;
      }
      if (state.soakedTimer > 0) {
        state.soakedTimer = Math.max(0,state.soakedTimer-dt);
        if (!state.soakedTimer) state.soaked = 0;
      }
      if (state.wave>0) state.wave-=dt;
      if (state.gust>0) state.gust-=dt;
      if (state.push>0) {
        const angle=Math.atan2(enemy.y-game.player.y,enemy.x-game.player.x);
        const step=Math.min(state.push,dt)*state.push*3100;
        state.push-=dt;
        const x=enemy.x+Math.cos(angle)*step,y=enemy.y+Math.sin(angle)*step;
        const world=game.stage?.world;
        const map=world===1?window.CHERRIFT_WORLD1:world===2?window.CHERRIFT_WORLD2:window.CHERRIFT_REWORK_MAPS?.[world];
        const edge=(window.CHERRIFT_CONFIG?.worldSize||4200)/2-(enemy.r||0);
        if (Math.max(Math.abs(x),Math.abs(y))<edge && !map?.collides(game,x,y)) {enemy.x=x;enemy.y=y;}
      }
      state.holyMarkTimer = Math.max(0,(state.holyMarkTimer||0)-dt);
      state.abyssalTimer = Math.max(0,(state.abyssalTimer||0)-dt);
    }
  }

  function updateActiveSkills(game, dt) {
    const player = game.player;
    if (!player || !isUnlocked(game.save)) return;
    player.elementalCooldowns ||= {};
    for (const skill of Object.values(SKILLS)) {
      const level = skillLevel(game,skill.id);
      if (!level || skill.kind === "ring") continue;
      const timer = Number(player.elementalCooldowns[skill.id]);
      player.elementalCooldowns[skill.id] = Number.isFinite(timer) ? timer - dt : .35;
      if (player.elementalCooldowns[skill.id] <= 0) {
        const cast = castSkill(game,skill,level);
        player.elementalCooldowns[skill.id] = cast ? skill.cooldown[level-1]+player.elementalCooldowns[skill.id] : 1;
      }
    }
  }

  function updateRings(game,hit=true) {
    const player = game.player;
    game.__elementalRingVisuals = [];
    if (!player || !isUnlocked(game.save)) return;
    const ringSkills = Object.values(SKILLS).filter(skill => skill.kind === "ring" && skillLevel(game,skill.id) > 0);
    ringSkills.forEach((skill, ringIndex) => {
      const level = skillLevel(game,skill.id);
      const count = level;
      const radius = 112 + ringIndex*20;
      const speed = (.95 + ringIndex*.08) * (1 + effectiveRank(game.save,skill.element,"ring")*.01);
      for (let index=0; index<count; index++) {
        const angle = game.t*speed + index/count*Math.PI*2 + ringIndex*.55;
        const x = player.x + Math.cos(angle)*radius;
        const y = player.y + Math.sin(angle)*radius*.72;
        const size = level>=skill.max ? 54 : 44;
        game.__elementalRingVisuals.push({__elementalProjectileV095:true,style:"elemental_projectile_v095",ring:true,element:skill.element,angle,index,radius,x,y,vx:-Math.sin(angle),vy:.72*Math.cos(angle),size,drawWidth:size,drawHeight:size});
        if (!hit) continue;
        for (const enemy of game.enemies||[]) {
          if (!enemy || enemy.dead || Math.hypot(x-enemy.x,y-enemy.y) > size*.32+(enemy.r||0)) continue;
          enemy.__elementalRingNextV095 ||= {};
          const key = `${skill.id}:${index}`;
          if ((enemy.__elementalRingNextV095[key]||0) > game.t) continue;
          enemy.__elementalRingNextV095[key] = game.t + .62;
          dealElementalDamage(game,enemy,player.damage*(.30+level*.05),skill.element,{skill:true,ring:true});
          addEffect(game,"elemental_sprite_v095",{element:skill.element,x:enemy.x,y:enemy.y,size:48,endSize:66,life:.25});
        }
      }
    });
  }

  function updateElemental(game, dt) {
    updateDelayed(game,dt);
    updateStatuses(game,dt);
    updateProjectiles(game,dt);
    updateActiveSkills(game,dt);
    updateRings(game);
  }

  // Particle slots are shared by all transient bursts in a run. Their positions
  // are sampled analytically from simulation time, never from draw frequency.
  const tau=Math.PI*2;
  function detail(g) {
    const s=g.save?.settings;
    return s?.reducedMotion || s?.effectQuality==="low" ? 1 : s?.effectQuality==="high" ? 3 : 2;
  }
  function inView(g,x,y,r) {
    return !g.camera || !g.w || (Math.abs(x-g.camera.x)<g.w/(2*(g.zoom||1))+r &&
      Math.abs(y-g.camera.y)<g.h/(2*(g.zoom||1))+r);
  }
  function scatter(g,fx) {
    if (!inView(g,fx.x,fx.y,150)) return;
    const q=detail(g),pool=g.__embers ||= [];
    for(let i=0;i<q*5;i++){
      const index=g.__sparkCursor++%(q*60);
      const slot=pool[index] ||= {};
      const angle=Math.random()*tau, speed=(fx.endSize||100)*(.14+Math.random()*.46);
      Object.assign(slot,{start:g.t,life:.27+Math.random()*.34,x:fx.x,y:fx.y,
        dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed-14,element:fx.element});
    }
  }
  function sparks(g,c) {
    c.save();
    c.globalCompositeOperation="lighter";
    for(const s of g.__embers||[]) {
      const t=(g.t-s.start)/s.life;
      if(t<0||t>=1||!inView(g,s.x,s.y,145)) continue;
      const k=t*(2-t),earth=s.element==="stoneveil",water=s.element==="tidecall";
      const x=s.x+s.dx*k,y=s.y+s.dy*k+(earth||water?54:-26)*t*t;
      c.globalAlpha=(1-t)*.9;
      c.strokeStyle=ELEMENTS[s.element].glow;
      c.lineWidth=(earth?4:water?2.6:1.6)*(1-t)+.4;
      c.beginPath();c.moveTo(x,y);
      c.lineTo(x+s.dx*.14*(1-t),y+s.dy*.14*(1-t)+(water||earth?6*t:-2));
      c.stroke();
    }
    c.restore();
  }
  function corona(c,x,y,r,color,strength) {
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);light.addColorStop(1,color+"00");
    c.save();c.globalAlpha*=strength;c.globalCompositeOperation="lighter";
    c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  // Four poses per row. Looping rows wrap, impacts stop on the last pose.
  // Pivots stay on the collision point while the plume and debris move.
  function atlasFrame(c,image,row,phase,w,h,px=.5,py=.5,loop=true,blend=true) {
    const cell=image.width/4;
    const frame=loop ? ((phase%4)+4)%4 : clamp(phase,0,3);
    const i=Math.floor(frame),mix=blend ? frame-i : 0;
    const opacity=c.globalAlpha;
    const left=-w*px,top=-h*py;
    // Compensate for source-over attenuation at the midpoint.
    c.globalAlpha=opacity*(1-mix*mix);
    c.drawImage(image,cell*i+1,cell*row+1,cell-2,cell-2,left,top,w,h);
    if(mix>.001){
      c.globalAlpha=opacity*mix;
      c.drawImage(image,cell*((i+1)%4)+1,cell*row+1,cell-2,cell-2,left,top,w,h);
    }
    c.globalAlpha=opacity;
  }

  function orbitWake(c,b,def) {
    // Following the true ellipse keeps the trailing edge behind the orb on turns.
    const {angle,radius}=b;
    const grad=c.createLinearGradient(0,0,radius*(Math.cos(angle-.78)-Math.cos(angle)),
      radius*.72*(Math.sin(angle-.78)-Math.sin(angle)));
    grad.addColorStop(0,def.glow);
    grad.addColorStop(.28,def.color+"b8");
    grad.addColorStop(1,def.color+"00");
    c.fillStyle=grad;
    c.beginPath();
    for(const side of [1,-1]){
      for(let j=0;j<=12;j++){
        const f=side===1?j/12:1-j/12;
        const a=angle-.8*f, r=radius+side*(1-f)**2*b.size*.18;
        c.lineTo(r*Math.cos(a)-radius*Math.cos(angle),.72*(r*Math.sin(a)-radius*Math.sin(angle)));
      }
    }
    c.closePath();c.fill();
  }

  function animatedProjectile(g,c,b,image) {
    const def=ELEMENTS[b.element],q=detail(g),time=g.t,blend=q>1;
    const direction=Math.atan2(b.vy,b.vx);
    c.save();c.translate(b.x,b.y);c.imageSmoothingEnabled=true;
    if(b.ring){
      const size=b.size*1.1;
      if(q>1) orbitWake(c,b,def);
      corona(c,0,0,size*.74,def.color,.42);
      c.rotate(b.angle*(b.element==="stoneveil" ? .72 : 1.55));
      atlasFrame(c,image,b.element==="stoneveil"?0:1,time*9+b.index,size,size,.5,.5,true,blend);
    } else if(b.tornado) {
      const size=b.r*3.4,phase=time*13+2+direction*.9;
      c.translate(0,-size*.18);
      c.rotate(.1*Math.sin(phase));
      atlasFrame(c,image,0,phase+2,size*.94,size*1.16,.5,.5,true,blend);
    } else {
      c.rotate(direction);
      const age=Math.max(0,b.maxLife-b.life);
      const phase=age*14;
      if(b.skillId==="tidecall_wave") {
        const size=b.r*2.35;
        atlasFrame(c,image,0,phase,size,size,.68,.5,true,blend);
      } else {
        const fire=b.element==="blaze";
        const length=fire?104:96;
        if(q>1)corona(c,0,0,b.r*2.5,def.color,.46);
        atlasFrame(c,image,fire?0:3,phase,length,length*.84,fire ? .75 : .72,.5,true,blend);
      }
    }
    c.restore();
  }

  function burst(g,c,fx,k,sheet) {
    const wind=fx.element==="windborne",earth=fx.element==="stoneveil";
    const scale=1-(1-k)**4;
    const size=(fx.endSize||100)*(.58+.48*scale);
    const phase=3*(1-(1-k)**1.35);
    const q=detail(g);
    c.save();c.translate(fx.x,fx.y);c.imageSmoothingEnabled=true;
    if(q>1)corona(c,0,0,size*.56,ELEMENTS[fx.element].color,.55*(1-k));
    if(wind)c.rotate(k*1.75);
    if(earth){
      c.globalAlpha=1-k*k;
      atlasFrame(c,sheet,3,phase,size*1.32,size,.5,.5,false,q>1);
    }
    c.globalAlpha=Math.min(1,(1-k)*3);
    atlasFrame(c,sheet,2,phase,size,size, .5, wind ? .5 : .66,false,q>1);
    c.restore();
  }

  function fallingStar(g,c,fx,k,sheet) {
    const q=detail(g),r=fx.radius;
    c.save();c.translate(fx.x,fx.y);
    // Landing telegraph stays on the damage radius. The rock accelerates into it.
    corona(c,0,0,r,"#ff4c11",.18+k*.36);
    c.lineWidth=1.5;c.strokeStyle="#ff8035";c.globalAlpha=.55+k*.4;
    c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    c.strokeStyle="#ffdf91";c.lineWidth=3;
    for(let i=0;i<3;i++){
      const a=i*tau/3+2*k;
      c.beginPath();c.arc(0,0,r*(1-k),a,a+1.6);c.stroke();
    }
    const altitude=260*(1-k*k);
    c.translate(altitude*.29,-altitude);c.rotate(.282);
    const size=120+44*k;
    c.globalAlpha=Math.min(1,k*6);
    if(q>1)corona(c,0,-12,size*.45,"#ff7014",.7);
    atlasFrame(c,sheet,3,k*8,size,size*1.22,.5,.72,true,q>1);
    c.restore();
  }

  function shock(g,c,fx,k) {
    const def=ELEMENTS[fx.element],size=(fx.endSize||100)*.5;
    const radius=fx.type==="elemental_cast"?(1-k)*32:size*(1-(1-k)**3);
    c.save();c.translate(fx.x,fx.y);
    c.globalAlpha=1-k;corona(c,0,0,size,def.color,.6);
    c.strokeStyle=def.glow;c.lineWidth=1+3*(1-k);
    const count=detail(g)+2;
    for(let i=0;i<count;i++){
      const a=i*tau/count+k*1.8;
      c.beginPath();
      if(fx.element==="stoneveil"){
        c.moveTo(0,0);c.lineTo(radius*.55,4);c.lineTo(radius*.62,-2);c.lineTo(radius,0);
      } else {
        c.arc(0,0,radius,a,a+tau/count*.83);
        if(fx.element==="celestial"){c.moveTo(0,-radius*1.25);c.lineTo(0,0);}
      }
      c.stroke();
      if(fx.element==="stoneveil"||fx.element==="celestial") c.rotate(tau/count);
    }
    c.restore();
  }

  function drawElementalBullet(game, context, bullet) {
    if(!inView(game,bullet.x,bullet.y,135))return;
    const sheet=game.assets.get(bullet.element+"Sheet");
    if(sheet) return animatedProjectile(game,context,bullet,sheet);
    context.save();
    context.fillStyle=ELEMENTS[bullet.element].color;
    context.beginPath();context.arc(bullet.x,bullet.y,bullet.r||bullet.size*.32,0,tau);context.fill();
    context.restore();
  }

  function drawElementalEffect(game, context, effect) {
    if(effect.type==="elemental_sparks")return sparks(game,context);
    if(!inView(game,effect.x,effect.y,300) && effect.type!=="elemental_travel_v095") return;
    const progress = clamp((effect.t||0)/Math.max(.001,effect.life||.4),0,1);
    const alpha = 1-progress;
    const definition = ELEMENTS[effect.element] || ELEMENTS.blaze;
    const sheet=game.assets.get(effect.element+"Sheet");
    if(effect.type==="elemental_cast") {
      if(!sheet)return shock(game,context,effect,progress);
      const size=64+32*progress;
      context.save();context.translate(effect.x,effect.y);
      context.rotate(progress*1.5);context.globalAlpha=alpha*.67;
      atlasFrame(context,sheet,1,progress*3,size,size,.5,.5,false,detail(game)>1);
      context.restore();return;
    }
    if (effect.type==="elemental_aura") {
      const a=game.player.affinityState, t=game.t, c=context;
      const charges=a.id==="windborne"?a.stacksWind:a.id==="celestial"?a.holy:0;
      const shield=a.id==="stoneveil" && game.player.soulShield>0;
      c.save();c.translate(effect.x,effect.y-23);
      c.strokeStyle=definition.glow;c.fillStyle=definition.glow;
      if(shield) {
        const ratio=game.player.soulShield/game.player.soulShieldMax;
        c.globalAlpha=.53+.42*ratio;
        if(sheet)atlasFrame(c,sheet,1,t*7,105,109,.5,.5,true,detail(game)>1);
      } else if(a.buff>0 || charges) {
        c.globalAlpha=a.buff>0?a.buff/5:.8;
        c.lineWidth=1.5;
        if(sheet && a.id==="windborne"){
          c.translate(0,17);
          atlasFrame(c,sheet,3,t*12,102,90,.5,.5,true,detail(game)>1);
          c.translate(0,-17);
        } else for(let i=0;i<3;i++){
          const angle=t*3+i*tau/3;
          c.beginPath();c.ellipse(0,20,34,11,0,angle,angle+1.35);c.stroke();
          corona(c,Math.cos(angle)*34,20+Math.sin(angle)*11,6,definition.color,.9);
        }
        if(charges) {
          c.textAlign="center";c.font="bold 13px system-ui";c.lineWidth=3;c.strokeStyle="#25162b";
          c.strokeText("×"+charges,0,-41);c.fillText("×"+charges,0,-41);
        }
      }
      c.restore();return;
    }
    if (effect.type === "elemental_range_v095") {
      const scale = .16 + progress*.84;
      const image = effect.assetKey ? game.assets.get(effect.assetKey) : null;
      context.save();context.globalAlpha=alpha*.62;context.translate(effect.x,effect.y);context.scale(scale,scale);context.shadowColor=definition.glow;context.shadowBlur=12;
      if (image) context.drawImage(image,-effect.radius,-effect.radius,effect.radius*2,effect.radius*2);
      else {context.strokeStyle=definition.color;context.lineWidth=4;context.beginPath();context.arc(0,0,effect.radius,0,Math.PI*2);context.stroke();}
      context.restore();return;
    }
    if (effect.type === "elemental_meteor_v095") {
      if(sheet)fallingStar(game,context,effect,progress,sheet);
      return;
    }
    if (effect.type === "elemental_travel_v095") {
      const eased = 1-Math.pow(1-progress,2);
      const x = effect.x+(effect.x2-effect.x)*eased;
      const y = effect.y+(effect.y2-effect.y)*eased;
      const image = game.assets.get(effect.assetKey);
      context.save();context.globalAlpha=alpha;context.strokeStyle=definition.color;context.lineWidth=3;context.beginPath();context.moveTo(effect.x,effect.y);context.lineTo(x,y);context.stroke();context.translate(x,y);context.rotate(Math.atan2(effect.y2-effect.y,effect.x2-effect.x));context.shadowColor=definition.glow;context.shadowBlur=12;if(image)context.drawImage(image,-28,-28,56,56);context.restore();
      if (progress>.76 && effect.impactKey) {const impact=game.assets.get(effect.impactKey);if(impact){context.save();context.globalAlpha=(progress-.76)/.24*alpha*2;context.drawImage(impact,effect.x2-38,effect.y2-38,76,76);context.restore();}}return;
    }
    if (effect.type === "elemental_sprite_v095") {
      if(sheet)return burst(game,context,effect,progress,sheet);
      shock(game,context,effect,progress);
    }
  }

  function patchGame() {
    const prototype = window.CherriftGame.prototype;
    if (prototype.__elementalResonanceV095) return;
    prototype.__elementalResonanceV095 = true;

    const previousStart = prototype.start;
    prototype.start = async function startElemental(...args) {
      await loadElementalAssets(this);
      const result = await previousStart.apply(this,args);
      if (result!==false && this.player) initializeRun(this);
      return result;
    };

    const previousUpdate = prototype.update;
    prototype.update = function updateElementalRuntime(dt) {
      return simulate(this,Math.max(0,Number(dt)||0),previousUpdate);
    };

    const previousUpdateBullets = prototype.updateBullets;
    prototype.updateBullets = function updateElementalBasicHits(dt) {
      this.__elementalBasicHitWindow = true;
      try { return previousUpdateBullets.call(this,dt); }
      finally { this.__elementalBasicHitWindow = false; }
    };

    const previousDamageEnemy = prototype.damageEnemy;
    prototype.basicMeleeHit=function(enemy,damage,swing) {
      this.__meleeHit=swing||true;
      try {return this.damageEnemy(enemy,damage);}
      finally {this.__meleeHit=null;}
    };
    prototype.damageEnemy = function damageEnemyElemental(enemy,damage) {
      const st=enemy?.__elementalStatusV095;
      if (st?.tidalCap && st.soaked) damage*=st.soaked===4?1.10:1.04;
      const basic=(this.__elementalBasicHitWindow || this.__meleeHit) && !this.__elementalProcDepth && enemy && !enemy.dead && !enemy.__poisonTick && damage>0;
      const element=basic && SKIN_ELEMENTS[this.player?.skin];
      if (!element || element==="cute" || !isUnlocked(this.save)) return previousDamageEnemy.call(this,enemy,damage);
      // One damage event prevents a second roll for crit, execute, drain and death.
      const extra=damage*affinityPercent(effectiveRank(this.save,element,"power"))/100;
      const before=this.effects?.length||0;
      const result=previousDamageEnemy.call(this,enemy,damage+extra);
      const label=this.effects?.findLast?.((e,i)=>i>=before && e.type==="damageText");
      if (label) {
        label.value=Math.ceil(damage);
        label.affinityExtra=extra;
        label.affinityTint=ELEMENTS[element].color;
      }
      triggerPassive(this,enemy,this.__meleeHit===true?null:this.__meleeHit);
      return result;
    };

    const previousUpdateEnemies = prototype.updateEnemies;
    prototype.updateEnemies = function updateElementalSlows(dt) {
      const slowed = [];
      for (const enemy of this.enemies || []) {
        const state = enemy?.__elementalStatusV095;
        if (!state) continue;
        const rate=(state.soaked||0)*(state.tidalCap ? .02 : .015)+(state.wave>0 ? .02 : 0)+(state.gust>0 ? .03 : 0);
        if (!rate) continue;
        slowed.push({enemy,speed:enemy.speed});
        enemy.speed*=1-rate;
      }
      try { return previousUpdateEnemies.call(this,dt); }
      finally { for (const {enemy,speed} of slowed) enemy.speed=speed; }
    };

    const previousSkill = prototype.skill;
    prototype.skill = function skillElementalRange(...args) {
      const player = this.player;
      const before = Number(player?.skillTimer)||0;
      const result = previousSkill.apply(this,args);
      const cast = player && before<=0 && Number(player.skillTimer)>0;
      if (cast && ["fairy_cherry","cake_deliver_cherry"].includes(player.skin)) {
        const element = SKIN_ELEMENTS[player.skin];
        addEffect(this,"elemental_range_v095",{element,assetKey:element==="blaze"?"blazeRange":null,x:player.x,y:player.y,radius:this.activeSkinConfig()?.burstRadius||185,life:.55});
      }
      return result;
    };

    const previousDrawBullet = prototype.drawBullet;
    prototype.drawBullet = function drawElementalProjectile(context,bullet) {
      if (bullet?.__elementalProjectileV095) return drawElementalBullet(this,context,bullet);
      return previousDrawBullet.call(this,context,bullet);
    };

    const previousDrawEffect = prototype.drawEffect;
    prototype.drawEffect = function drawElementalFx(context,effect) {
      if (effect?.affinityTint) {
        const result=effect.affinityExtra?previousDrawEffect.call(this,context,effect):undefined;
        const k=effect.t/effect.life;
        context.save();
        context.globalAlpha=Math.min(1,3*(1-k));
        context.textAlign="center";
        context.font="bold 16px system-ui";
        context.lineWidth=3;
        context.strokeStyle="#170e24";
        context.fillStyle=effect.affinityTint;
        const value=effect.affinityExtra?"+"+Number(effect.affinityExtra.toFixed(2)):effect.value;
        const x=effect.x+(effect.affinityExtra?32:0),y=effect.y-28*k-(effect.affinityExtra?23:0);
        context.strokeText(value,x,y);
        context.fillText(value,x,y);
        context.restore();
        return result;
      }
      if (String(effect?.type||"").startsWith("elemental_")) return drawElementalEffect(this,context,effect);
      return previousDrawEffect.call(this,context,effect);
    };

    const previousDrawEnemy = prototype.drawEnemy;
    prototype.drawEnemy = function drawElementalStatus(context,enemy) {
      const result = previousDrawEnemy.call(this,context,enemy);
      const state = enemy?.__elementalStatusV095;
      if (!state) return result;
      let assetKey = null;
      let element = null;
      if (state.holyMarkTimer>0) {assetKey="celestialMark";element="celestial";}
      else if (state.abyssalTimer>0) {assetKey="abyssalStatus";element="abyssal";}
      else if ((state.soaked||0)>0) {
        const water=this.assets.get("tidecallSheet"),size=19+state.soaked*3;
        if(water){
          context.save();context.translate(enemy.x,enemy.y-(enemy.r||20)-16);
          atlasFrame(context,water,1,this.t*7,size,size,.5,.5,true,detail(this)>1);
          context.restore();
        }
      }
      if (assetKey) {
        const image=this.assets.get(assetKey);const size=26+(state.soaked||0)*4;
        if(image){context.save();context.globalAlpha=.72;context.shadowColor=ELEMENTS[element].glow;context.shadowBlur=7;context.drawImage(image,enemy.x-size/2,enemy.y-(enemy.r||20)-size-5,size,size);context.restore();}
      }
      if (state.burn?.remaining>0) {
        const fire=this.assets.get("blazeSheet");
        if(fire){
          context.save();context.translate(enemy.x,enemy.y+4);
          context.globalAlpha=.74*Math.min(1,state.burn.remaining*4);
          atlasFrame(context,fire,2,1.15+.75*Math.sin(this.t*12),54,61,.5,.68,false,detail(this)>1);
          context.restore();
        }
      }
      return result;
    };
  }

  function start() {
    normalizeSave(window.UI?.save || {});
    decorateSkins();
    ensureUi();
    bindUi();
    updateUpgradeMode();
  }

  patchStorage();
  patchUi();
  patchLevelUpChoices();
  patchGame();
  decorateSkins();
  bindUi();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();

  window.CHERRIFT_ELEMENTAL = Object.freeze({
    version:VERSION,
    elements:ELEMENTS,
    skinElements:SKIN_ELEMENTS,
    skills:SKILLS,
    nodeOrder:NODE_ORDER,
    nodeMax:NODE_MAX, limit, pathFor, capacity,
    normalizeSave,
    incomingHit,
    gatherVisuals(g,gather) {
      for(const list of [g.__elementalProjectiles,g.__elementalRingVisuals])
        for(const visual of list||[]) gather(visual);
      const p=g.player,a=p?.affinityState;
      if(a && (a.holy || a.stacksWind || a.buff || (a.id==="stoneveil" && p.soulShield)))
        gather({type:"elemental_aura",x:p.x,y:p.y+.5,element:a.id});
      if(g.__embers?.length && g.player) gather({type:"elemental_sparks",x:g.camera?.x??g.player.x,y:g.camera?.y??g.player.y});
    },
    isUnlocked,
    unlockLevel,
    effectiveRank,
    availablePoints,
    canSpend,
    branchSpent,
    spendPoint,
    resetCost,
    getRunSkillLevel:skillLevel,
    setRunSkillLevel,
    resetRunSkills,
    skillCopy,
    render:renderResonance,
    runtime
  });
  console.info("[CHERRIFT] Elemental Resonance, affinities and in-run elemental skills loaded.");
})();
