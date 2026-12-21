/* Battle UI presentation only. Native game actions, escrow and settings remain authoritative. */
(() => {
  'use strict';
  if (window.CHERRIFT_BATTLE_OVERLAY) return;
  const id = name => document.getElementById(name);
  const el = (tag, cls, parent) => {const node=document.createElement(tag);node.className=cls;parent.append(node);return node;};
  const shown = node => !!node && !node.classList.contains('hidden') && !node.hidden;
  const introDuration = 1200;
  const rarityOrder = ['Common','Uncommon','Rare','Epic','Epic+','Legendary','Legendary+','Mythical','Extreme'];
  const copy = (hu,en) => window.UI?.save?.settings?.language === 'hu' ? hu : en;
  const num = n => Math.max(0,Math.floor(Number(n)||0));
  const quality = () => ['low','medium','high'].includes(document.documentElement.dataset.crystalQuality) ? document.documentElement.dataset.crystalQuality : 'high';
  const art = path => 'assets/ui/sakura-elegance/'+quality()+'/'+path+'.webp';
  const currency = name => 'assets/ui/currency/'+quality()+'/'+name+'.webp';
  let confirm, pending, opener, busy=false, scheduled=false, baseline=null, result=null, introStarted=0;
  const set = (node,value) => {if(node && node.textContent!==value)node.textContent=value;};
  function title(modal,name){set(modal?.querySelector('h2'),name);}
  function decorate(modal) {
    if(!modal || modal.classList.contains('battle-overlay')) return;
    modal.classList.add('battle-overlay');
    const card=modal.querySelector('.modal-card');
    if(!card)return;
    for(const side of modal.id==='pauseModal'?[]:['left','right']){
      const img=el('img','bo-flower '+side,card);img.alt='';img.setAttribute('aria-hidden','true');img.src=art('icons/icon-round-blossom');
    }
    modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
    const heading=card.querySelector('h2');if(heading){if(!heading.id)heading.id=modal.id+'Title';modal.setAttribute('aria-labelledby',heading.id);}
  }
  function ensureConfirm(){
    if(confirm)return;
    confirm=el('dialog','bo-confirm',id('app'));confirm.id='boConfirm';confirm.hidden=true;
    confirm.addEventListener('cancel',event=>{event.preventDefault();closeConfirm();});
    confirm.setAttribute('role','alertdialog');confirm.setAttribute('aria-modal','true');confirm.setAttribute('aria-labelledby','boConfirmTitle');
    confirm.innerHTML='<div class="bo-confirm-stack"><h2 id="boConfirmTitle"></h2><div class="bo-confirm-card"><p></p><div class="bo-actions"><button type="button" data-bo-cancel></button><button type="button" data-bo-accept></button></div></div></div>';
  }
  function closeConfirm(restore=true){
    if(!confirm)return;
    if(confirm.open){if(window.CHERRIFT_UI)window.CHERRIFT_UI.close(confirm);else confirm.close();}
    confirm.hidden=true;pending=null;
    const modal=id('pauseModal');if(modal)modal.inert=false;
    for(const name of ['gameOver','stageClearModal'])if(id(name))id(name).inert=false;
    if(restore)opener?.focus?.({preventScroll:true});opener=null;
  }
  function ask(action,button){
    ensureConfirm();pending=action;opener=button;
    const retry=action==='retry';
    set(confirm.querySelector('h2'),retry?copy('ÚJRAKEZDÉS?','RETRY STAGE?'):copy('VISSZA A LOBBIBA?','RETURN TO LOBBY?'));
    set(confirm.querySelector('p'),window.UI?.game?.mode==='paused'?copy('A jelenlegi menet véget ér. A még nem biztosított jutalmak elvesznek.','The current run will end. Unsecured rewards will be lost.'):copy('Visszatérsz a főmenübe. A megszerzett jutalmak megmaradnak.','Return to the lobby. Your secured rewards are kept.'));
    set(confirm.querySelector('[data-bo-cancel]'),copy('Mégse','Cancel'));
    set(confirm.querySelector('[data-bo-accept]'),retry?copy('Újra','Retry'):copy('Vissza a lobbyba','Return to Lobby'));
    for(const name of ['pauseModal','gameOver','stageClearModal'])if(shown(id(name)))id(name).inert=true;
    confirm.hidden=false;
    if(!confirm.open){
      if(window.CHERRIFT_UI)window.CHERRIFT_UI.open(confirm,closeConfirm);
      else confirm.showModal?.();
    }
    confirm.querySelector('[data-bo-cancel]').focus({preventScroll:true});
  }
  function nextChapter(game) {
    if(game.stage?.training || game.mode!=='stageclear')return;
    const stages=window.CHERRIFT_V040?.stages||[];
    const {world,index}=game.stage;
    const next=stages.find(s=>!s.training && +s.world===+world && +s.index===+index+1)
      || stages.find(s=>!s.training && +s.world===+world+1 && +s.index===1);
    if(next && window.CHERRIFT_PREBETA?.isStageUnlocked?.(next,game.save))return next;
  }
  async function retry(nextStage=null){
    const game=window.UI?.game;if(!game?.stage||busy)return;
    if(nextStage && nextChapter(game)!==nextStage)return;
    busy=true;
    const buttons=['resume','pauseSettings','pauseRetry','retry','replayStageBtn','quit','toMenu','stageClearToMenuBtn','rsNext'].map(id).filter(b=>b&&!b.disabled);
    for(const button of buttons)button.disabled=true;
    const retryButton=buttons.find(b=>b.id===(game.mode==='stageclear'?'replayStageBtn':game.mode==='gameover'?'retry':'pauseRetry'));
    retryButton?.setAttribute('aria-busy','true');
    const originalSave=game.save,old=originalSave.selectedStageId, wasPaused=game.mode==='paused';
    const stage=nextStage||game.stage;
    try{
      game.save.selectedStageId=stage.id;
      // Preserve the native start guard and checkpoint rollback contract.
      if(wasPaused){
        window.CHERRIFT_PREBETA?.refreshEnergy?.(game.save);
        const cost=stage.training?0:(window.CHERRIFT_BALANCE?.energy?.stageCost ?? 5);
        if(window.CHERRIFT_PREBETA?.isStageUnlocked?.(stage,game.save)===false){game.save.selectedStageId=old;window.UI?.toast?.(copy('Ez a pálya zárolva van.','Stage locked.'));return;}
        if(Number(game.save.energy)<cost){game.save.selectedStageId=old;window.UI?.toast?.(copy('Nincs elég Energy.','Not enough Energy.'));return;}
        window.CHERRIFT_V0931?.rollbackUnsecured?.(game);
      }
      const result=await game.start();
      if(result===false){
        if(game.mode==='menu' && game.save!==originalSave)return;
        game.save.selectedStageId=old;
        if(wasPaused&&game.__runEscrowV0931?.rolledBack)window.UI?.quit?.();
        else window.UI?.toast?.(copy('Az újraindítás nem sikerült. Ellenőrizd az energiát és a kapcsolatot.','Retry failed. Check your energy and connection.'));
        return;
      }
      if(game.mode==='playing')for(const name of ['pauseModal','gameOver','stageClearModal'])id(name)?.classList.add('hidden');
    }catch(error){game.save.selectedStageId=old;if(wasPaused&&game.mode==='paused'&&game.__runEscrowV0931?.rolledBack)window.UI?.quit?.();console.error('[Battle overlay] Retry failed',error);window.UI?.toast?.(copy('Az újraindítás nem sikerült.','Retry failed.'));}
    finally{
      busy=false;
      retryButton?.removeAttribute('aria-busy');
      for(const button of buttons)button.disabled=false;
      schedule();
    }
  }
  function labels(){
    const p=id('pauseModal'),v=id('stageClearModal'),d=id('gameOver');
    title(p,'PAUSE');title(v,'VICTORY');title(d,'DEFEAT');
    set(id('resume'),copy('Vissza a játékba','Resume'));
    set(id('pauseSettings'),copy('Beállítások','Settings'));
    for(const name of ['pauseRetry','retry','replayStageBtn'])set(id(name),copy('Újra','Retry'));
    for(const name of ['quit','toMenu','stageClearToMenuBtn'])set(id(name),copy('Vissza a lobbyba','Return to Lobby'));
  }
  function captureBaseline() {
    const game = window.UI?.game;
    baseline = game ? {
      items:window.CHERRIFT_OBTAINED?.snapshot?.(game.save),
      best:game.save.stageStats?.[game.stage?.id]?.bestTime,
      xp:num(game.save?.account?.totalXp)
    } : null;
  }

  function localReceipt(game, win, info) {
    const api = window.CHERRIFT_OBTAINED;
    const save = win ? game.save : game.__runEscrowV0931?.committed || game.save;
    return {
      items:api?.collect?.(baseline?.items,api.snapshot?.(save)) || [],
      xp:Math.max(0,num(save?.account?.totalXp)-num(baseline?.xp)),
      firstClear:win && !!info.firstClear,
      stars:win ? 3 : num(game.__runEscrowV0931?.currentStar),
      confirmed:true
    };
  }

  function splitFirstReward(items, first) {
    const api = window.CHERRIFT_OBTAINED;
    const firstItems = [];
    if (!first || !api?.snapshot || !api.collect) return firstItems;
    const grants = {
      coins:first.coins,
      bloomGems:first.bloomGems,
      sakuraEssence:first.sakuraEssence,
      keys:first.keys,
      chests:first.chests,
      energy:first.energy,
      energyState:{drinks:first.drinks}
    };
    for (const grant of api.collect(api.snapshot({}),api.snapshot(grants))) {
      const match = items.find(item => item.key === grant.key);
      const amount = Math.min(num(match?.amount),num(grant.amount));
      if (!amount) continue;
      match.amount -= amount;
      firstItems.push({...match,amount});
    }
    return firstItems;
  }

  function rewardPriority(item) {
    if (item.key === 'currency:coins') return 100;
    if (item.key === 'xp') return 99;
    return rarityOrder.indexOf(item.rarity);
  }

  function rewardAsset(item) {
    if (item.asset) return item.asset;
    if (!item.html) return '';
    const template = document.createElement('template');
    template.innerHTML = item.html;
    return template.content.querySelector('img')?.getAttribute('src') || '';
  }

  function addRewardGrid(parent, label, items) {
    el('h3','bo-label',parent).textContent = label;
    const grid = el('div','bo-rewards',parent);
    grid.dataset.density = items.length > 10 ? 'dense' : items.length > 5 ? 'compact' : 'regular';
    items.sort((a,b) => rewardPriority(b)-rewardPriority(a));
    for (const item of items) {
      const card = el('article','bo-reward',grid);
      card.dataset.rarity = item.rarity || '';
      window.CHERRIFT_UI?.decorateCard(card,item);
      card.classList.add('cu-reveal');
      card.style.setProperty('--reward-index',grid.childElementCount-1);
      const icon = el('div','bo-reward-icon',card);
      const asset = rewardAsset(item);
      if (/^(?:\.\/)?assets\//.test(asset)) {
        const img = el('img','',icon);
        img.src = asset;
        img.alt = '';
      } else {
        icon.textContent = item.glyph || '◇';
        icon.setAttribute('aria-hidden','true');
      }
      const name = el('span','bo-reward-name',card);
      name.textContent = item.name;
      if (/\S{10,}/.test(item.name)) name.dataset.long = '';
      if (item.description) window.CHERRIFT_UI?.hint(card,item.description);
      else card.title = [item.name,item.rarity,item.subtitle].filter(Boolean).join(' · ');
      el('b','bo-reward-count',card).textContent = '× ' + (window.CHERRIFT_UI?.format(num(item.amount)) ?? num(item.amount).toLocaleString());
    }
  }

  function stat(parent, label, value, className = '') {
    const cell = el('div','',parent);
    el('small','',cell).textContent = label;
    el('b',className,cell).textContent = value;
  }

  function renderResult(modal, game, receipt) {
    const scroll = modal.querySelector('.bo-scroll');
    scroll.replaceChildren();
    scroll.classList.add("cu-scroll");
    const counts = new Map();
    const inventory=new Map((game.save.inventory||[]).filter(item=>item?.id!=null).map(item=>[String(item.id),item]));
    for (const item of receipt.items) {
      // Only group gear when the full underlying rolls match, excluding instance id.
      let key=item.key;
      const gear=key?.startsWith('gear:') && inventory.get(key.slice(5));
      if(gear){
        const {id:instance,...attributes}=gear;
        key=JSON.stringify([item.name,item.rarity,item.description,attributes]);
      }
      const entry = counts.get(key);
      if (entry) entry.amount += num(item.amount);
      else counts.set(key,{...item,amount:num(item.amount)});
    }
    const items = [...counts.values()];
    const firstItems = splitFirstReward(items,receipt.firstClear && game.stage?.firstClearReward);
    if (!counts.has('currency:coins')) {
      items.unshift({key:'currency:coins',name:'Coin',amount:0,asset:currency('ccoin')});
    }
    items.push({key:'xp',name:'XP',amount:receipt.xp,asset:'assets/pickups/xp_big.png'});
    addRewardGrid(scroll,copy('Megszerzett jutalmak','Rewards Obtained'),
      items.filter(item => item.amount > 0 || item.key === 'currency:coins' || item.key === 'xp'));
    if (firstItems.length) addRewardGrid(scroll,copy('Első teljesítés jutalma','First Clear Reward'),firstItems);
    if (!receipt.confirmed) {
      el('p','bo-result-status',scroll).textContent = copy(
        'A szerver nem igazolta vissza a menet lezárását. A biztosított jutalmak láthatók.',
        'The server did not confirm the end of the run. Showing secured rewards.');
    }

    el('h3','bo-label',scroll).textContent = copy('Teljesítmény','Performance');
    const performance = el('div','bo-stats bo-performance',scroll);
    const stars = Math.min(3,num(receipt.stars));
    stat(performance,copy('Csillagok','Stars'),'★'.repeat(stars)+'☆'.repeat(3-stars),'bo-stars');
    stat(performance,copy('Idő','Time'),window.UI?.fmt?.(game.time) || '00:00');

    const combat = el('div','bo-stats',scroll);
    stat(combat,copy('Megölt ellenfelek','Kills'),num(game.kills).toLocaleString());
    stat(combat,copy('Sebzés','Damage'),num(game.runStatsV089?.damage).toLocaleString());
    stat(combat,copy('Megölt bossok','Bosses Killed'),num(game.runStatsV089?.bosses).toLocaleString());

    const stage = game.stage;
    const meta = el('div','bo-stats bo-result-meta',scroll);
    stat(meta,copy('Játékmód','Game Mode'),stage?.training ? copy('Teszt','Test') : 'Rift Explore');
    if (!stage?.training) {
      stat(meta,copy('Világ / Fejezet','World / Chapter'),
        [num(stage?.world) || '–',num(stage?.index) || '–',stage?.title].filter(Boolean).join(' · '));
    }
  }

  function showIntro(win) {
    const intro = id('battleResultIntro');
    if (!intro || !intro.hidden) return;
    introStarted = performance.now();
    intro.textContent = win ? 'Victory' : 'Defeat';
    intro.setAttribute('data-outcome',win?'win':'loss');
    intro.hidden = false;
  }

  function clearResult() {
    if (result?.timer) clearTimeout(result.timer);
    if (result?.watchdog) clearTimeout(result.watchdog);
    if (result?.waiting) result.waiting.disabled=false;
    result = null;
    const intro = id('battleResultIntro');
    if (intro) intro.hidden = true;
  }

  function showResult(game, win, info = {}) {
    if (result && result.stageState === game.stageState) return;
    showIntro(win);
    const entry = result = {stageState:game.stageState, mode:win ? 'stageclear' : 'gameover', timer:0};
    const modal = id(win ? 'stageClearModal' : 'gameOver');
    window.UI?.hideLevelUp?.();
    const reveal = (receipt,waiting=false) => {
      if (result !== entry || game.stageState !== entry.stageState || game.mode !== entry.mode) return;
      if(!waiting)clearTimeout(entry.watchdog);
      const paint = () => {
        if (result !== entry || game.stageState !== entry.stageState || game.mode !== entry.mode) return;
        const alreadyVisible=shown(modal);
        renderResult(modal,game,receipt);
        const next=win && !waiting && receipt.confirmed && nextChapter(game);
        if(win)id('rsNext')?.remove();
        if(next){
          const button=el('button','menu-btn center',modal.querySelector('.bo-actions'));
          button.id='rsNext';button.type='button';
          button.textContent=copy('Következő','Next stage')+' ›';
          button.title=next.title||next.name;
          button.addEventListener('click',()=>{
            if(result===entry && game.stageState===entry.stageState && !pending)void retry(next);
          });
        }
        window.CHERRIFT_RUN_SCENE?.result(modal,game,receipt,baseline?.best);
        const retryButton=id(win?'replayStageBtn':'retry');
        if(waiting){
          const status=modal.querySelector('.bo-result-status');
          if(status)status.textContent=copy('A jutalmak visszaigazolása még folyamatban van. Visszaléphetsz a lobbyba.','Rewards are still pending. You can return to the lobby.');
          entry.waiting=retryButton;
          retryButton.disabled=true;
        }else if(entry.waiting){
          entry.waiting.disabled=false;
          entry.waiting=null;
        }
        // A late receipt must not dismiss a lobby confirmation or steal focus.
        if(alreadyVisible&&modal.open)return;
        decorate(modal);
        closeConfirm(false);
        modal.inert=false;
        modal.classList.remove('hidden');
        if(!modal.open)modal.showModal?.();
        const intro = id('battleResultIntro');
        if (intro) intro.hidden = true;
        modal.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
      };
      const remaining = introDuration - (performance.now() - introStarted);
      if (remaining > 0) entry.timer = setTimeout(paint,remaining);
      else paint();
    };
    // Finish handlers attach the server receipt after the native result hook.
    queueMicrotask(() => {
      const online = game.__cherriftBattleReceipt;
      if (online?.stageState === entry.stageState) {
        if(result!==entry)return;
        entry.watchdog=setTimeout(()=>reveal(emptyReceipt(),true),8000);
        online.promise.then(receipt => reveal(receipt || emptyReceipt()),() => reveal(emptyReceipt()));
      } else if (window.CHERRIFT_AUTH?.getState?.()?.onlinePolicy) {
        reveal(emptyReceipt());
      } else reveal(localReceipt(game,win,info));
    });
  }

  function emptyReceipt() {
    return {items:[],xp:0,stars:0,confirmed:false};
  }
  function sync(){
    scheduled=false;const game=window.UI?.game;if(!game)return;
    const p=id('pauseModal'),v=id('stageClearModal'),d=id('gameOver');
    // Keep stale selection routes out of the backdrop even if a run was
    // entered through an older or alternate launch path.
    if(['playing','paused','level','stageclear','gameover'].includes(game.mode)){
      let changed=false;
      for(const name of ['worldSelectorV0942','chapterSelectorV0942','worlds','worldsV094']){
        const panel=id(name);
        if(panel&&!panel.classList.contains('hidden')){panel.classList.add('hidden');changed=true;}
      }
      if(changed)window.CHERRIFT_DESKTOP_WORLD?.sync?.();
    }
    for(const modal of [p,v,d])decorate(modal);
    // Legacy routes dismiss results by class. Release native modal input capture too.
    for(const modal of [v,d])if(modal?.open&&!shown(modal))modal.close();
    labels();
    if(game.mode==='paused'&&shown(p))window.CHERRIFT_RUN_SCENE?.pause(game,p);
    const settings=document.body.classList.contains('ingame-settings-open')&&game.mode==='paused';
    if(p){p.inert=!!settings||!!(confirm&&!confirm.hidden);if(settings&&p.classList.contains('hidden'))p.classList.remove('hidden');}
    if(!settings && game.mode!=='paused' && confirm&&!confirm.hidden && !shown(v)&&!shown(d))closeConfirm(false);
    if (!['stageclear','gameover'].includes(game.mode)) clearResult();
    for(const modal of [p,v,d])for(const img of modal?.querySelectorAll('.bo-flower')||[]){const src=art('icons/icon-round-blossom');if(img.getAttribute('src')!==src)img.src=src;}
  }
  function schedule(){if(!scheduled){scheduled=true;queueMicrotask(sync);}}
  function install(){
    function resultLobbyButton(){
      const mode=window.UI?.game?.mode;
      if(mode==='stageclear'&&shown(id('stageClearModal')))return id('stageClearToMenuBtn');
      if(mode==='gameover'&&shown(id('gameOver')))return id('toMenu');
    }
    for(const name of ['stageClearModal','gameOver'])id(name)?.addEventListener('cancel',event=>{
      event.preventDefault();
      const button=resultLobbyButton();
      if(button&&!pending&&!busy)ask('lobby',button);
    });
    for(const name of ['pauseModal','stageClearModal','gameOver','settings']){
      const node=id(name);if(node)new MutationObserver(schedule).observe(node,{attributes:true,attributeFilter:['class']});
    }
    new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
    new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-crystal-quality']});
    for(const name of ['cherrift:run-enter','cherrift:run-exit','cherrift:languagechange'])window.addEventListener(name,()=>{if(name==='cherrift:run-enter')captureBaseline();if(name==='cherrift:run-exit')baseline=null;if(name!=='cherrift:languagechange'){clearResult();closeConfirm(false);}schedule();});
    window.addEventListener('click',event=>{
      const button=event.target?.closest?.('button');if(!button)return;
      const name=button.id;
      if(button.hasAttribute('data-bo-cancel')||button.hasAttribute('data-bo-accept')){
        event.preventDefault();event.stopImmediatePropagation();
        const action=pending,accept=button.hasAttribute('data-bo-accept');closeConfirm(!accept);
        if(accept&&action==='retry')void retry();
        else if(accept&&action==='lobby'){window.UI?.hideStageClear?.();window.UI?.quit?.();}
      }else if(['quit','toMenu','stageClearToMenuBtn','pauseRetry','replayStageBtn','retry'].includes(name)&&button.closest('.battle-overlay')){
        event.preventDefault();event.stopImmediatePropagation();
        if(name==='pauseRetry')ask('retry',button);
        else if(name==='replayStageBtn'||name==='retry')void retry();
        else ask('lobby',button);
      }
    },true);
    window.addEventListener('keydown',event=>{
      if(event.key==='Tab'&&confirm&&!confirm.hidden){const buttons=Array.from(confirm.querySelectorAll('button'));event.preventDefault();buttons[document.activeElement===buttons[0]?1:0]?.focus();return;}
      if(event.key==='Escape'&&(pending||resultLobbyButton())){
        event.preventDefault();event.stopImmediatePropagation();
        if(event.repeat||busy)return;
        if(pending)closeConfirm();
        else ask('lobby',resultLobbyButton());
      }
      else if(event.key==='Escape'&&document.body.classList.contains('ingame-settings-open')){event.preventDefault();event.stopImmediatePropagation();window.CHERRIFT_RUNTIME?.closeInGameSettings?.();if(document.body.classList.contains('ingame-settings-open'))id('settingsBackAction')?.click();}
    },true);
    schedule();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
  window.CHERRIFT_BATTLE_OVERLAY=Object.freeze({sync:schedule,showIntro,showResult});
})();
