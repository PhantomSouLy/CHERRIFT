/* Persistent gameplay is online-only. Legacy combat runs locally for rendering;
   all progression is committed by named, server-validated operations. */
(() => {
  "use strict";
  const state = {
    busy: false,
    runId: "",
    lastStar: 0,
    ending: false,
    installed: false,
    context: null,
    readiness: null,
    focusRefresh:null,
    runRewards:[],
    rewardContext:null,
    serverRunEnded:false,
    runRewardSnapshot:null,
    battleReceipt:null,
  };
  const copy = (hu, en) =>
    window.UI?.save?.settings?.language === "en" ? en : hu;
  const toast = (message) => window.UI?.toast?.(message);
  const auth = () => window.CHERRIFT_AUTH?.getState?.() || {};
  const online = () =>
    auth().mode === "discord" && auth().cloudReady && auth().onlinePolicy;
  function unavailable() {
    const current = auth();
    if (current.mode === "discord") {
      toast(current.cloudReady && !current.onlinePolicy
        ? copy("Discorddal be vagy jelentkezve, de a játékszerver frissítése szükséges.", "You are signed in with Discord, but the game server needs an update.")
        : copy("Discorddal be vagy jelentkezve, de a felhőmentés kapcsolata nem elérhető. Próbáld újra.", "You are signed in with Discord, but cloud save is unavailable. Please retry."));
      return;
    }
    toast(
      copy(
        "A fejlődéshez online Discord-fiók kell. Lépj be, vagy állítsd helyre a kapcsolatot.",
        "Progression requires an online Discord account. Sign in or reconnect.",
      ),
    );
  }
  async function ensureOnline() {
    if (online()) return true;
    if (auth().mode === "discord") {
      if (!state.readiness) {
        state.readiness = Promise.resolve().then(() => window.CHERRIFT_AUTH.reconnectCloud?.())
          .catch(() => false).finally(() => { state.readiness = null; });
      }
      await state.readiness;
      if (online()) return true;
    }
    unavailable();
    return false;
  }
  function refresh() {
    window.UI?.refreshMenu?.();
    window.UI?.renderGear?.();
    window.CHERRIFT_V070?.render?.();
    window.CHERRIFT_V080?.render?.();
    window.CHERRIFT_V082?.refresh?.();
    window.CHERRIFT_ELEMENTAL?.render?.();
    window.CHERRIFT_PREBETA_EVENT?.render?.();
    for (const route of ["dailyQuests", "loginRewards", "weeklyV082"]) {
      const panel = document.getElementById(route);
      if (panel && !panel.classList.contains("hidden"))
        window.UI?.open?.(route);
    }
    window.dispatchEvent(new CustomEvent("cherrift:eventchange"));
  }
  function acquisitionOperation(operation){
    return /^(?:buy_chest|buy_skin|buy_food|shop_free|sell|dismantle|salvage_gear|merge_gear|evolve_legendary|refill_energy|drink_energy|claim_login|claim_daily|claim_daily_all|claim_daily_bonus|claim_weekly|claim_achievement|event_login|event_daily|event_shop|welcome_reward|checkpoint_run|end_run)$/.test(operation);
  }
  function flushRunRewards(){
    if(state.runId || state.ending || !state.runRewards.length)return false;
    if(!state.rewardContext || !window.CHERRIFT_AUTH?.isCurrentAccount?.(state.rewardContext)){
      state.runRewards=[];state.rewardContext=null;return false;
    }
    try{
      if(window.CHERRIFT_OBTAINED?.show?.(state.runRewards,{source:"acquisition"})){
        state.runRewards=[];state.rewardContext=null;return true;
      }
    }catch(error){console.warn("[CHERRIFT Obtained] presentation failed",error)}
    return false;
  }
  function presentActionRewards(operation,result,context,before){
    const api=window.CHERRIFT_OBTAINED;
    const save=result.save_data;
    const serverRun=save?.security?.online?.run;
    if(operation==="start_run"){
      const snapshot=api?.snapshot?.(save);
      state.runRewardSnapshot=snapshot;
      state.serverRunEnded=false;
      state.battleReceipt={
        before:snapshot,
        after:snapshot,
        xpBefore:Number(save?.account?.totalXp)||0,
        xpAfter:Number(save?.account?.totalXp)||0,
        firstBefore:!!save?.firstClearClaimed?.[serverRun?.stageId],
        firstAfter:false,
        stars:0
      };
      return;
    }
    const run=operation==="checkpoint_run" || operation==="end_run";
    if(!acquisitionOperation(operation) || !api || (result.replayed && !run))return;
    let items=Array.isArray(result.obtainedItems)?result.obtainedItems:null;
    const after=api.snapshot?.(save);
    // The local preview lacks auth bridge receipts. Its simulator still
    // returns authoritative saves, so diff those instead of combat's stash.
    if(!items && !result.replayed && after){
      items=api.collect(run?state.runRewardSnapshot:before,after);
    }
    if(run){
      state.runRewardSnapshot=after;
      state.serverRunEnded=serverRun?.ended===true;
      const receipt=state.battleReceipt;
      if(receipt && serverRun?.id===state.runId){
        receipt.after=after;
        receipt.xpAfter=Number(save.account?.totalXp)||0;
        receipt.firstAfter=!!save.firstClearClaimed?.[serverRun.stageId];
        receipt.stars=Number(serverRun.star)||0;
      }
      if(items?.length){state.runRewards.push(...items);state.rewardContext=context}
    }else if(items?.length)api.show(items,{source:"acquisition"});
  }

  function buildBattleReceipt(receipt, confirmed){
    if(!receipt)return {items:[],xp:0,stars:0,confirmed:false};
    return {
      items:window.CHERRIFT_OBTAINED?.collect?.(receipt.before,receipt.after)||[],
      xp:Math.max(0,receipt.xpAfter-receipt.xpBefore),
      firstClear:!receipt.firstBefore && receipt.firstAfter,
      stars:receipt.stars,
      confirmed
    };
  }
  // Keep the exact inventory snapshot shown to the player until approval.
  const reviewed = new Set(["sell","dismantle","merge_gear","salvage_gear","buy_chest","buy_food","buy_skin","reset_skills","refill_energy"]);
  let reviewing = false;
  function reviewDetails(op, p) {
    const save = window.UI.save, balance = window.CHERRIFT_BALANCE;
    const purchase = copy("Vásárlás", "Purchase");
    const price = (name, key, amount, title=purchase) => {
      if (!Number.isFinite(amount)) return null;
      const unit = {coins:"Coin",bloomGems:"Bloom Gem",sakuraEssence:"Sakura Essence"}[key];
      const wallet = Number(save[key] || 0);
      return {title, rows:[name], summary:amount
        ? `−${amount} ${unit} · ${wallet} → ${wallet-amount}`
        : copy("Ingyenes","Free"), blocked:wallet<amount};
    };
    if(op==="buy_chest"){
      const count=p.count||1;
      const chest=window.CHERRIFT_V080?.chestDefs?.[p.tier];
      const amount=p.tier==="common"?450*count:balance.gacha.prices[p.tier]?.[count===10?"ten":"one"];
      return price(`${chest?.name||p.tier} × ${count}`,p.tier==="common"?"coins":"bloomGems",amount);
    }
    if(op==="buy_skin"){
      const skin=window.CHERRIFT_DATA.skins.find(item=>item.id===p.skin_id);
      if(!skin||save.unlockedSkins.includes(p.skin_id))return null;
      return price(skin.name,"sakuraEssence",balance.gacha.essenceShop[skin.rarity]||300);
    }
    if(op==="buy_food"){
      const food=window.CHERRIFT_V080.foodCatalog[p.food_id];
      if(!food)return null;
      if(save.bag?.items?.[p.food_id]>=99)return {title:purchase,rows:[food.name],summary:copy("Már 99 darab van a táskában.","You already have 99."),blocked:true};
      return price(food.name,food.price.gems?"bloomGems":"coins",food.price.gems||food.price.coins);
    }
    if(op==="refill_energy"){
      const rule=balance.energy.refills[p.kind];
      return rule && price(`+${rule.amount} Energy`,p.kind,rule.cost);
    }
    if(op==="reset_skills"){
      const tree=save.account?.skillTreeV082,used=Number(tree?.resetCount||0);
      const points=Object.values(tree?.ranks||{}).reduce((sum,n)=>sum+Number(n),0);
      return price(copy(`${points} pont visszaosztása`,`Refund ${points} points`),"coins",used<2?0:Math.min(1500,500+(used-2)*250),copy("Képességek visszaállítása","Reset skills"));
    }
    const gear=window.CHERRIFT_V050, merge=op==="merge_gear", bySlot=merge||op==="salvage_gear";
    const ids=p.item_ids||[p.item_id];
    if(!Array.isArray(save.inventory))return null;
    const items=bySlot ? save.inventory.filter(i=>i.slot===p.slot&&!i.locked)
      .sort((a,b)=>gear.itemPower(a)-gear.itemPower(b)).slice(0,merge?3:1)
      : ids.map(id=>save.inventory.find(item=>item.id===id));
    if(!items.length||items.some(item=>!item||item.locked)||(merge&&items.length<3)||new Set(items).size!==items.length)return null;
    const rows=items.map(i=>`${i.name||i.slot} · ${i.rarity} · Lv. ${i.itemLevel||1} · ${gear.itemPower(i)} BP`);
    const title=op==="sell"?copy("Eladás","Sell"):merge?copy("Egyesítés","Merge"):copy("Betörés","Dismantle");
    let summary;
    if(op==="sell"){
      const gain=items.reduce((sum,i)=>sum+gear.sellValue(i),0);
      summary=`+${gain} Coin · ${save.coins} → ${save.coins+gain}`;
    }else{
      let scrap=0,copper=0,silver=0,chance=false;
      for(const i of items){
        const rule=balance.gear.dismantle[i.rarity]||balance.gear.dismantle.Common;
        scrap+=Math.max(1,Math.floor(rule.scrap*(balance.gear.scrapTierMultiplier[i.gearTier]||1)));
        if(!bySlot){copper+=rule.copper||0;silver+=rule.silver||0;chance||=!!rule.silverChance;}
      }
      summary=[`+${scrap} Gear Scrap`,bySlot&&`+1 ${p.slot} Core`,op==="salvage_gear"&&"+1 Copper",
        copper&&`+${copper} Copper`,silver&&`+${silver} Silver`,chance&&copy("Ezüst is eshet","Chance of Silver")].filter(Boolean).join(" · ");
    }
    return {title,rows,summary,ids:items.map(i=>i.id),danger:true};
  }
  async function askReview(details){
    reviewing=true;
    try {
      return await window.CHERRIFT_UI.popup({
        id:"actionReview", kind:details.danger?"danger":"confirm",
        title:details.title+(details.danger?" × "+details.rows.length:""),
        rows:details.rows, message:details.summary, blocked:details.blocked,
        warning:details.danger?copy("A felsorolt tárgyak végleg eltűnnek.","The listed items will be permanently removed."):
          details.blocked&&details.summary.includes("→")?copy("Nincs elég fedezet.","Insufficient balance."):"",
        cancel:copy("Mégse","Cancel"), accept:copy("Megerősítés","Confirm")
      });
    } catch {
      toast(copy("Az ablak nem nyitható meg.","Cannot open confirmation."));
      return false;
    } finally { reviewing=false; }
  }
  async function perform(operation, params = {}) {
    const requestedBy = window.CHERRIFT_AUTH.captureAccount();
    const needsReview=reviewed.has(operation);
    const retryMessage=copy("Egy művelet még folyamatban van. Próbáld újra.","An action is saving. Please retry.");
    if(needsReview&&(reviewing||state.busy)){toast(retryMessage);return null;}
    let details;
    if(needsReview){
      details=reviewDetails(operation,params);
      if(!details){toast(copy("Nincs megfelelő tárgy. Ellenőrizd a kijelölést.","No eligible items. Check your selection."));return null;}
      if(!await askReview(details)||!window.CHERRIFT_AUTH.isCurrentAccount(requestedBy))return null;
    }
    if (!await ensureOnline()) return null;
    if (!window.CHERRIFT_AUTH.isCurrentAccount(requestedBy)) return null;
    if(needsReview&&JSON.stringify(reviewDetails(operation,params))!==JSON.stringify(details)){
      toast(copy("Az adatok megváltoztak. Ellenőrizd újra.","Details changed. Please review again."));return null;
    }
    const gearChange = operation === "equip" || operation === "unequip";
    if (state.busy) {
      if (gearChange || needsReview || operation==="lock") toast(retryMessage);
      return null;
    }
    state.busy = true;
    const context = window.CHERRIFT_AUTH.captureAccount();
    state.actionContext=context;
    const showProgress=needsReview||gearChange||operation==="lock";
    let progress;
    const delay=showProgress?setTimeout(()=>{
      if(state.actionContext!==context||!document.body)return;
      progress=window.CHERRIFT_UI?.panel("notice") || document.createElement("div");progress.id="actionProgress";
      progress.dataset.cuState="loading";
      progress.setAttribute("role","status");progress.textContent=copy("Mentés folyamatban…","Saving…");
      document.body.append(progress);
    },180):null;
    const gear = (gearChange || details?.danger || operation==="lock") ? document.getElementById("gear") : null;
    if (gear) { gear.setAttribute("data-gear-pending", operation); gear.setAttribute("aria-busy", "true"); }
    try {
      const previousBP=window.CHERRIFT_PREBETA?.calculatePower?.(window.UI?.save);
      const before=acquisitionOperation(operation) && operation!=="checkpoint_run" && operation!=="end_run" ? window.CHERRIFT_OBTAINED?.snapshot?.(window.UI?.save) : null;
      const result = await window.CHERRIFT_AUTH.gameAction(operation, params);
      if (!window.CHERRIFT_AUTH.isCurrentAccount(context)) return null;
      if(result&&params.item_ids)window.CHERRIFT_V082?.clearGearSelection?.();
      if(result&&operation.startsWith("buy_"))document.getElementById("shopInfoModalV098")?.classList.add("hidden");
      // gameAction already hydrates the authoritative save, refreshes the menu
      // and emits savechange. Gear's lifecycle schedules its own render.
      // Avoid repainting unrelated Arsenal/shop/event/mission screens a second time.
      if (!(gearChange && result && gear && !gear.hidden && !gear.classList.contains("hidden"))) refresh();
      if (result) {
        const nextBP=window.CHERRIFT_PREBETA?.calculatePower?.(window.UI?.save),delta=nextBP-previousBP;
        if(!result.replayed&&Number.isFinite(delta)&&delta!==0)toast(`${Math.round(nextBP)} BP · ${delta>0?"+":""}${Math.round(delta)}`);
        // Reward UI must not alter the success or failure of a server action.
        try{presentActionRewards(operation,result,context,before)}
        catch(error){console.warn("[CHERRIFT Obtained] presentation failed",error)}
        // Menu audio belongs to the original button click, not the later server response.
      }
      return result;
    } catch (error) {
      if (window.CHERRIFT_AUTH.isCurrentAccount(context)) {
        const messages = {
          item_locked:["Zárolt felszerelés.","Equipment is locked."],
          inventory_full:["A táska megtelt. Előbb szabadíts fel egy helyet.","Inventory full. Free up a slot first."],
          item_not_found:["A tárgy már nincs a táskában.","Item no longer in inventory."],
          invalid_items:["Ellenőrizd a kijelölt tárgyakat.","Check your item selection."],
          nothing_to_reset:["Nincs visszaosztható pont.","No points to refund."],
          not_enough_coins: ["Nincs elég Coin.", "Not enough Coins."],
          not_enough_bloomGems: [
            "Nincs elég Bloom Gem.",
            "Not enough Bloom Gems.",
          ],
          not_enough_sakuraEssence: [
            "Nincs elég Sakura Essence.",
            "Not enough Sakura Essence.",
          ],
          not_enough_materials: [
            "Nincs elég alapanyag.",
            "Not enough materials.",
          ],
          not_enough_chests: ["Nincs elég ládád.", "Not enough chests."],
          already_claimed: [
            "Ezt a jutalmat már átvetted.",
            "This reward was already claimed.",
          ],
          gacha_level_locked: ["A Gacha szintlépés feltételei hiányoznak.","Gacha upgrade requirements are not met."],
          arsenal_level_locked: ["Az Arsenal következő kapuja vagy játékosszintje nincs meg.","Arsenal milestone or player level requirement is not met."],
          stage_locked: [
            "Ez a pálya még nincs feloldva.",
            "This stage is still locked.",
          ],
          skill_locked: [
            "A fejlesztés feltételei még nem teljesültek.",
            "Upgrade requirements are not met.",
          ],
          nothing_to_reset: [
            "Nincs visszaállítható fejlesztés.",
            "There are no upgrades to reset.",
          ],
          online_account_required: [
            "A folytatáshoz online belépés szükséges.",
            "Sign in online to continue.",
          ],
          server_update_required: [
            "A játékfrissítés még nem érhető el. Próbáld később.",
            "The game update is not available yet. Try again later.",
          ],
          game_action_rejected: [
            "A mentés közben megváltozott. Próbáld újra.",
            "The save changed. Please try again.",
          ],
        };
        toast(
          copy(
            ...(messages[error.message] || [
              "A művelet nem sikerült. Próbáld újra a kapcsolat helyreállítása után.",
              "The action failed. Reconnect and try again.",
            ]),
          ),
        );
      }
      return null;
    } finally {
      if(delay!==null)clearTimeout(delay);
      progress?.remove();
      if (state.actionContext===context && gear && gear.getAttribute("data-gear-pending") === operation) {
        gear.removeAttribute("data-gear-pending"); gear.removeAttribute("aria-busy");
      }
      if (state.actionContext===context){state.busy=false;state.actionContext=null;}
    }
  }
  // Install before the legacy bundle registers capture handlers. This is the
  // sole owner of persistent action buttons; navigation remains with its router.
  window.addEventListener(
    "click",
    (event) => {
      const target = event.target?.closest?.("button");
      if (!target || target.disabled) return;
      let op = "",
        params = {};
      const d = target.dataset;
      const mappings = [
        ["v080BuyChest", "buy_chest", "tier"],
        ["v080BuySkin", "buy_skin", "skin_id"],
        ["v080BuyFood", "buy_food", "food_id"],
        ["v080UseFood", "use_food", "food_id"],
        ["v084BagUse", "use_food", "food_id"],
        ["v0932BagUse", "use_food", "food_id"],
        ["v082Skill", "upgrade_skill", "node_id"],
        ["v070Level", "upgrade_arsenal", "slot"],
        ["v070Star", "upgrade_arsenal", "slot"],
        ["prebetaRefill", "refill_energy", "kind"],
        ["prebetaDrink", "drink_energy", "kind"],
        ["dailyClaim", "claim_daily", "quest_id"],
        ["eventLoginClaim", "event_login", "day"],
        ["eventDailyClaim", "event_daily", "task_id"],
        ["eventBuy", "event_shop", "item_id"],
        ["crAchClaim", "claim_achievement", "achievement_id"],
      ];
      for (const [key, operation, param] of mappings)
        if (d[key] !== undefined) {
          op = operation;
          params = { [param]: d[key] };
          break;
        }
      if (d.loginDay !== undefined) op = "claim_login";
      if (d.v082ResetTree !== undefined) op = "reset_skills";
      if (d.v082ClaimWeekly !== undefined) op = "claim_weekly";
      if (d.v093EventClaim !== undefined) op = "welcome_reward";
      if (d.v082BulkSell !== undefined || d.v082BulkDismantle !== undefined) {
        op = d.v082BulkSell !== undefined ? "sell" : "dismantle";
        params = { item_ids: window.CHERRIFT_V082?.selectedGearIds?.() || [] };
      }
      if (d.v070Salvage !== undefined || d.v070Merge !== undefined) {
        op = d.v070Merge !== undefined ? "merge_gear" : "salvage_gear";
        params = { slot: d.v070Merge || d.v070Salvage };
      }
      if (
        d.elementalNode !== undefined &&
        !window.CHERRIFT_ELEMENTAL?.runtime?.gmActive
      ) {
        op = "upgrade_elemental";
        params = {
          node: d.elementalNode,
          element: window.CHERRIFT_ELEMENTAL?.runtime?.selectedElement,
        };
      }
      if (
        d.elementalResetConfirm !== undefined &&
        !window.CHERRIFT_ELEMENTAL?.runtime?.gmActive
      )
        op = "reset_elemental";
      const ids = {
        dailyBonusClaimV055: "claim_daily_bonus",
        dailyClaimAllV055: "claim_daily_all",
        dailyRerollV055: "reroll_daily",
      };
      if (ids[target.id]) op = ids[target.id];
      if (d.shop !== undefined) {
        const mapping = {
          commonChest: "common",
          rareChest: "rare",
          epicChest: "epic",
        };
        if (mapping[d.shop]) {
          op = "buy_chest";
          params = { tier: mapping[d.shop] };
        } else {
          op = "shop_free";
          params = { kind: d.shop };
        }
      }
      if (!op) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const usingFood=op==="use_food";
      if(usingFood)window.CHERRIFT_UI?.busy?.(target,true);
      perform(op, params).then((result) => {
        if(!result)return;
        if(usingFood){
          const left=Number(window.UI?.save?.bag?.items?.[params.food_id])||0;
          const modal=document.getElementById("bagPopoverV0932");
          if(modal?.dataset.bagItemId==="buff:"+params.food_id)modal.querySelector("[data-v0932-bag-close]")?.click();
          toast(copy("Felhasználva · Maradt ","Used · Remaining ")+left);
        }else toast(copy("Szerver által mentve.", "Saved by the server."));
      }).finally(()=>{if(usingFood)window.CHERRIFT_UI?.busy?.(target,false);});
    },
    true,
  );

  function install() {
    if (
      state.installed ||
      !window.UI ||
      !window.CherriftGame ||
      !window.CherriftStorage
    )
      return;
    state.installed = true;
    window.__CHERRIFT_ONLINE_INSTALLED__ = true;
    const storage = window.CherriftStorage,
      save = storage.save.bind(storage);
    storage.save = (value) => {
      if (state.runId) return true; // Combat's speculative loot never becomes a save upload.
      if (auth().mode === "discord" && !online()) {
        // Menu autosaves must not repeat a sign-in toast on every refresh.
        // Explicit purchases and run starts report the current connection state.
        return false;
      }
      return save(value);
    };
    for (const [method, op, param] of [
      ["equipGear", "equip", "item_id"],
      ["unequipGear", "unequip", "slot"],
      ["sellGear", "sell", "item_id"],
      ["toggleGearLockV050", "lock", "item_id"],
    ]) {
      if (typeof UI[method] === "function")
        UI[method] = (value) => perform(op, { [param]: value });
    }
    const proto = window.CherriftGame.prototype,
      start = proto.start;
    proto.start = async function (...args) {
      const requestedBy = window.CHERRIFT_AUTH.captureAccount();
      // Recovery and abandoning an old run hydrate server state. Preserve the
      // chapter chosen for this gesture before either can restore an older one.
      const requestedStageId = (
        this.getSelectedStage?.() ||
        window.CHERRIFT_V040?.stages?.find(s => s.id === UI.save.selectedStageId)
      )?.id;
      if (!await ensureOnline()) return false;
      if (!window.CHERRIFT_AUTH.isCurrentAccount(requestedBy)) return false;
      // Confirmed pause retry has already rolled back unsecured items. Close
      // the old ticket behind any checkpoint before requesting the new one.
      if (state.runId && this.mode==="paused" && this.__runEscrowV0931?.rolledBack) {
        const previous=this.stageState;
        const receipt=await finish(this,undefined,true);
        if (!receipt?.confirmed || this.mode!=="paused" || this.stageState!==previous ||
            !window.CHERRIFT_AUTH.isCurrentAccount(requestedBy)) return false;
      }
      if (state.runId || state.busy) return false;
      const activeRun = UI.save.security?.online?.run;
      if (activeRun && !activeRun.ended) {
        const abandoned = await perform("abandon_run", {
          run_id: activeRun.id,
        });
        if (!abandoned) return false;
      }
      const result = await perform("start_run", { stage_id: requestedStageId, balance_version:window.CHERRIFT_BALANCE?.gearRoll?.version });
      if (!result) return false;
      state.runId = result.save_data.security.online.run.id;
      state.lastStar = 0;
      state.ending = false;
      state.context = window.CHERRIFT_AUTH.captureAccount();
      try {
        return await start.apply(this, args);
      } catch (error) {
        await finish(this);
        throw error;
      }
    };
    const update = proto.update;
    proto.update = function (...args) {
      const result = update.apply(this, args);
      if (
        state.runId &&
        !state.ending &&
        window.CHERRIFT_AUTH.isCurrentAccount(state.context)
      ) {
        const star = this.__runEscrowV0931?.currentStar || 0;
        if (star > state.lastStar && !state.busy) {
          state.lastStar = star;
          perform("checkpoint_run", {
            run_id: state.runId,
            star,
            kills: Math.min(this.kills || 0, this.stage?.goalKills || 0),
          }).then((response) => {
            if (!response) state.lastStar = Math.max(0, star - 1);
          });
        }
      }
      return result;
    };
    const clear = proto.stageClear;
    proto.stageClear = function (...args) {
      const result = clear.apply(this, args);
      if (this.mode === "stageclear") finishBattle(this, 3);
      return result;
    };
    const over = proto.gameOver;
    proto.gameOver = function (...args) {
      const result = over.apply(this, args);
      if (this.mode === "gameover") finishBattle(this);
      return result;
    };
    window.CHERRIFT_UI_LIFECYCLE?.after?.(UI,"open","obtained-run-rewards",()=>flushRunRewards());
    const quit = UI.quit.bind(UI);
    UI.quit = function (...args) {
      finish(this.game);
      const result=quit(...args);
      flushRunRewards();
      return result;
    };
  }
  function finishBattle(game, star) {
    if(!state.runId || state.ending)return;
    const ownsRewards=!!window.CHERRIFT_BATTLE_OVERLAY;
    const promise=finish(game,star,ownsRewards);
    if(ownsRewards)game.__cherriftBattleReceipt={stageState:game.stageState,promise};
  }

  async function finish(game, star = game?.__runEscrowV0931?.currentStar || 0, ownsRewards = false, simulate = false) {
    if (!state.runId || state.ending) return;
    state.ending = true;
    const runId = state.runId,
      context = state.context,
      receipt = state.battleReceipt;
    let confirmed=false;
    try {
      // Serialize closing the run behind its last checkpoint.
      while (state.busy && state.runId === runId) await new Promise(resolve => setTimeout(resolve,30));
      if(state.runId!==runId || !window.CHERRIFT_AUTH.isCurrentAccount(context))return;
      if (!state.serverRunEnded) {
        const result = simulate ? await perform("abandon_run", {run_id:runId}) : await perform("end_run", {
          run_id: runId,
          star: game?.stage?.training ? 0 : star,
          kills: game?.stage?.training ? 0 : Math.min(game?.kills || 0, game?.stage?.goalKills || 0),
        });
        confirmed=!!result?.save_data?.security?.online?.run?.ended;
      } else confirmed=true;
      if(ownsRewards && window.CHERRIFT_AUTH.isCurrentAccount(context))return buildBattleReceipt(receipt,confirmed);
    } finally {
      if (state.runId === runId && state.context === context) {
        state.runId = "";
        state.ending = false;
        state.runRewardSnapshot=null;
        state.battleReceipt=null;
        state.serverRunEnded=false;
        if(ownsRewards){
          state.runRewards=[];
          state.rewardContext=null;
        }else flushRunRewards();
      }
    }
  }
  window.addEventListener("cherrift:runtime-clean-ready", install);
  window.addEventListener("focus", () => {
    if(document.hidden||window.navigator?.onLine===false||!online()||state.runId||state.busy)return;
    const context=window.CHERRIFT_AUTH.captureAccount(),previous=state.focusRefresh;
    // Repeated tab focus should not send several state-refresh mutations.
    // Scope the cooldown to the actual account generation and successful call.
    if(previous&&previous.context.userId===context.userId&&previous.context.generation===context.generation&&Date.now()-previous.at<10000)return;
    const flight={context,at:Date.now()};
    state.focusRefresh=flight;
    perform("refresh_state").then(result=>{if(!result&&state.focusRefresh===flight)state.focusRefresh=null;});
  });
  window.addEventListener("cherrift:savechange", () => {
    if (
      state.context &&
      !window.CHERRIFT_AUTH?.isCurrentAccount?.(state.context)
    ) {
      state.runId = "";
      state.ending = false;
      state.busy = false;
      state.context = null;
      state.runRewards=[];
      state.rewardContext=null;
      state.runRewardSnapshot=null;
      state.battleReceipt=null;
      state.serverRunEnded=false;
      if (window.UI?.game) {
        window.UI.game.mode = "menu";
        document.body.classList.remove(
          "is-playing",
          "is-levelup",
          "cr-run-active",
          "is-loading-stage",
        );
        for (const name of [
          "hud",
          "stageHud",
          "pauseModal",
          "levelModal",
          "stageClearModal",
          "gameOver",
        ])
          document.getElementById(name)?.classList.add("hidden");
        window.UI.open?.("menu");
      }
    }
  });
  window.CHERRIFT_ONLINE = Object.freeze({
    perform,
    online,
    ...(window.CHERRIFT_PREVIEW && location.hostname === "127.0.0.1" ? {
      finishPreviewRun: (game) => finish(game, 0, true, true),
    } : {}),
  });
})();
