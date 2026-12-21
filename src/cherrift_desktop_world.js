/* Rift World Select and Chapter Gallery. The game controller owns selection,
   progression and stage launch. */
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
    world: { root: '#worldSelectorV0942', dots: '#worldDotsV0942', action: '[data-world-start]', back: '[data-world-back]' },
    chapter: { root: '#chapterSelectorV0942' }
  };
  const state = { started: false, queued: false, root: null, mode: '', key: '', data: [], selected: 0, rendered: '', motion: '', exit: 0, hover: 0, launch: 0 };
  const animations = new Set();
  const routeNodes = [[35, 82], [68, 64], [34, 52], [66, 37], [38, 27], [73, 17]];
  const riftLock = '<span class="rw-rift-lock" aria-hidden="true"><svg viewBox="0 0 24 28"><path d="M7 12V8a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" stroke-width="2.5"/><rect x="3" y="11" width="18" height="15" rx="3" fill="currentColor"/><circle cx="12" cy="18" r="2" fill="#24182d"/></svg></span>';
  // All map markers, previews and gallery slots use the same authored gate.
  function riftMarkup() {
    return `<span class="rg-hero"><span class="rg-hero-opening"><span class="rg-hero-landscape"></span></span>
      <span class="rg-hero-frame"></span><canvas class="rg-hero-effects" aria-hidden="true"></canvas>${riftLock}</span>`;
  }
  function configureRift(slot, entry, mode) {
    const tier = Math.max(1, Number(entry?.badge) || 1);
    const strength = Math.min(1, (tier - 1) / (mode === 'world' ? 5 : 4));
    slot.dataset.riftTier = String(tier);
    slot.dataset.riftStrength = String(strength);
    slot.dataset.locked = String(!!entry?.locked);
    background(q('.rg-hero-landscape', slot), entry && !entry.locked ? (mode === 'world' ? worldArt(entry) : entry.art) : '');
  }
  const heroAssets = 'assets/ui/world/rift-gallery/';
  const heroFlames = [
    { x: .201, y: .638, size: .197, angle: -38, row: 0 },
    { x: .305, y: .275, size: .154, angle: -18, row: 1 },
    { x: .761, y: .179, size: .181, angle: 28, row: 0 },
    { x: .716, y: .555, size: .155, angle: 57, row: 1 },
    { x: .426, y: .82, size: .147, angle: -54, row: 0 },
    { x: .427, y: .221, size: .146, angle: -6, row: 1 },
    { x: .779, y: .386, size: .184, angle: 42, row: 0 },
    { x: .576, y: .745, size: .152, angle: 62, row: 1 },
    { x: .239, y: .467, size: .163, angle: -45, row: 0 }
  ];
  const heroShards = [
    { x: .17, y: .326, size: .088, angle: -33, row: 3 },
    { x: .393, y: .188, size: .105, angle: 9, row: 4 },
    { x: .807, y: .138, size: .072, angle: 43, row: 4 },
    { x: .844, y: .645, size: .083, angle: 28, row: 3 },
    { x: .245, y: .827, size: .073, angle: 19, row: 4 },
    { x: .619, y: .858, size: .091, angle: -38, row: 3 },
    { x: .129, y: .517, size: .061, angle: -21, row: 4 },
    { x: .537, y: .139, size: .078, angle: 26, row: 3 },
    { x: .871, y: .287, size: .082, angle: 57, row: 4 },
    { x: .739, y: .805, size: .074, angle: 12, row: 3 },
    { x: .358, y: .901, size: .066, angle: -23, row: 4 }
  ];
  const heroGlints = [[.292,.275],[.422,.235],[.759,.167],[.747,.465],[.577,.755],[.339,.83],[.192,.663],[.239,.467],[.779,.386],[.426,.82],[.576,.745],[.427,.221]];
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
  function worldDots(root) { return qa('[data-world-index]', q(source.world.dots, root)); }
  function read(root, mode) {
    const index = mode === 'chapter'
      ? window.CHERRIFT_WORLD_UI?.chapterSelection?.().index
      : Number(worldDots(root).find(dot => dot.classList.contains('active'))?.dataset.worldIndex);
    const data = window.CHERRIFT_WORLD_UI?.galleryEntries?.(mode);
    if (!Number.isInteger(index) || !data?.length) return false;
    state.selected = index;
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
    for (const target of heroAnimation.targets) {
      target.context?.clearRect(0, 0, target.canvas.width, target.canvas.height);
    }
    heroAnimation = null;
  }
  // The atlas is shared; a single RAF services every visible gate. Small map
  // markers use smaller buffers and lower FPS, independent of their tier.
  function paintHero(context, flow, sprites, time, quality, strength, locked, compact) {
    const { width, height } = context.canvas;
    const low = quality === 'low';
    const high = quality === 'high';
    const energy = locked ? .30 : 1;
    const scale = .82 + strength * .48;
    const count = (min, max, length) => Math.min(length, Math.round(min + (max - min) * strength));
    context.clearRect(0, 0, width, height);
    const step = time * (8 + 5 * strength) * (locked ? .65 : 1);
    const frame = Math.floor(step);
    const blend = step - frame;
    const flowOpacity = (.48 + .50 * strength) * energy;
    context.globalCompositeOperation = 'lighter';
    for (let offset = 0; offset < 2; offset++) {
      const index = (frame + offset) % 20;
      context.globalAlpha = flowOpacity * (offset ? blend : 1 - blend);
      context.drawImage(flow, index % 5 * 352, Math.floor(index / 5) * 200, 352, 200, 0, 0, width, height);
    }
    // A second soft pulse of the painted energy, not a procedural line effect.
    if (!low && !compact && strength > .45 && !locked) {
      const index = (frame + 8) % 20;
      context.globalAlpha = strength * (.16 + .14 * Math.sin(time * 2.4) ** 2);
      context.drawImage(flow, index % 5 * 352, Math.floor(index / 5) * 200, 352, 200, 0, 0, width, height);
    }
    context.globalCompositeOperation = 'source-over';
    function sprite(row, phase, x, y, size, rotation, alpha, rate) {
      const index = Math.floor(time * rate + phase) % 12;
      const extent = size * height;
      context.save();
      context.globalAlpha = Math.min(1, alpha * energy);
      context.translate(x * width, y * height);
      context.rotate(rotation * Math.PI / 180);
      context.drawImage(sprites, index * 96, row * 96, 96, 96, -extent / 2, -extent / 2, extent, extent);
      context.restore();
    }
    const flames = count(2, low ? 5 : compact ? 7 : 9, heroFlames.length);
    const shards = count(2, low ? 5 : compact ? 8 : 11, heroShards.length);
    const glints = count(3, low ? 6 : compact ? 9 : 12, heroGlints.length);
    for (let i = 0; i < flames; i++) {
      const { x, y, size, angle, row } = heroFlames[i];
      const breath = Math.sin(time * (2.5 + strength) + i * 1.91);
      sprite(row, i * 4, x, y + breath * .007, size * scale * (1 + breath * .14),
        angle + breath * 8, .70 + .20 * strength + breath * .09, 13 + i * .45);
    }
    for (let i = 0; i < shards; i++) {
      const { x, y, size, angle, row } = heroShards[i];
      const drift = time * (.75 + i * .055) + i * 1.38;
      sprite(row, i * 3, x + Math.sin(drift * .8) * .013, y + Math.cos(drift) * (.018 + .012 * strength),
        size * scale, angle + Math.sin(drift) * 14, .78 + .20 * strength, 6);
    }
    for (let i = 0; i < glints; i++) {
      const [x, y] = heroGlints[i];
      const glint = Math.max(0, Math.sin(time * (1.28 + i * .06 + .50 * strength) + i * 1.77)) ** (7 - 2 * strength);
      if (glint > .025) sprite(2, i, x, y, (.06 + .055 * glint) * scale, 14 - 5 * i, glint, 12);
    }
    const arcPoints = [[.793,.361,19],[.306,.61,-18],[.43,.24,-28],[.58,.75,55]];
    const arcs = count(1, low ? 2 : high ? 4 : 3, arcPoints.length);
    for (let i = 0; i < arcs; i++) {
      const [x,y,angle] = arcPoints[i];
      const arc = Math.max(0, Math.cos(time * (1.6 + strength) + i * 1.7)) ** 4;
      if (arc > .03) sprite(5, i * 3, x, y, (.13 + .09 * strength) * scale, angle, arc * (.40 + .60 * strength), 14);
    }
    context.globalAlpha = 1;
  }
  // Cinematic Void is a background, not another gate. It borrows the
  // authored shard, flare and flow atlas frames, with a much slower tempo.
  const voidSeeds = Array.from({length:28}, (_, i) => {
    const seed = n => ((Math.sin((i + 1) * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;
    return {x:seed(1),y:seed(2),depth:seed(3),phase:seed(4),angle:seed(5)*360};
  });
  function voidProfile(screen, quality) {
    const compact = !desktop() || navigator.maxTouchPoints > 0;
    const edge = (compact ? {low:320,medium:480,high:640} : {low:480,medium:720,high:960})[quality];
    const aspect = Math.max(.35, Math.min(3, (screen.clientWidth || innerWidth || 1) / (screen.clientHeight || innerHeight || 1)));
    const width = Math.max(1, Math.round(edge * Math.min(1,aspect)));
    const height = Math.max(1, Math.round(edge * Math.min(1,1/aspect)));
    const count = (compact ? {low:6,medium:10,high:15} : {low:8,medium:16,high:24})[quality];
    const fps = (compact ? {low:10,medium:14,high:18} : {low:15,medium:20,high:24})[quality];
    return {width,height,count,fps,quality,key:[width,height,count,fps].join(':')};
  }
  function paintVoid(context, flow, sprites, time, profile) {
    const {width:w,height:h} = context.canvas;
    const unit = Math.min(w,h);
    const low = profile.quality === 'low';
    context.clearRect(0,0,w,h);
    context.globalCompositeOperation = 'source-over';
    function sprite(row, frame, x, y, size, angle, alpha, stretch=1) {
      if (alpha <= .008) return;
      context.save();
      context.globalAlpha = Math.min(.72,alpha);
      context.translate(x*w,y*h);
      context.rotate(angle);
      context.drawImage(sprites, ((frame%12+12)%12)*96,row*96,96,96,
        -size*stretch/2,-size/2,size*stretch,size);
      context.restore();
    }
    const wrap = v => ((v % 1) + 1) % 1;
    for (let i=0;i<profile.count;i++) {
      const p=voidSeeds[i];
      const z=.2+.8*p.depth;
      const drift=time*(.006+.012*z);
      const x=wrap(p.x+drift+.025*Math.sin(time*.19+p.phase*6.28));
      const y=wrap(p.y-drift*.7+.035*Math.cos(time*.15+p.angle));
      const fade=Math.min(1,x*15,(1-x)*15,y*15,(1-y)*15);
      // Three depth bands; tiny distant sparks and slowly rotating shards.
      const size=unit*(.018+.056*z*z);
      const alpha=(.19+.30*z)*fade*(.78+.22*Math.sin(time*.8+p.angle));
      const angle=p.angle*Math.PI/180 + time*(i%2?.055:-.035);
      sprite(i%4===0?2:3+i%2,Math.floor(time*(i%4===0?6:3)+i*3),
        x,y,size,angle,alpha);
    }
    // Distant energy currents use the original flow flipbook, enlarged and
    // partially off-screen so no second full portal silhouette is formed.
    context.globalCompositeOperation = 'lighter';
    const currents = low ? 1 : 2;
    for(let i=0;i<currents;i++) {
      const phase=time*.68+i*4.2;
      const frame=Math.floor(phase*7)%20;
      const alpha=(.05+.075*Math.sin(phase*.35)**2)*(low?.7:1);
      const extent=unit*(1.5+i*.35);
      context.save();
      context.globalAlpha=alpha;
      context.translate(w*(i===0?-.10:.99),h*(i===0?.34:.66));
      context.rotate((i===0?-.55:.8)+.09*Math.sin(phase*.4));
      context.drawImage(flow,frame%5*352,Math.floor(frame/5)*200,352,200,
        -extent/2,-extent*.28,extent,extent*.56);
      context.restore();
    }
    // A soft cinematic surge crosses the outer Void every ~13 seconds.
    // Long smooth envelopes avoid sudden full-screen flashes.
    const surge=wrap(time/13.7+.17);
    const envelope=Math.sin(Math.PI*Math.min(1,surge/.24))**2;
    if(surge<.24) {
      const progress=surge/.24;
      const lane=Math.floor((time/13.7+.17))%2===0;
      const x=lane?.09+progress*.18:.91-progress*.18;
      const y=lane?.74-progress*.43:.26+progress*.43;
      sprite(5,Math.floor(time*10),x,y,unit*.31,lane?-.65:.65,envelope*(low?.16:.36),2.6);
      if(!low) sprite(2,Math.floor(time*8),x,y,unit*.17,0,envelope*.32);
    }
    context.globalAlpha=1;
    context.globalCompositeOperation='source-over';
  }
  function updateHero(screen) {
    const quality = screen.dataset.quality;
    const enabled = !document.hidden && !reduced();
    const canvases = enabled ? qa('.rg-hero-effects', screen).filter(canvas => {
      const slot = canvas.closest('[data-rift-tier]');
      return slot && !slot.classList.contains('rg-side') && visible(slot);
    }) : [];
    const voidCanvas = enabled ? q('.rg-void-canvas', screen) : null;
    const profile = voidCanvas ? voidProfile(screen, quality) : null;
    if (voidCanvas) canvases.unshift(voidCanvas);
    if (heroAnimation?.quality === quality &&
        heroAnimation.voidKey === (profile?.key || '') &&
        heroAnimation.targets.length === canvases.length &&
        heroAnimation.targets.every((target, i) => target.canvas === canvases[i])) return;
    stopHero();
    if (!canvases.length) return;
    const animation = { quality, voidKey: profile?.key || '', frame: 0, targets: canvases.map(canvas => {
      if (canvas === voidCanvas) {
        canvas.width = profile.width; canvas.height = profile.height;
        return {canvas,profile,context:null,nextPaint:0};
      }
      const slot = canvas.closest('[data-rift-tier]');
      const compact = slot.matches('.rw-node,.rg-side');
      const width = (compact ? { low: 160, medium: 224, high: 352 } : { low: 448, medium: 640, high: 896 })[quality];
      canvas.width = width;
      canvas.height = Math.round(width * 9 / 16);
      return { canvas, slot, compact, context: null, nextPaint: 0 };
    }) };
    heroAnimation = animation;
    heroArt ??= Promise.all([loadHeroImage('hero-flow.webp'), loadHeroImage('hero-sprites.webp')]).catch(() => {
      heroArt = null;
      return null;
    });
    heroArt.then(images => {
      if (heroAnimation !== animation) return;
      if (!images) { heroAnimation = null; return; }
      for (const target of animation.targets) target.context = target.canvas.getContext('2d');
      let first;
      function frame(now) {
        if (heroAnimation !== animation) return;
        first ??= now;
        for (let i = 0; i < animation.targets.length; i++) {
          const target = animation.targets[i];
          if (!target.context || !target.canvas.isConnected || target.canvas.closest('[hidden]') || now < target.nextPaint) continue;
          if (target.profile) {
            paintVoid(target.context,...images,now/1000,target.profile);
            target.nextPaint=now+1000/target.profile.fps;
            continue;
          }
          const selected = target.slot.getAttribute('aria-pressed') === 'true';
          const fps = target.compact ? (quality === 'low' ? (selected ? 18 : 10) : selected ? 26 : 18) : quality === 'low' ? 18 : 30;
          paintHero(target.context, ...images, (now - first) / 1000 + (i - (profile ? 1 : 0)) * 1.37, quality,
            Number(target.slot.dataset.riftStrength) || 0, target.slot.dataset.locked === 'true', target.compact);
          target.nextPaint = now + 1000 / fps;
        }
        animation.frame = requestAnimationFrame(frame);
      }
      animation.frame = requestAnimationFrame(frame);
    });
  }
  // Preserve native reward amounts and use a separate icon for each item.
  function renderChapterSummary(summary, rows) {
    const kinds = new Set(['objective','reward','first','energy','power']);
    const fallback = {'CÉL':'objective','OBJECTIVE':'objective','JUTALOM':'reward','REWARD':'reward',
      'ELSŐ JUTALOM':'first','FIRST REWARD':'first','ENERGY':'energy','ENERGIA':'energy','AJÁNLOTT':'power','RECOMMENDED':'power'};
    const icons = new Set(['coin','gem','common','rare','epic','claimed','objective','energy','power']);
    const makeGroup = cls => { const group = document.createElement('dl'); group.className = cls; return group; };
    const objective = makeGroup('rg-stat-group rg-objective');
    const rewards = makeGroup('rg-stat-group rg-rewards');
    const requirements = makeGroup('rg-stat-group rg-requirements');
    summary.replaceChildren();
    for (const row of rows || []) {
      const kind = kinds.has(row.kind) ? row.kind : fallback[row.label] || 'other';
      const cell = document.createElement('div');
      cell.className = 'rg-stat'; cell.dataset.summaryKind = kind;
      const label = document.createElement('dt'), value = document.createElement('dd');
      text(label, row.label);
      const parts = Array.isArray(row.parts) ? row.parts : [{kind:kind === 'reward' || kind === 'first' ? (/Coin/i.test(row.value) ? 'coin' : '') : kind,text:row.value}];
      if (!parts.length) text(value, row.value);
      for (const part of parts) {
        const item = document.createElement('span'); item.className = 'rg-stat-item';
        if (icons.has(part.kind)) {
          const icon = document.createElement('span');
          icon.className = 'rg-stat-icon'; icon.dataset.icon = part.kind; icon.setAttribute('aria-hidden','true');
          item.append(icon);
        }
        const amount = document.createElement('span'); text(amount, part.text);
        item.append(amount); value.append(item);
      }
      cell.append(label,value);
      (kind === 'reward' || kind === 'first' ? rewards : kind === 'objective' ? objective : requirements).append(cell);
    }
    for (const group of [objective,rewards,requirements]) if (group.children.length) summary.append(group);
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
        <svg aria-hidden="true" width="0" height="0" style="position:absolute">
          <filter id="rg-chapter-detail" color-interpolation-filters="sRGB" x="0%" y="0%" width="100%" height="100%">
            <feConvolveMatrix order="3" kernelMatrix="0 -0.22 0 -0.22 1.88 -0.22 0 -0.22 0" divisor="1" preserveAlpha="true"/>
          </filter>
        </svg>
        <div class="rg-void-scene" aria-hidden="true">
          <div class="rg-void-drift"></div><div class="rg-void-mist"></div><div class="rg-void-pulse"></div>
          <canvas class="rg-void-canvas"></canvas><div class="rg-void-vignette"></div>
        </div>
        <header class="rg-header"><button class="rg-button rg-back" type="button" data-wg-back data-menu-sound="click"><span></span></button>
          <div><h1 id="riftGalleryHeading"></h1><p class="rg-world"></p></div></header>
        <div class="rg-stage">
          <button class="rg-button rg-arrow" type="button" data-wg-step="-1" data-menu-sound="click">‹</button>
          <button class="rg-rift rg-side" type="button" data-position="previous">${riftMarkup()}</button>
          <div class="rg-rift rg-active" aria-hidden="true">${riftMarkup()}</div>
          <button class="rg-rift rg-side" type="button" data-position="next">${riftMarkup()}</button>
          <button class="rg-button rg-arrow" type="button" data-wg-step="1" data-menu-sound="click">›</button>
        </div>
        <nav class="rg-chapters"></nav>
        <footer class="rg-footer">
          <div class="rg-details" aria-live="polite">
            <div class="rg-title"><h2></h2><p class="rg-stars"></p><p class="rg-condition"></p></div>
            <div class="wg-summary"></div>
          </div>
          <button class="rg-button rg-play" type="button" data-wg-action data-menu-sound="play"></button>
        </footer>`;
      window.CHERRIFT_WORLD_UI?.bindChapterDrag?.(q('.rg-stage', screen), step => pick(state.selected + step));
    }
    setQuality(screen);
    screen.toggleAttribute('data-reduced-motion', !!window.UI?.save?.settings?.reducedMotion);
    screen.toggleAttribute('data-void-paused', document.hidden || reduced());
    screen.toggleAttribute('data-void-compact', !desktop() || navigator.maxTouchPoints > 0);
    if (state.rendered !== state.key) {
      const strip = q('.rg-chapters', screen);
      const focusedIndex = q('[data-wg-pick]:focus', strip)?.dataset.wgPick;
      const focusedSide = q('.rg-side:focus', screen);
      const focusedCard = focusedSide?.dataset.wgCard;
      const world = local(window.CHERRIFT_WORLD_UI.chapterSelection().title);
      text(q('h1', screen), copy('Rift Galéria', 'Rift Gallery'));
      text(q('.rg-world', screen), world);
      text(q('.rg-back span', screen), copy('Vissza', 'Back'));
      text(q('.rg-title h2', screen), entry.subtitle);
      const stars = q('.rg-stars', screen);
      text(stars, entry.stars);
      stars.setAttribute('aria-label', entry.starsLabel || entry.stars);
      text(q('.rg-condition', screen), entry.note || '');
      text(q('.rg-play', screen), copy('Fejezet indítása', 'Play Chapter'));
      renderChapterSummary(q('.wg-summary', screen), entry.summary);

      const center = q('.rg-active', screen);
      const oldIndex = Number(center.dataset.chapter);
      const switching = Number.isFinite(oldIndex) && oldIndex !== entry.index;
      const landscape = q('.rg-hero-landscape', center);
      const oldArt = landscape.style.backgroundImage;
      center.dataset.chapter = entry.index;
      const previous = state.data[position - 1], next = state.data[position + 1];
      q('.rg-active', screen).toggleAttribute('data-compact-art', !!entry.compactArt && !entry.locked);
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
        configureRift(slot, chapter, 'chapter');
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
        const hero = q('.rg-hero', center);
        const direction = entry.index > oldIndex ? 1 : -1;
        const closed = 'rotate(-34deg) scaleY(.055) rotate(34deg)';
        // Only cancel gallery transitions. A rapid reversal must leave the latest art visible.
        for (const slot of qa('.rg-rift .rg-hero', screen)) {
          for (const a of slot.getAnimations?.() || []) if (animations.has(a)) a.cancel();
        }
        q('.rg-outgoing', center)?.remove();
        if (switching && !reduced() && oldArt && !entry.locked) {
          const outgoing = landscape.cloneNode(false);
          outgoing.classList.add('rg-outgoing');
          outgoing.style.backgroundImage = oldArt;
          landscape.after(outgoing);
          const fade = outgoing.animate?.([{opacity:1},{opacity:0}], 112);
          if (fade) fade.finished.then(() => outgoing.remove(), () => outgoing.remove());
          else outgoing.remove();
        }
        animate(hero, [
          { transform: switching ? 'none' : closed },
          { transform: 'translateX(' + (-direction * 5) + '%) ' + closed, offset:.22 },
          { transform: 'translateX(' + (direction * 7) + '%) ' + closed, offset:.35 },
          { transform:'none' }
        ], 500);
        if (switching) for (const side of qa('.rg-side .rg-hero', screen)) {
          animate(side, [{ transform:'translateX(' + (direction * 24) + '%)', opacity:.35 },
            { transform:'none', opacity:1 }], 420);
        }
        state.motion = motion;
      }
      state.rendered = state.key;
    }
    updateHero(screen);
    q('[data-wg-action]', screen).disabled = entry.locked || !!state.launch || !!state.exit;
  }
  function chapterLabel(entry) {
    const title = entry.subtitle;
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
        <aside class="rw-modes"><h2></h2><button class="rw-button rw-test" type="button" data-menu-sound="click" aria-pressed="false" hidden></button>
          <button class="rw-button rw-mode" type="button" data-wg-explore data-menu-sound="click" aria-pressed="true">Rift Explore</button>
          <button class="rw-button rw-coming" type="button" disabled><span aria-hidden="true">&#128274;</span><b></b></button>
          <button class="rw-button rw-back" type="button" data-wg-back></button></aside>
        <section class="rw-map"><div class="rw-map-scroll" tabindex="0"><div class="rw-map-content">
          <svg class="rw-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M35 82 C44 72 67 72 68 64 S10 64 34 52 S80 47 66 37 S32 34 38 27 S67 25 73 17" pathLength="100"/>
            <path d="M35 82 C44 72 67 72 68 64 S10 64 34 52 S80 47 66 37 S32 34 38 27 S67 25 73 17" pathLength="100"/>
          </svg><div class="rw-nodes"></div><nav class="rw-extra"></nav></div></div></section>
        <section class="rw-details" aria-live="polite"><div class="rw-title"><small></small><h2></h2><p></p></div>
          <div class="rw-preview" aria-hidden="true">${riftMarkup()}<div class="rw-test-art" hidden></div></div><p class="rw-requirements"></p>
          <button class="rw-button rw-enter" type="button" data-wg-action><b></b></button>
        </section>`;
    }
    setQuality(screen);
    const compact = !desktop();
    screen.classList.toggle('rw-compact', compact);
    screen.toggleAttribute('data-reduced-motion', !!window.UI?.save?.settings?.reducedMotion);
    const signature = JSON.stringify([state.data, state.selected, copy('hu', 'en')]);
    if (signature !== state.rendered) {
      const nodes = q('.rw-nodes', screen);
      const extra = q('.rw-extra', screen);
      const focused = q('[data-wg-pick]:focus', screen)?.dataset.wgPick;
      text(q('.rw-modes h2', screen), copy('Játékmód', 'Game Mode'));
      text(q('.rw-coming b', screen), copy('Hamarosan…', 'Coming Soon…'));
      const backButton = q('.rw-back', screen);
      text(backButton, copy('Vissza', 'Back'));
      backButton.setAttribute('aria-label', copy('Vissza', 'Back'));
      q('.rw-map-scroll', screen).setAttribute('aria-label', copy('Világtérkép', 'World map'));
      const trainingEntry = state.data.find(item => item.badge === 'T');
      const testButton = q('.rw-test', screen);
      testButton.hidden = !trainingEntry;
      text(testButton, copy('Teszt', 'Test'));
      if (trainingEntry) {
        testButton.dataset.wgPick = trainingEntry.index;
        testButton.disabled = !!trainingEntry.locked;
      } else {
        delete testButton.dataset.wgPick;
        testButton.setAttribute('aria-pressed', 'false');
      }
      const training = entry.badge === 'T';
      const exploreButton = q('.rw-mode', screen);
      exploreButton.setAttribute('aria-pressed', String(!training));
      exploreButton.disabled = !state.data.some(item => item.badge !== 'T');
      if (!training) screen.dataset.lastExplore = String(entry.badge);
      const roster = JSON.stringify([state.data, copy('hu', 'en')]);
      if (nodes.dataset.roster !== roster) {
        nodes.dataset.roster = roster;
        nodes.replaceChildren(); extra.replaceChildren();
        for (const item of state.data) {
          if (item.badge === 'T') continue;
          const node = document.createElement('button');
          const coord = routeNodes[Number(item.badge) - 1];
          node.type = 'button'; node.dataset.wgPick = item.index; node.dataset.menuSound = 'click';
          node.dataset.locked = String(item.locked);
          node.setAttribute('aria-label', `${item.title}, ${item.stars}${item.locked ? copy(', zárolva', ', locked') : ''}`);
          if (coord) {
            node.className = 'rw-node';
            node.style.setProperty('--x', `${coord[0]}%`); node.style.setProperty('--y', `${coord[1]}%`);
            node.style.setProperty('--hue', `${Number(item.badge) === 2 ? -35 : 0}deg`);
            node.innerHTML = `<span class="rw-node-visual" aria-hidden="true">${riftMarkup()}</span><b></b>`;
            text(q('b', node), String(item.badge).padStart(2, '0'));
            configureRift(node, item, 'world');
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
      text(q('.rw-title small', screen), training ? copy('Teszt pálya', 'Test stage') : entry.subtitle);
      text(q('.rw-title h2', screen), training ? copy('Teszt', 'Test') : entry.title);
      const stars = q('.rw-title p', screen);
      stars.hidden = training;
      text(stars, training ? '' : entry.stars);
      text(q('.rw-requirements', screen), entry.locked ? entry.note || copy('Zárolva', 'Locked') : '');
      const preview = q('.rw-preview', screen);
      preview.dataset.training = String(training);
      q('.rg-hero', preview).hidden = training;
      const testArt = q('.rw-test-art', preview);
      testArt.hidden = !training;
      background(testArt, training ? entry.art : '');
      configureRift(preview, entry, 'world');
      if (state.motion !== `world:${entry.index}`) {
        animate(preview, [{ opacity: .35 }, { opacity: 1 }], 240);
        state.motion = `world:${entry.index}`;
      }
      state.rendered = signature;
    }
    updateHero(screen);
    const action = q('[data-wg-action]', screen);
    const training = entry.badge === 'T';
    action.disabled = !!q(source.world.action, root)?.disabled || entry.locked || !!state.launch || !!state.exit;
    action.dataset.menuSound = training ? 'play' : 'click';
    text(q('b', action), entry.locked ? copy('Zárolva', 'Locked') : training ? 'Start' : copy('Fejezetek', 'View Chapters'));
  }
  function signature(root, mode) {
    const save = window.UI?.save;
    const selection = mode === 'chapter'
      ? window.CHERRIFT_WORLD_UI?.chapterSelection?.()
      : worldDots(root).map(n => [n.dataset.worldIndex, n.classList.contains('active'), n.classList.contains('locked')]);
    return JSON.stringify([mode, save?.settings?.language, save?.stageStars, save?.stageStats, save?.firstClearClaimed,
      save?.account?.level, save?.unlockedStages, save?.clearedStages, selection]);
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
    if (state.mode === 'chapter') window.CHERRIFT_WORLD_UI.setChapterIndex(index);
    else worldDots(state.root).find(n => Number(n.dataset.worldIndex) === index)?.click();
    sync();
  }
  function back() {
    if (!state.root || state.exit || state.launch) return;
    const root = state.root, mode = state.mode;
    if (!visible(root)) return;
    state.exit=1;try {
      if (mode === 'chapter') window.CHERRIFT_WORLD_UI.backFromChapter();
      else q(source.world.back, root)?.click();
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
    else if (b.hasAttribute('data-wg-explore')) {
      if (state.mode !== 'world') return;
      const last = b.closest('.rw-screen').dataset.lastExplore;
      const entry = state.data.find(item => item.badge !== 'T' && String(item.badge) === last)
        || state.data.find(item => item.badge !== 'T' && !item.locked)
        || state.data.find(item => item.badge !== 'T');
      if (entry && entry.index !== state.selected) pick(entry.index);
    }
    else if (b.hasAttribute('data-wg-step')) pick(state.selected + Number(b.dataset.wgStep));
    else if (b.hasAttribute('data-wg-back')) back();
    else if (b.hasAttribute('data-wg-action')) {
      if (state.launch || state.exit) return;
      const worldAction = state.mode === 'world' ? q(source.world.action, state.root) : null;
      if (state.mode === 'world' && (!worldAction || worldAction.disabled)) return;
      // Only debounce the presentation; the native online start path owns its async guard.
      state.launch = setTimeout(() => { state.launch = 0; schedule(); }, 900); b.disabled = true;
      if (state.mode === 'chapter') window.CHERRIFT_WORLD_UI.playSelectedChapter();
      else worldAction.click();
      sync();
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
