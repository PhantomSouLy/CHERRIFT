/* Battle UI presentation only. Native game actions, escrow and settings remain authoritative. */
(() => {
  'use strict';
  if (window.CHERRIFT_BATTLE_OVERLAY) return;
  const id = name => document.getElementById(name);
  const el = (tag, cls, parent) => {const node=document.createElement(tag);node.className=cls;parent.append(node);return node;};
  const shown = node => !!node && !node.classList.contains('hidden') && !node.hidden;
  const copy = (hu,en) => window.UI?.save?.settings?.language === 'hu' ? hu : en;
  const num = n => Math.max(0,Math.floor(Number(n)||0));
  const quality = () => ['low','medium','high'].includes(document.documentElement.dataset.crystalQuality) ? document.documentElement.dataset.crystalQuality : 'high';
  const art = path => 'assets/ui/sakura-elegance/'+quality()+'/'+path+'.webp';
  const currency = name => 'assets/ui/currency/'+quality()+'/'+name+'.webp';
  let confirm, pending, opener, busy=false, resultKey='', scheduled=false, baseline=null;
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
    confirm=el('section','bo-confirm',id('app'));confirm.id='boConfirm';confirm.hidden=true;
    confirm.setAttribute('role','alertdialog');confirm.setAttribute('aria-modal','true');confirm.setAttribute('aria-labelledby','boConfirmTitle');
    confirm.innerHTML='<div class="bo-confirm-stack"><h2 id="boConfirmTitle"></h2><div class="bo-confirm-card"><p></p><div class="bo-actions"><button type="button" data-bo-cancel></button><button type="button" data-bo-accept></button></div></div></div>';
  }
  function closeConfirm(restore=true){
    if(!confirm)return;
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
    confirm.hidden=false;confirm.querySelector('[data-bo-cancel]').focus({preventScroll:true});
  }
  async function retry(){
    const game=window.UI?.game;if(!game?.stage||busy)return;
    busy=true;
    const old=game.save.selectedStageId, wasPaused=game.mode==='paused';
    const stage=game.stage;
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
      if(result===false){game.save.selectedStageId=old;if(wasPaused&&game.__runEscrowV0931?.rolledBack)window.UI?.quit?.();return;}
      if(game.mode==='playing')for(const name of ['pauseModal','gameOver','stageClearModal'])id(name)?.classList.add('hidden');
    }catch(error){game.save.selectedStageId=old;if(wasPaused&&game.mode==='paused'&&game.__runEscrowV0931?.rolledBack)window.UI?.quit?.();console.error('[Battle overlay] Retry failed',error);window.UI?.toast?.(copy('Az újraindítás nem sikerült.','Retry failed.'));}
    finally{busy=false;schedule();}
  }
  function labels(){
    const p=id('pauseModal'),v=id('stageClearModal'),d=id('gameOver');
    title(p,'PAUSE');title(v,'VICTORY');title(d,'DEFEAT');
    for(const [name,hu,en] of [['resume','Folytatás','Continue'],['pauseSettings','Beállítások','Settings'],['pauseRetry','Újra','Retry'],['quit','Vissza a lobbyba','Return to Lobby'],['retry','⟳ Újra','⟳ Retry'],['toMenu','Vissza a lobbyba','Return to Lobby'],['replayStageBtn','⟳ Újra','⟳ Retry'],['nextStageBtn','Tovább ›','Continue ›'],['stageClearToMenuBtn','Vissza a lobbyba','Return to Lobby']])set(id(name),copy(hu,en));
  }
  function buildResult(modal,win){
    const card=modal.querySelector('.modal-card');
    if(card.querySelector('.bo-scroll'))return;
    const scroll=el('div','bo-scroll',card),details=el('details','bo-details',scroll);
    el('summary','',details).textContent=copy('Részletes eredmény','Detailed results');
    const actions=win?card.querySelector('.stage-clear-actions'):el('div','bo-actions',card);
    if(!win)for(const name of ['retry','toMenu'])if(id(name))actions.append(id(name));
    for(const node of Array.from(card.children)){
      if(node.matches('h2,.bo-flower,.bo-scroll,.stage-clear-actions,.bo-actions'))continue;
      details.append(node);
    }
    card.insertBefore(scroll,actions);
  }
  function rewardTotals(save){
    return {coins:num(save?.coins),gems:num(save?.blossomGems),scrap:num(save?.bag?.materials?.gearScrap),common:num(save?.chests?.common),rare:num(save?.chests?.rare),epic:num(save?.chests?.epic),legendary:num(save?.chests?.legendary)};
  }
  function captureBaseline(){
    const game=window.UI?.game;
    baseline=game?{stageState:game.stageState, totals:rewardTotals(game.__runEscrowV0931?.committed||game.save)}:null;
    resultKey='';
  }
  function resultRewards(game,win){
    const secured=!win?game.__runEscrowV0931?.committed:null;
    const final=rewardTotals(secured||game.save);
    if(!baseline||baseline.stageState!==game.stageState)return {coins:num(game.runCoins)};
    const out={};for(const k of Object.keys(final))out[k]=Math.max(0,final[k]-baseline.totals[k]);
    return out;
  }
  function addReward(parent,name,count,src){
    if(num(count)<=0)return;
    const card=el('article','',parent);const img=el('img','',card);img.src=src;img.alt='';el('span','',card).textContent=name;el('b','',card).textContent='× '+num(count).toLocaleString();
  }
  function renderResult(modal,win,game){
    buildResult(modal,win);
    const scroll=modal.querySelector('.bo-scroll'), details=scroll.querySelector('.bo-details');
    const r=resultRewards(game,win);
    const key=[modal.id,game.stage?.id,game.time,game.kills,game.runCoins,game.runStatsV089?.damage,game.__runEscrowV0931?.currentStar,JSON.stringify(r),quality(),window.UI?.save?.settings?.language].join('|');
    if(key===resultKey)return;resultKey=key;
    for(const child of Array.from(scroll.children))if(child!==details)child.remove();
    // Read-only deltas from the native reward ledger; never grant rewards here.
    const wrap=el('div','bo-overview',scroll);scroll.insertBefore(wrap,details);
    el('h3','bo-label',wrap).textContent=copy('Megszerzett jutalmak','Rewards Obtained');
    const rewards=el('div','bo-rewards',wrap);
    addReward(rewards,'Coin',r.coins,currency('ccoin'));
    addReward(rewards,'Scrap',r.scrap,currency('scrap'));
    addReward(rewards,'Bloom Gem',r.gems,currency('bloom-shard'));
    for(const type of ['common','rare','epic','legendary'])addReward(rewards,type[0].toUpperCase()+type.slice(1)+' Chest',r[type],'assets/items/chests/'+type+'_chest.png');
    if(!rewards.children.length)el('p','',rewards).textContent=copy('Nincs megjeleníthető biztosított jutalom.','No secured reward to display.');
    el('h3','bo-label',wrap).textContent=copy('Teljesítmény','Performance');
    const stats=el('div','bo-stats',wrap), stars=win?3:Math.min(3,num(game.__runEscrowV0931?.currentStar));
    for(const [label,value] of [[copy('Idő','Stage Time'),window.UI?.fmt?.(game.time)||'00:00'],[copy('Sebzés','Damage'),num(game.runStatsV089?.damage).toLocaleString()],[copy('Csillagok','Stars'),'★'.repeat(stars)+'☆'.repeat(3-stars)]]){
      const cell=el('div','',stats);el('small','',cell).textContent=label;el('b',label===copy('Csillagok','Stars')?'bo-stars':'',cell).textContent=value;
    }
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
    labels();
    const settings=document.body.classList.contains('ingame-settings-open')&&game.mode==='paused';
    if(p){p.inert=!!settings||!!(confirm&&!confirm.hidden);if(settings&&p.classList.contains('hidden'))p.classList.remove('hidden');}
    if(!settings && game.mode!=='paused' && confirm&&!confirm.hidden && !shown(v)&&!shown(d))closeConfirm(false);
    if(shown(v)&&game.mode==='stageclear')renderResult(v,true,game);
    else if(shown(d)&&game.mode==='gameover')renderResult(d,false,game);
    else resultKey='';
    for(const modal of [p,v,d])for(const img of modal?.querySelectorAll('.bo-flower')||[]){const src=art('icons/icon-round-blossom');if(img.getAttribute('src')!==src)img.src=src;}
  }
  function schedule(){if(!scheduled){scheduled=true;queueMicrotask(sync);}}
  function install(){
    for(const name of ['pauseModal','stageClearModal','gameOver','settings']){
      const node=id(name);if(node)new MutationObserver(schedule).observe(node,{attributes:true,attributeFilter:['class']});
    }
    new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
    new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-crystal-quality']});
    for(const name of ['cherrift:run-enter','cherrift:run-exit','cherrift:languagechange'])window.addEventListener(name,()=>{if(name==='cherrift:run-enter')captureBaseline();if(name==='cherrift:run-exit')baseline=null;if(name!=='cherrift:languagechange')closeConfirm(false);schedule();});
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
      if(event.key==='Escape'&&confirm&&!confirm.hidden){event.preventDefault();event.stopImmediatePropagation();closeConfirm();}
      else if(event.key==='Escape'&&document.body.classList.contains('ingame-settings-open')){event.preventDefault();event.stopImmediatePropagation();window.CHERRIFT_RUNTIME?.closeInGameSettings?.();if(document.body.classList.contains('ingame-settings-open'))id('settingsBackAction')?.click();}
    },true);
    schedule();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
  window.CHERRIFT_BATTLE_OVERLAY=Object.freeze({sync:schedule});
})();
