/* Rift World Select and Chapter Gallery for the native selector routes.
   The native selector owns content, locks, progression, selection and launch. */
(() => {
  'use strict';
  if (window.CHERRIFT_DESKTOP_WORLD) return;
  const q = (s, r = document) => r?.querySelector(s);
  const qa = (s, r = document) => Array.from(r?.querySelectorAll(s) || []);
  const desktop = () => window.CHERRIFT_DESKTOP_MENU?.isDesktop?.() ??
    (innerWidth >= 821 && !((navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches) && innerHeight <= 600));
  const reduced = () => !!window.UI?.save?.settings?.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const copy = (hu, en) => window.UI?.save?.settings?.language === 'en' ? en : hu;
  const visible = n => !!n && !n.hidden && !n.classList.contains('hidden') && getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden';
  const local = value => window.CHERRIFT_I18N?.translate?.(String(value || ''), copy('hu', 'en')) ?? String(value || '');
  const text = (n, value) => { if (n && n.textContent !== String(value)) n.textContent = value; };
  const source = {
    world: { root: '#worldSelectorV0942', host: '#worldCardV0942', dots: '#worldDotsV0942', index: 'worldIndex', action: '[data-world-start]', back: '[data-world-back]' },
    chapter: { root: '#chapterSelectorV0942', host: '#chapterCardV0942', dots: '#chapterDotsV0942', index: 'chapterIndex', action: '[data-chapter-play]', back: '[data-chapter-back]' }
  };
  const state = { started: false, queued: false, root: null, mode: '', key: '', data: [], selected: 0, rendered: '', motion: '', exit: 0, hover: 0, launch: 0 };
  const animations = new Set();
  const routeNodes = [[35, 82], [68, 64], [34, 52], [66, 37], [38, 27], [73, 17]];
  const riftLock = '<span class="rw-rift-lock" aria-hidden="true"><svg viewBox="0 0 24 28"><path d="M7 12V8a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" stroke-width="2.5"/><rect x="3" y="11" width="18" height="15" rx="3" fill="currentColor"/><circle cx="12" cy="18" r="2" fill="#24182d"/></svg></span>';
  const riftMarkup = '<span class="rw-rift-art"></span><span class="rw-rift-edge"></span><span class="rw-rift-surge"></span>' + riftLock;
  const heroMarkup = `<div class="rg-hero"><div class="rg-hero-opening"><div class="rg-hero-landscape"></div></div>
    <div class="rg-hero-frame"></div><canvas class="rg-hero-effects"></canvas>${riftLock}</div>`;
  const heroAssets = 'assets/ui/world/rift-gallery/';
  const heroFlames = [
    { x: .201, y: .638, size: .197, angle: -38, row: 0 },
    { x: .305, y: .275, size: .154, angle: -18, row: 1 },
    { x: .761, y: .179, size: .181, angle: 28, row: 0 },
    { x: .716, y: .555, size: .155, angle: 57, row: 1 },
    { x: .426, y: .82, size: .147, angle: -54, row: 0 }
  ];
  const heroShards = [
    { x: .17, y: .326, size: .088, angle: -33, row: 3 },
    { x: .393, y: .188, size: .105, angle: 9, row: 4 },
    { x: .807, y: .138, size: .072, angle: 43, row: 4 },
    { x: .844, y: .645, size: .083, angle: 28, row: 3 },
    { x: .245, y: .827, size: .073, angle: 19, row: 4 },
    { x: .619, y: .858, size: .091, angle: -38, row: 3 }
  ];
  const heroGlints = [[.292,.275],[.422,.235],[.759,.167],[.747,.465],[.577,.755],[.339,.83],[.192,.663]];
  let heroAnimation, heroArt;
  const atlasArt = 'assets/ui/world/rift-route/';
  const worldArt = entry => routeNodes[Number(entry.badge) - 1] ? `${atlasArt}world-${Number(entry.badge)}.webp` : entry.art;
  function animate(node, frames, duration = 320) {
    if (!node || reduced()) return;
    const a = node.animate?.(frames, { duration, easing: 'cubic-bezier(.2,.75,.25,1)' });
    if (a) { animations.add(a); a.finished?.catch(() => {}).finally(() => animations.delete(a)); }
  }
  function make(tag, cls, parent) {
    const n = document.createElement(tag); n.className = cls; n.dataset.wgOwned = ''; n.dataset.i18nIgnore = 'true'; parent.append(n); return n;
  }
  function restore() {
    stopHero();
    clearTimeout(state.launch);
    state.exit = 0; state.launch = 0;
    animations.forEach(a => a.cancel()); animations.clear();
    qa('[data-wg-owned]').forEach(n => n.remove());
    document.body.classList.remove('rift-chapter-selector', 'rift-world-selector');
    state.root = null; state.mode = ''; state.key = ''; state.rendered = ''; state.motion = '';
  }
  function nativeDots(root, mode) { return qa(`[data-${mode}-index]`, q(source[mode].dots, root)); }
  function read(root, mode) {
    const active = nativeDots(root, mode).find(dot => dot.classList.contains('active'));
    const data = window.CHERRIFT_WORLD_UI?.galleryEntries?.(mode);
    if (!active || !data?.length) return false;
    state.selected = Number(active.dataset[source[mode].index]);
    state.data = data;
    return true;
  }
  function background(node, art) {
    const image = art ? `url("${art}")` : '';
    if (node.style.backgroundImage !== image) node.style.backgroundImage = image;
  }
  function setQuality(screen) {
    const quality = window.UI?.save?.settings?.effectQuality;
    screen.dataset.quality = ['low', 'medium', 'high'].includes(quality) ? quality : (desktop() ? 'high' : 'low');
  }
  function loadHeroImage(name) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = heroAssets + name;
    });
  }
  function stopHero() {
    if (!heroAnimation) return;
    cancelAnimationFrame(heroAnimation.frame);
    heroAnimation.context?.clearRect(0, 0, heroAnimation.canvas.width, heroAnimation.canvas.height);
    heroAnimation = null;
  }
  function paintHero(context, flow, sprites, time, quality) {
    const { width, height } = context.canvas;
    const low = quality === 'low';
    const high = quality === 'high';
    context.clearRect(0, 0, width, height);
    const step = time * 10;
    const frame = Math.floor(step);
    const blend = step - frame;
    const flowOpacity = low ? .65 : .88;
    context.globalCompositeOperation = 'lighter';
    for (let offset = 0; offset < 2; offset++) {
      const index = (frame + offset) % 20;
      context.globalAlpha = flowOpacity * (offset ? blend : 1 - blend);
      context.drawImage(flow, index % 5 * 352, Math.floor(index / 5) * 200, 352, 200, 0, 0, width, height);
    }
    context.globalCompositeOperation = 'source-over';
    function sprite(row, phase, x, y, size, rotation, alpha, rate) {
      const index = Math.floor(time * rate + phase) % 12;
      const extent = size * height;
      context.save();
      context.globalAlpha = alpha;
      context.translate(x * width, y * height);
      context.rotate(rotation * Math.PI / 180);
      context.drawImage(sprites, index * 96, row * 96, 96, 96, -extent / 2, -extent / 2, extent, extent);
      context.restore();
    }
    for (let i = 0; i < (low ? 3 : heroFlames.length); i++) {
      const { x, y, size, angle, row } = heroFlames[i];
      const breath = Math.sin(time * 2.85 + i * 1.91);
      sprite(row, i * 4, x, y + breath * .007, size * (1 + breath * .12), angle + breath * 7, .76 + breath * .15, 15 + i);
    }
    for (let i = 0; i < (low ? 3 : heroShards.length); i++) {
      const { x, y, size, angle, row } = heroShards[i];
      const drift = time * (.75 + i * .055) + i * 1.38;
      sprite(row, i * 3, x + Math.sin(drift * .8) * .009, y + Math.cos(drift) * .022,
        size, angle + Math.sin(drift) * 12, .83, 6);
    }
    for (let i = 0; i < (low ? 4 : heroGlints.length); i++) {
      const [x, y] = heroGlints[i];
      const glint = Math.max(0, Math.sin(time * (1.28 + i * .06) + i * 1.77)) ** 9;
      sprite(2, i, x, y, .056 + .042 * glint, 14 - 5 * i, .82 * glint, 12);
    }
    if (high) {
      const arc = Math.max(0, Math.cos(time * 1.8)) ** 6;
      sprite(5, 0, .793, .361, .132, 19, .45 * arc, 16);
      sprite(5, 7, .306, .61, .118, -18, .35 * (1 - arc), 13);
    }
    context.globalAlpha = 1;
  }
  function updateHero(screen, locked) {
    const canvas = q('.rg-hero-effects', screen);
    const quality = screen.dataset.quality;
    const enabled = !locked && !document.hidden && !reduced();
    if (enabled && heroAnimation?.canvas === canvas && heroAnimation.quality === quality) return;
    stopHero();
    if (!enabled) return;
    const animation = { canvas, quality, frame: 0, context: null };
    heroAnimation = animation;
    heroArt ??= Promise.all([loadHeroImage('hero-flow.webp'), loadHeroImage('hero-sprites.webp')]).catch(() => {
      heroArt = null;
      return null;
    });
    heroArt.then(images => {
      if (heroAnimation !== animation || !images) return;
      const context = canvas.getContext('2d');
      if (!context) return;
      const width = { low: 448, medium: 640, high: 896 }[quality];
      canvas.width = width;
      canvas.height = Math.round(width * 9 / 16);
      animation.context = context;
      let first, nextPaint = 0;
      const interval = quality === 'low' ? 1000 / 18 : 1000 / 26;
      function frame(now) {
        first ??= now;
        if (now >= nextPaint) {
          paintHero(context, ...images, (now - first) / 1000, quality);
          nextPaint += interval * (Math.floor((now - nextPaint) / interval) + 1);
        }
        animation.frame = requestAnimationFrame(frame);
      }
      animation.frame = requestAnimationFrame(frame);
    });
  }
  function chapterGallery(root) {
    const position = state.data.findIndex(item => item.index === state.selected);
    const entry = state.data[position];
    if (!entry) return;
    let screen = q('.rg-screen', root);
    if (!screen) {
      screen = make('section', 'rg-screen', root);
      screen.setAttribute('aria-labelledby', 'riftGalleryHeading');
      screen.innerHTML = `
        <header class="rg-header"><button class="rg-button rg-back" type="button" data-wg-back data-menu-sound="click"><span></span></button>
          <div><h1 id="riftGalleryHeading"></h1><p class="rg-world"></p></div></header>
        <div class="rg-stage">
          <button class="rg-button rg-arrow" type="button" data-wg-step="-1" data-menu-sound="click">‹</button>
          <button class="rg-rift rg-side" type="button" data-position="previous">${riftMarkup}</button>
          <div class="rg-rift rg-active" aria-hidden="true">${heroMarkup}</div>
          <button class="rg-rift rg-side" type="button" data-position="next">${riftMarkup}</button>
          <button class="rg-button rg-arrow" type="button" data-wg-step="1" data-menu-sound="click">›</button>
        </div>
        <nav class="rg-chapters"></nav>
        <footer class="rg-footer">
          <div class="rg-details" aria-live="polite">
            <div class="rg-title"><h2><span></span><b></b></h2><p class="rg-stars"></p></div>
            <p class="rg-condition"></p><dl class="wg-summary"></dl>
          </div>
          <button class="rg-button rg-play" type="button" data-wg-action data-menu-sound="play"></button>
        </footer>`;
      window.CHERRIFT_WORLD_UI?.bindChapterDrag?.(q('.rg-stage', screen), step => pick(state.selected + step));
    }
    setQuality(screen);
    screen.toggleAttribute('data-reduced-motion', !!window.UI?.save?.settings?.reducedMotion);
    if (state.rendered !== state.key) {
      const strip = q('.rg-chapters', screen);
      const focusedIndex = q('[data-wg-pick]:focus', strip)?.dataset.wgPick;
      const focusedSide = q('.rg-side:focus', screen);
      const focusedCard = focusedSide?.dataset.wgCard;
      const world = local(q('#chapterWorldTitleV0942', root)?.textContent);
      text(q('h1', screen), copy('Rift Galéria', 'Rift Gallery'));
      text(q('.rg-world', screen), world);
      text(q('.rg-back span', screen), copy('Világok', 'Worlds'));
      text(q('.rg-title h2 span', screen), entry.subtitle);
      text(q('.rg-title h2 b', screen), entry.title === entry.subtitle ? '' : local(entry.title));
      const stars = q('.rg-stars', screen);
      text(stars, entry.stars);
      stars.setAttribute('aria-label', entry.starsLabel || entry.stars);
      text(q('.rg-condition', screen), entry.note || '');
      text(q('.rg-play', screen), copy('Fejezet indítása', 'Play Chapter'));
      const summary = q('.wg-summary', screen);
      summary.replaceChildren();
      for (const row of entry.summary.slice(1)) {
        const cell = document.createElement('div');
        const label = document.createElement('dt'), value = document.createElement('dd');
        text(label, row.label);
        text(value, row.value);
        cell.append(label, value);
        summary.append(cell);
      }

      const previous = state.data[position - 1], next = state.data[position + 1];
      for (const [slot, chapter] of [
        [q('[data-position="previous"]', screen), previous],
        [q('.rg-active', screen), entry],
        [q('[data-position="next"]', screen), next]
      ]) {
        slot.hidden = !chapter;
        if (slot.tagName === 'BUTTON') {
          if (chapter) {
            slot.dataset.wgCard = chapter.index;
            slot.setAttribute('aria-label', chapterLabel(chapter));
          } else delete slot.dataset.wgCard;
          slot.dataset.menuSound = 'click';
        }
        slot.dataset.locked = String(!!chapter?.locked);
        background(q('.rg-hero-landscape, .rw-rift-art', slot), chapter && !chapter.locked ? chapter.art : '');
      }
      for (const [direction, chapter, label] of [
        [-1, previous, copy('Előző fejezet', 'Previous chapter')],
        [1, next, copy('Következő fejezet', 'Next chapter')]
      ]) {
        const arrow = q(`[data-wg-step="${direction}"]`, screen);
        arrow.disabled = !chapter;
        arrow.setAttribute('aria-label', label);
      }

      strip.setAttribute('aria-label', copy('Fejezetek', 'Chapters'));
      strip.replaceChildren();
      for (const chapter of state.data) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.wgPick = chapter.index;
        button.dataset.menuSound = 'click';
        button.dataset.locked = String(chapter.locked);
        button.setAttribute('aria-pressed', String(chapter.index === entry.index));
        button.setAttribute('aria-label', chapterLabel(chapter));
        text(button, chapter.badge);
        strip.append(button);
      }
      if (focusedIndex != null || (focusedSide && focusedCard !== focusedSide.dataset.wgCard) ||
          q('.rg-arrow:disabled:focus', screen)) {
        q(`[data-wg-pick="${focusedIndex ?? entry.index}"]`, strip)?.focus({ preventScroll: true });
      }
      const motion = `chapter:${world}:${entry.index}`;
      if (state.motion !== motion) {
        animate(q('.rg-hero-landscape', screen), [{ opacity: .68 }, { opacity: 1 }], 285);
        state.motion = motion;
      }
      state.rendered = state.key;
    }
    updateHero(screen, entry.locked);
    q('[data-wg-action]', screen).disabled = entry.locked || !!q(source.chapter.action, root)?.disabled || !!state.launch || !!state.exit;
  }
  function chapterLabel(entry) {
    const title = entry.title === entry.subtitle ? entry.subtitle : `${entry.subtitle}: ${local(entry.title)}`;
    const status = entry.locked ? copy('zárolva', 'locked') : entry.starsLabel;
    return status ? `${title}, ${status}` : title;
  }
  function worldRoute(root) {
    const entry = state.data.find(item => item.index === state.selected);
    if (!entry) return;
    let screen = q('.rw-screen', root);
    if (!screen) {
      screen = make('section', 'rw-screen', root);
      screen.innerHTML = `
        <aside class="rw-modes"><h2></h2><button class="rw-button rw-mode" type="button" aria-pressed="true"><span class="rw-mode-icon" aria-hidden="true"></span>Rift Explore</button>
          <button class="rw-button rw-coming" type="button" disabled><span aria-hidden="true">&#128274;</span><b></b></button>
          <button class="rw-button rw-back" type="button" data-wg-back></button></aside>
        <section class="rw-map" aria-labelledby="riftWorldHeading"><h1 id="riftWorldHeading"></h1>
          <svg class="rw-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M35 82 C44 72 67 72 68 64 S10 64 34 52 S80 47 66 37 S32 34 38 27 S67 25 73 17" pathLength="100"/>
            <path d="M35 82 C44 72 67 72 68 64 S10 64 34 52 S80 47 66 37 S32 34 38 27 S67 25 73 17" pathLength="100"/>
          </svg><div class="rw-nodes"></div><nav class="rw-extra"></nav></section>
        <section class="rw-details" aria-live="polite"><div class="rw-title"><small></small><h2></h2><p></p></div>
          <div class="rw-preview" aria-hidden="true">${riftMarkup}</div><p class="rw-requirements"></p>
          <button class="rw-button rw-enter" type="button" data-wg-action><b></b></button>
        </section>`;
    }
    setQuality(screen);
    const compact = !desktop();
    screen.classList.toggle('rw-compact', compact);
    const signature = JSON.stringify([state.data, state.selected, copy('hu', 'en')]);
    if (signature !== state.rendered) {
      const nodes = q('.rw-nodes', screen);
      const extra = q('.rw-extra', screen);
      const focused = q('[data-wg-pick]:focus', screen)?.dataset.wgPick;
      text(q('.rw-modes h2', screen), copy('Játékmód', 'Game Mode'));
      text(q('.rw-coming b', screen), copy('Hamarosan…', 'Coming Soon…'));
      text(q('.rw-back', screen), copy('‹ Vissza', '‹ Back'));
      text(q('.rw-map h1', screen), copy('Világválasztó', 'World Select'));
      const roster = JSON.stringify([state.data, copy('hu', 'en')]);
      if (nodes.dataset.roster !== roster) {
        nodes.dataset.roster = roster;
        nodes.replaceChildren(); extra.replaceChildren();
        for (const item of state.data) {
          const node = document.createElement('button');
          const coord = routeNodes[Number(item.badge) - 1];
          node.type = 'button'; node.dataset.wgPick = item.index; node.dataset.menuSound = 'click';
          node.dataset.locked = String(item.locked);
          node.setAttribute('aria-label', `${item.title}, ${item.stars}${item.locked ? copy(', zárolva', ', locked') : ''}`);
          if (coord) {
            node.className = 'rw-node';
            node.style.setProperty('--x', `${coord[0]}%`); node.style.setProperty('--y', `${coord[1]}%`);
            node.style.setProperty('--delay', `${-item.index * 1.3}s`);
            node.style.setProperty('--hue', `${Number(item.badge) === 2 ? -35 : 0}deg`);
            node.innerHTML = `<span class="rw-node-visual" aria-hidden="true">${riftMarkup}</span><b></b>`;
            text(q('b', node), String(item.badge).padStart(2, '0'));
            if (!item.locked) background(q('.rw-rift-art', node), worldArt(item));
            nodes.append(node);
          } else {
            node.className = 'rw-button'; text(node, item.title); extra.append(node);
          }
        }
      }
      for (const button of qa('[data-wg-pick]', screen)) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.wgPick) === state.selected));
      }
      if (focused != null) q(`[data-wg-pick="${focused}"]`, screen)?.focus({ preventScroll: true });
      text(q('.rw-title small', screen), entry.subtitle);
      text(q('.rw-title h2', screen), entry.title);
      text(q('.rw-title p', screen), entry.stars);
      text(q('.rw-requirements', screen), entry.locked ? entry.note || copy('Zárolva', 'Locked') : '');
      const preview = q('.rw-preview', screen);
      preview.dataset.locked = String(entry.locked);
      background(q('.rw-rift-art', preview), entry.locked ? '' : worldArt(entry));
      if (state.motion !== `world:${entry.index}`) {
        animate(preview, [{ opacity: .35 }, { opacity: 1 }], 240);
        state.motion = `world:${entry.index}`;
      }
      state.rendered = signature;
    }
    const action = q('[data-wg-action]', screen);
    const training = entry.badge === 'T';
    action.disabled = !!q(source.world.action, root)?.disabled || entry.locked || !!state.launch || !!state.exit;
    action.dataset.menuSound = training ? 'play' : 'click';
    text(q('b', action), entry.locked ? copy('Zárolva', 'Locked') : training ? 'PLAY' : copy('Fejezetek', 'View Chapters'));
  }
  function signature(root, mode) {
    // Native localization changes text after rendering. Keep that work out of the
    // snapshot key so our temporary carousel reads cannot feed a translation loop.
    return JSON.stringify([mode, window.UI?.save?.settings?.language, window.UI?.save?.stageStars, window.UI?.save?.stageStats,
      window.UI?.save?.firstClearClaimed, window.UI?.save?.account?.level, q('#chapterWorldTitleV0942', root)?.textContent,
      nativeDots(root, mode).map(n => [n.dataset[source[mode].index], n.classList.contains('active'), n.classList.contains('locked')]),
      q(source[mode].action, root)?.disabled, q('.selector-card-v0942', q(source[mode].host, root))?.style.backgroundImage]);
  }
  function sync() {
    const mode = ['chapter', 'world'].find(m => visible(q(source[m].root)));
    if (!mode || document.body.classList.contains('is-playing') || document.body.classList.contains('is-loading-stage')) { if (state.root) restore(); return; }
    const root = q(source[mode].root);
    if (root !== state.root) { if (state.root) restore(); state.root = root; state.mode = mode; }
    const key = signature(root, mode);
    if (key !== state.key) { if (!read(root, mode)) return; state.key = signature(root, mode); }
    if (mode === 'world') { document.body.classList.add('rift-world-selector'); worldRoute(root); }
    else { document.body.classList.add('rift-chapter-selector'); chapterGallery(root); }
  }
  function schedule(){ if (state.queued) return; state.queued = true; queueMicrotask(() => { state.queued = false; sync(); }); }
  function pick(index) {
    if (!state.root || state.exit || state.launch) return;
    const target = nativeDots(state.root, state.mode).find(n => Number(n.dataset[source[state.mode].index]) === index);
    target?.click(); sync();
  }
  function back() {
    if (!state.root || state.exit || state.launch) return;
    const root = state.root, mode = state.mode;
    if (!visible(root)) return;
    state.exit=1;try {
      q(source[mode].back, root)?.click();
    } finally { state.exit=0; }
    sync(); window.CHERRIFT_DESKTOP_MENU?.sync?.();
  }
  function start(){
    if (state.started || !q('#app')) return; state.started = true;
    new MutationObserver(records => { if (records.some(r => r.target === q('#app') || r.target.closest?.('#worldSelectorV0942, #chapterSelectorV0942') && !r.target.closest?.('[data-wg-owned]'))) schedule(); }).observe(q('#app'), { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled'] });
    sync();
  }
  document.addEventListener('click', event => {
    if (!state.root) return;
    const b = event.target.closest('button'); if (!b || b.disabled || !b.closest('[data-wg-owned]')) return;
    if (b.hasAttribute('data-wg-card')) pick(Number(b.dataset.wgCard));
    else if (b.hasAttribute('data-wg-pick')) pick(Number(b.dataset.wgPick));
    else if (b.hasAttribute('data-wg-step')) pick(state.selected + Number(b.dataset.wgStep));
    else if (b.hasAttribute('data-wg-back')) back();
    else if (b.hasAttribute('data-wg-action')) {
      if (state.launch || state.exit) return;
      const native = q(source[state.mode].action, state.root); if (!native || native.disabled) return;
      // Only debounce the presentation; the native online start path owns its async guard.
      state.launch = setTimeout(() => { state.launch = 0; schedule(); }, 900); b.disabled = true;
      native.click(); sync();
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (!state.root || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (qa('[role=dialog][aria-modal=true],dialog[open],.v082-modal,.prebeta-frame-modal').some(visible)) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); back(); return; }
    const target = event.target.closest?.('[data-wg-card],[data-wg-pick],[data-wg-step]');
    if (!target) return;
    let index = state.mode === 'chapter' ? state.selected : Number(target.dataset.wgPick);
    if (event.key === 'ArrowRight') index++;
    else if (event.key === 'ArrowLeft') index--;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = state.data.length - 1;
    else return;
    event.preventDefault();
    index = Math.max(0, Math.min(state.data.length - 1, index));
    pick(index);
    q(`[data-wg-pick="${index}"]`, state.root)?.focus({ preventScroll: true });
  }, true);
  document.addEventListener('pointerover', event => {
    if (!state.root) return; const b = event.target.closest('[data-wg-owned] button');
    if (b && !b.disabled && !b.contains(event.relatedTarget) && performance.now() - state.hover > 100) { state.hover = performance.now(); if(!window.CHERRIFT_MENU_AUDIO)window.CHERRIFT_V060?.playClickSound?.(); }
  }, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', schedule);
  for (const e of ['cherrift:savechange', 'cherrift:languagechange', 'cherrift:graphicschange']) window.addEventListener(e, schedule);
  document.addEventListener('change', event => { if (event.target.id === 'effectQualityV085') schedule(); });
  window.addEventListener('cherrift:layoutchange',()=>{start();sync();});window.addEventListener('cherrift:runtime-clean-ready', start, { once: true });
  window.CHERRIFT_DESKTOP_WORLD = Object.freeze({ sync, isDesktop: desktop });
})();
