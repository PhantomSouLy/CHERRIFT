/* Sakura Elegance shared menu controls. Game data and actions stay with each screen. */
(() => {
  'use strict';
  if (window.CHERRIFT_UI) return;
  const root = document.documentElement;
  const hu = () => window.UI?.save?.settings?.language !== 'en';
  const copy = (a,b) => hu() ? a : b;
  const formats = [new Intl.NumberFormat('hu-HU'), new Intl.NumberFormat('en-US')];
  const format = value => formats[hu() ? 0 : 1].format(Number(value) || 0);
  function node(tag, cls, text) {
    const n = document.createElement(tag);
    n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function attr(n,key,value) {
    if (value == null) {
      if (n.hasAttribute(key)) n.removeAttribute(key);
    } else if (n.getAttribute(key) !== String(value)) n.setAttribute(key,value);
  }
  function syncScale() {
    const scale=window.CHERRIFT_LAYOUT?.renderScale?.() || 1;
    root.style.setProperty('--cu-scale',String(Math.min(2.5,1/scale)));
  }
  window.addEventListener('cherrift:layoutchange',syncScale);
  syncScale();
  function syncMotion() {
    attr(root,'data-cu-paused',document.hidden ? '' : null);
    if (document.hidden) hideTip();
  }
  function motionAllowed() {
    return !document.hidden && !window.UI?.save?.settings?.reducedMotion && root.dataset.crystalQuality !== 'low' &&
      !document.body?.classList.contains('v060-reduced-motion') &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }
  const transitions = new WeakMap();
  function animate(n, kind = 'enter') {
    transitions.get(n)?.cancel();
    if (!n.animate || !motionAllowed() || !n.isConnected || !n.getClientRects().length) return;
    const frames = {
      success:[{scale:'.96',filter:'brightness(1)'},{scale:'1.045',filter:'brightness(1.38) drop-shadow(0 0 6px #ffcd95)'},{}],
      enter:[{opacity:.55,translate:'0 5px'},{opacity:1,translate:'0 0'}],
      back:[{opacity:.72},{opacity:1}],
      tab:[{opacity:.65},{opacity:1}],
      value:[{color:'#fff1ad',textShadow:'0 0 7px #ffb774'},{}]
    };
    const animation = n.animate(frames[kind],{duration:kind === 'success' ? 450 : kind === 'value' ? 360 : kind === 'back' ? 125 : 165,easing:'ease-out'});
    transitions.set(n,animation);
    return animation;
  }
  function button(label,variant = 'primary',options = {}) {
    const icon = ['back','close','icon'].includes(variant);
    const b = node('button','cu-button',icon ? '' : label);
    b.type = 'button';
    b.dataset.cuButton = variant;
    if (icon) {
      b.setAttribute('aria-label',label);
      if (variant === 'icon') b.textContent = options.glyph || '✦';
    }
    if (variant === 'tab' || options.selected != null) attr(b,'aria-pressed',!!options.selected);
    b.disabled = !!options.disabled;
    if (options.action) b.addEventListener('click',options.action);
    if (options.busy) busy(b,true);
    return b;
  }
  const pending = new WeakMap();
  function busy(b,active) {
    if (active && !pending.has(b)) {
      pending.set(b,b.disabled);
      b.disabled = true;
      attr(b,'aria-busy',true);
    } else if (!active && pending.has(b)) {
      b.disabled = pending.get(b);
      pending.delete(b);
      attr(b,'aria-busy',null);
    }
  }
  function panel(kind = 'plain',title) {
    const p = node('section','cu-panel cu-scroll');
    p.dataset.cuPanel = kind;
    if (title) p.append(node('h2','cu-title',title));
    return p;
  }
  function state(kind,message,retry) {
    const box = node('div','cu-state',message || ({
      loading:copy('Betöltés…','Loading…'),empty:copy('Nincs találat','No results'),
      error:copy('Nem sikerült betölteni.','Could not load.'),
      success:copy('Sikerült!','Success!'),soon:copy('Hamarosan','Coming soon'),
      locked:copy('Még nincs feloldva','Locked')
    })[kind]);
    box.dataset.cuState = kind;
    box.setAttribute('role',kind === 'error' ? 'alert' : 'status');
    if (retry) box.append(button(copy('Újrapróbálás','Retry'),'secondary',{action:retry}));
    return box;
  }
  function badge(count,label,n = node('span','cu-badge'),max = 99) {
    const value = count > max ? max+'+' : format(count);
    if (n.textContent !== value) n.textContent = value;
    if (n.hidden !== !(count > 0)) n.hidden = !(count > 0);
    attr(n,'aria-label',[format(count),label].filter(Boolean).join(' '));
    return n;
  }
  function currency(n,amount,{available,limit,label} = {}) {
    const value = format(amount) + (limit == null ? '' : '/' + format(limit));
    const short = available != null && amount > available;
    attr(n,'data-cu-short',short ? '' : null);
    attr(n,'aria-label',label ? label+' '+value+(short ? copy(', nincs elég',', insufficient funds') : '') : null);
    if (n.textContent === value) return;
    const changed = !!n.textContent;
    n.textContent = value;
    if (changed) animate(n,'value');
  }
  function progress(n,value,max,label) {
    const total = Math.max(1,Number(max)||1);
    const current = Math.min(total,Math.max(0,Number(value)||0));
    n.classList.add('cu-progress');
    attr(n,'role','progressbar');
    attr(n,'aria-label',label);
    attr(n,'aria-valuemin',0);
    attr(n,'aria-valuemax',total);
    attr(n,'aria-valuenow',current);
    const fill = n.firstElementChild || n.appendChild(node('i',''));
    const width = (current / total * 100).toFixed(2) + '%';
    if (n.style.getPropertyValue('--cu-fill') !== width) {
      n.style.setProperty('--cu-fill',width);
      fill.style.width = width;
    }
  }
  // Existing slots keep their sprites, native controls, and item identity.
  function decorateCard(n,item = {}) {
    const rarity = String(item.rarity || 'neutral').toLowerCase().replace(/\+$/,'-plus');
    attr(n,'data-cu-rarity',rarity);
    for (const key of ['locked','equipped','better']) {
      attr(n,'data-cu-'+key,item[key] ? '' : null);
    }
    if (item.selected != null) attr(n,'aria-pressed',!!item.selected);
    if (item.name) {
      const label = [item.name,item.rarity,item.level && 'Lv. '+item.level,
        item.stars && '★ '+item.stars,item.amount != null && '× '+format(item.amount),
        item.equipped && copy('Viselve','Equipped'),item.locked && copy('Zárolva','Locked'),
        item.better && copy('Erősebb','Upgrade')].filter(Boolean).join(', ');
      attr(n,'aria-label',label);
    }
    return n;
  }
  function card(item,tag = 'article') {
    const n = item.action ? button(item.name,'secondary',{action:item.action,selected:item.selected}) : node(tag,'');
    n.className = 'cu-card';
    n.replaceChildren();
    decorateCard(n,item);
    if (item.asset && /^(?:\.\/)?assets\//.test(item.asset)) {
      const icon = node('img','cu-icon');
      icon.src = item.asset;
      icon.alt = '';
      icon.draggable = false;
      n.append(icon);
    } else n.append(node('span','cu-icon',item.glyph || '◇'));
    n.append(node('span','cu-name',item.name));
    const meta = [item.level && 'Lv. '+item.level,item.amount != null && '× '+format(item.amount),
      item.stars && '★'.repeat(Math.min(10,Math.max(0,item.stars)))].filter(Boolean);
    if (meta.length) n.append(node('b','cu-meta',meta.join(' · ')));
    const flags = [item.equipped && '✓',item.locked && '🔒',item.better && '↑'].filter(Boolean);
    if (flags.length) n.append(node('small','cu-flags',flags.join(' ')));
    if (item.description) hint(n,item.description);
    return n;
  }
  let owner, tip, previousDescription;
  function hint(n,text) {
    attr(n,'data-cu-tip',text || null);
    if (text && !n.matches('button,a,input,[tabindex]')) n.tabIndex = 0;
  }
  function hideTip() {
    if (!owner) return;
    attr(owner,'aria-describedby',previousDescription);
    tip.remove();
    owner = null;
  }
  function showTip(n) {
    if (!n || !n.isConnected || !n.dataset.cuTip) return;
    if (owner === n && tip.isConnected && tip.textContent === n.dataset.cuTip) return;
    hideTip();
    owner = n;
    previousDescription = n.getAttribute('aria-describedby');
    tip ||= node('div','cu-tip cu-scroll');
    tip.id = 'cuHint';
    tip.setAttribute('role','tooltip');
    tip.textContent = n.dataset.cuTip;
    attr(n,'aria-describedby',[previousDescription,tip.id].filter(Boolean).join(' '));
    (n.closest('dialog[open]') || document.body).append(tip);
    const r = n.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const clamp = (x,limit) => Math.max(8,Math.min(x,limit-8));
    tip.style.left = clamp((r.left+r.right-w)/2,innerWidth-w)+'px';
    tip.style.top = clamp(r.top >= h+16 ? r.top-h-8 : r.bottom+8,innerHeight-h)+'px';
  }
  const target = e => e.target?.closest?.('[data-cu-tip]');
  document.addEventListener('pointerover',e => {
    if (e.pointerType === 'mouse') showTip(target(e));
  });
  document.addEventListener('pointerout',e => {
    if (owner && e.pointerType === 'mouse' && !owner.contains(e.relatedTarget)) hideTip();
  });
  document.addEventListener('focusin',e => {
    const n=target(e);
    if(n && n.matches(':focus-visible'))showTip(n);
  });
  document.addEventListener('focusout',e => { if (owner?.contains(e.target)) hideTip(); });
  document.addEventListener('pointerdown',e => {
    const n = target(e);
    if (e.pointerType === 'touch' && owner && owner === n) { hideTip(); return; }
    if (owner !== n) hideTip();
    if (e.pointerType === 'touch' && n && !n.closest('button,a,[role=button]')) showTip(n);
  },true);
  document.addEventListener('click',e => {
    if (owner && e.target.closest?.('button,a,[role=button]')) hideTip();
  },true);
  document.addEventListener('scroll',e => { if (owner && e.target !== tip) hideTip(); },true);
  window.addEventListener('resize',hideTip);
  document.addEventListener('visibilitychange',syncMotion);
  syncMotion();

  // Native top layer supplies background inertness and keyboard containment.
  const stack = [];
  function release(entry) {
    const index = stack.indexOf(entry);
    if (index < 0) return;
    const restore = index === stack.length-1;
    stack.splice(index,1);
    entry.dialog.removeEventListener('close',entry.closed);
    entry.dialog.removeEventListener('cancel',entry.cancel);
    if (entry.dialog.contains(owner)) hideTip();
    if (restore && entry.opener?.isConnected && !entry.opener.closest('[inert],[hidden],.hidden')) {
      entry.opener.focus?.({preventScroll:true});
    }
  }
  function close(dialog) {
    const entry = stack.find(x => x.dialog === dialog);
    if (dialog.open) dialog.close();
    if (entry) release(entry);
  }
  function open(dialog,onCancel = () => close(dialog)) {
    if (dialog.open) return;
    hideTip();
    const opener = document.activeElement;
    const entry = {dialog,opener,onCancel};
    entry.closed = () => { if (!dialog.open) release(entry); };
    entry.cancel = e => { e.preventDefault(); if (stack.at(-1) === entry) onCancel(); };
    dialog.showModal();
    if (!dialog.open) return;
    stack.push(entry);
    dialog.addEventListener('close',entry.closed);
    dialog.addEventListener('cancel',entry.cancel);
  }
  window.addEventListener('keydown',e => {
    if (e.key !== 'Escape') return;
    const current = stack.at(-1);
    if (owner && (!owner.isConnected || !tip.isConnected)) hideTip();
    if (!current && !owner) return;
    if (current && (!current.dialog.open || (e.target.closest?.('dialog[open]') && !current.dialog.contains(e.target)))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (owner) hideTip();
    else current.onCancel();
  },true);

  let sequence = 0;
  function popup({kind='info',title,message,rows=[],warning,accept,cancel,blocked=false,id}) {
    const dialog = node('dialog','cu-popup cu-scroll');
    dialog.id = id || 'cuPopup'+(++sequence);
    dialog.dataset.cuPopup = kind;
    if (['danger','error','warning'].includes(kind)) dialog.setAttribute('role','alertdialog');
    const heading = node('h2','cu-title',title || copy('Tájékoztatás','Information'));
    heading.id = dialog.id+'Title';
    dialog.setAttribute('aria-labelledby',heading.id);
    dialog.append(heading);
    if (rows.length) {
      const list = node('ul','cu-scroll');
      if (rows.length > 3) list.tabIndex = 0;
      for (const row of rows) list.append(node('li','',row));
      dialog.append(list);
    }
    const body = node('p','',message);
    body.id = dialog.id+'Body';
    dialog.append(body);
    const note = node('strong','',warning);
    note.id = dialog.id+'Warning';
    if (warning) dialog.append(note);
    attr(dialog,'aria-describedby',body.id+(warning ? ' '+note.id : ''));
    const actions = node('footer','');
    dialog.append(actions);
    return new Promise((resolve,reject) => {
      let done = false;
      const finish = ok => {
        if (done) return;
        done = true;
        close(dialog);
        dialog.remove();
        resolve(ok);
      };
      if (cancel) actions.append(button(cancel,'secondary',{action:() => finish(false)}));
      actions.append(button(accept || copy('Rendben','OK'),kind === 'danger' ? 'danger' : 'primary',
        {action:() => finish(!blocked),disabled:blocked}));
      actions.firstElementChild.autofocus = true;
      document.body.append(dialog);
      dialog.addEventListener('close',() => finish(false),{once:true});
      try { open(dialog,() => finish(false)); }
      catch (error) { dialog.remove(); reject(error); }
    });
  }
  // Display only. The existing upgrade action still owns level gates and spending.
  function arsenalPlan(slot) {
    const save=window.UI?.save, balance=window.CHERRIFT_BALANCE;
    if(!save || !balance?.arsenalCost || !slot)return null;
    const level=Math.max(1,Number(save.arsenal?.slots?.[slot]?.level)||1);
    const cap=balance.arsenal?.maxLevel||30;
    const next=Math.min(level+1,cap);
    const rate=lv=>window.CHERRIFT_V070?.arsenalMultiplier?.({level:lv}) ??
      1+(lv-1)*(balance.arsenal?.levelMultiplier??.025);
    const percent=lv=>Number((rate(lv)*100).toFixed(2))+'%';
    const cost=level<cap?balance.arsenalCost(next):{};
    const materials=save.bag?.materials;
    const rows=[
      ['coins','Coin',save.coins],
      ['scrap','Gear Scrap',materials?.gearScrap],
      ...['copper','iron','steel','silver','royal'].map(key=>[key,window.CHERRIFT_STONE_ART?.label(key)||key,materials?.stones?.[key]])
    ].filter(([key])=>cost[key]>0).map(([key,label,amount])=>{
      const have=Math.floor(Number(amount)||0),need=cost[key];
      return {id:key==='scrap'?'gearScrap':key,label,have,need,missing:Math.max(0,need-have)};
    });
    return {level,next,cap,current:percent(level),projected:percent(next),rows,
      affordable:rows.every(r=>!r.missing)};
  }
  window.CHERRIFT_UI = Object.freeze({arsenalPlan,button,busy,panel,state,badge,format,currency,progress,
    card,decorateCard,hint,hideTip,open,close,popup,animate,motionAllowed});
})();
