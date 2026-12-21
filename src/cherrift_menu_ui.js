/* Shared menu decorations. Identity, progression and storage belong to their native modules. */
(() => {
  'use strict';
  if (window.CHERRIFT_MENU_UI) return;
  const shared = window.CHERRIFT_UI;
  const copy = (hu,en) => window.UI?.save?.settings?.language === 'en' ? en : hu;
  const text = (n,v) => { if (n.textContent !== v) n.textContent=v; };
  const make = (tag,cls,parent) => {
    const n=document.createElement(tag);
    n.className=cls;
    if (tag==='button') n.type='button';
    n.dataset.i18nIgnore='true';
    parent.append(n);
    return n;
  };
  function lobby(root,save,event,stage) {
    const skin=window.CHERRIFT_DATA?.skins?.find(item=>item.id===save.selectedSkin);
    const art=skin && window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin);
    const asset=art?.icon || art?.thumbnail || skin?.icon;
    let hero=root.querySelector('.cmu-hero');
    if (skin && /^assets\//.test(asset || '')) {
      if (!hero) {
        hero=make('button','cmu-hero',root);
        hero.dataset.crystalRoute='skins';
        hero.innerHTML='<img alt="" draggable="false"><span><small></small><b></b></span>';
        const image=hero.querySelector('img');
        image.onerror=()=>{hero.hidden=true;};
        image.onload=()=>{hero.hidden=false;};
      }
      const image=hero.querySelector('img');
      if (image.getAttribute('src')!==asset) image.src=asset;
      text(hero.querySelector('small'),copy('Aktív skin','Active skin'));
      text(hero.querySelector('b'),skin.name || skin.id);
      hero.setAttribute('aria-label',copy('Skinváltás','Change skin')+' · '+(skin.name || skin.id));
    } else hero?.remove();
    const update=root.querySelector('.crystal-news-update small');
    text(update,copy('FRISSÍTÉSEK','LATEST UPDATES'));
    text(root.querySelector('.crystal-news-journey small'),copy('KALAND','JOURNEY'));
    const eventCard=root.querySelector('.crystal-news-event');
    const total=event?.rewards?.length;
    if (total) {
      const meter=eventCard.querySelector('.cmu-days') || make('span','cmu-days',eventCard);
      const days=save.events?.[event.id]?.loginDays?.length || 0;
      shared.progress(meter,days,total,copy('Belépési napok','Login days'));
    } else eventCard.querySelector('.cmu-days')?.remove();
    const journey=root.querySelector('.crystal-news-journey');
    const name=stage?.name;
    if (name && stage.title) shared.hint(journey,name+' · '+stage.title);
    const play=root.querySelector('.crystal-play');
    const label=copy('Játék','Play')+(name?' · '+name:'');
    if(play.getAttribute('aria-label')!==label)play.setAttribute('aria-label',label);
    const close=root.querySelector('.crystal-dialog-close');
    close.setAttribute('aria-label',copy('Bezárás','Close'));
  }

  function account(page) {
    if (!page) return;
    const state=window.CHERRIFT_AUTH?.getState?.();
    const preview=state?.account?.provider==='local-preview';
    if (preview && !page.querySelector('.cmu-preview-account')) {
      const panel=make('article','cmu-preview-account',page);
      panel.innerHTML='<small></small><h4></h4><p></p>';
    }
    const panel=page.querySelector('.cmu-preview-account');
    if (preview && panel) {
      text(panel.querySelector('small'),copy('HELYI ELŐNÉZET','LOCAL PREVIEW'));
      text(panel.querySelector('h4'),state.account.name);
      text(panel.querySelector('p'),copy('A tesztprofil ezen az eszközön marad. A Discord-belépés és a felhőmentés itt nem aktív.',
        'This test profile stays on this device. Discord sign-in and cloud saves are inactive here.'));
    } else panel?.remove();
    const card=page.querySelector('.auth-account-v064');
    if (card && state) {
      const kind=state.mode!=='discord'?'guest':state.cloudReady && state.onlinePolicy?'online':'offline';
      if(card.dataset.cmuConnection!==kind)card.dataset.cmuConnection=kind;
      const label=card.querySelector('.auth-account-copy-v064 small');
      label?.setAttribute('role','status');
    }
  }

  function playerId() {
    const state=window.CHERRIFT_AUTH?.getState?.();
    return state?.mode==='discord' && state.signedIn ? state.account?.id : null;
  }
  async function copyId() {
    const id=playerId();
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
      if (id===playerId()) window.UI?.toast?.(copy('Játékosazonosító másolva','Player ID copied'));
    } catch {
      if (id===playerId()) await shared.popup({kind:'player-id',title:copy('Játékosazonosító','Player ID'),message:id,
        accept:copy('Bezárás','Close')});
    }
  }
  function profile(panel) {
    const info=panel.querySelector('.profile-info-bf');
    if (!info) return;
    const save=window.UI.save;
    const row=info.querySelector('.profile-lines-bf');
    const ranks=window.CHERRIFT_RANK_ART;
    const summary=window.CHERRIFT_DESKTOP_ACHIEVEMENTS?.summarize?.(save);
    if (ranks && summary && row) {
      const rank=ranks.progress(summary.score);
      const chip=row.querySelector('.cmu-rank') || make('span','cmu-rank',row);
      if (!chip.firstChild) chip.innerHTML='<img alt=""><b></b>';
      const image=chip.querySelector('img'), src=ranks.art(rank.tier);
      if (image.getAttribute('src')!==src) image.src=src;
      text(chip.querySelector('b'),rank.tier==='unranked'?copy('Besorolatlan','Unranked'):rank.name);
      shared.hint(chip,summary.score+copy(' eredménypont',' achievement points')+' · '+ranks.describe(rank,copy));
    }
    let button=info.querySelector('.cmu-id');
    if (playerId() && row) {
      if (!button) {
        button=make('button','cmu-id',row);
        button.addEventListener('click',copyId);
      }
      text(button,copy('ID másolása','Copy ID'));
      button.setAttribute('aria-label',copy('Játékosazonosító másolása','Copy player ID'));
    } else button?.remove();
    const a=save.account;
    if (a?.xpNext>0) {
      const progress=info.querySelector('.cmu-phone-xp') || make('div','cmu-phone-xp',info);
      if(!progress.firstChild)progress.innerHTML='<small></small><div></div>';
      text(progress.firstChild,shared.format(a.xp)+' / '+shared.format(a.xpNext)+' XP');
      shared.progress(progress.lastChild,a.xp,a.xpNext,copy('Szintlépés','Level progress'));
    }
    const title=panel.querySelector('[data-profile-title-edit] span');
    if (title) text(title,copy('Cím','Title'));
  }

  function openForm(modal) {
    modal.classList.remove('hidden');
    if (!modal.showModal) return;
    const heading=modal.querySelector('h3');
    const input=modal.querySelector('input');
    const close=modal.querySelector('.bf-x');
    if (heading) {
      heading.id=modal.id+'Title';
      modal.setAttribute('aria-labelledby',heading.id);
      input?.setAttribute('aria-labelledby',heading.id);
    }
    close?.setAttribute('aria-label',copy('Bezárás','Close'));
    modal.querySelector('.bf-status')?.setAttribute('role','status');
    shared.open(modal,()=>close.click());
    if(!input?.disabled) input?.focus({preventScroll:true});
  }
  // Let route and dialog handlers consume Escape before falling back to the
  // visible Back control. This preserves the route's own return destination.
  function menuEscape(event) {
    if(event.key!=='Escape'||event.defaultPrevented||event.repeat||event.isComposing||
      !document.body.matches('.crystal-desktop:not(.is-playing,.cr-run-active)')||
      !window.matchMedia('(min-width:821px) and (hover:hover) and (pointer:fine)').matches||
      event.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
    const visible=n=>n.getClientRects().length&&!n.closest('.hidden,[hidden],[inert]')&&getComputedStyle(n).visibility!=='hidden';
    const find=selector=>Array.from(document.querySelectorAll(selector)).find(visible);
    if(find('dialog[open],.bf-modal,.prebeta-frame-modal,.modal,[aria-modal=true]:not(#v082Modal),#bagPopoverV0932,#obtainedOverlayV098.open'))return;
    const close=find('#v082Modal .v082-modal-x');
    if(!close&&find('.v082-modal'))return;
    const back=close||find('#eventHubPrebeta [data-event-back],#supportV063 .back,#chests [data-sb-back],#chests:has(.buff-summary-v080) [data-v080-back],#socialV082 [data-cs-back],#rankingPrebeta .rk-back');
    if(!back||back.disabled)return;
    event.preventDefault();
    back.click();
  }
  window.addEventListener('keydown',menuEscape);
  let clearStatus;
  function settingsFeedback(event) {
    const control=event.target;
    if(!control.matches?.('#settings .setting-line-v060 :is(input,select):enabled'))return;
    const root=control.closest('#settings');
    const badge=root.querySelector('.cmu-save') || make('output','cmu-save',root);
    badge.setAttribute('role','status');
    // Native handlers apply changes synchronously. A queued save is not a cloud receipt.
    queueMicrotask(()=>{
      if (!badge.isConnected || root.classList.contains('hidden')) return;
      const pending=window.CHERRIFT_AUTH?.getState?.().savePending;
      text(badge,pending?copy('Alkalmazva · Mentésre vár','Applied · Save pending'):
        copy('Alkalmazva · Automatikus mentés','Applied · Auto-save'));
      badge.hidden=false;
      shared.animate(badge,'enter');
      clearTimeout(clearStatus);
      clearStatus=setTimeout(()=>{badge.hidden=true;},2200);
    });
  }
  document.addEventListener('change',settingsFeedback);
  window.CHERRIFT_MENU_UI=Object.freeze({lobby,account,profile,openForm});
})();
