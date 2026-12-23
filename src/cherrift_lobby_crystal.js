/* PC foreground. Keep the frame fixed and animate only its ornaments. */
(() => {
  'use strict';
  // Keep the static CSS foreground when the canvas path API is unavailable.
  if (window.CHERRIFT_LAYOUT?.isPhone || typeof window.Path2D !== 'function') return;

  const artPath = 'assets/ui/main-menu-quality/high/foreground.webp';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const profiles = {high: {fps:30}, medium: {fps:24}};
  let artwork, target, contexts, profile, frame = 0, lastPaint = 0, loading = false;

  function buffer(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  }

  // Cut once in design coordinates. Each cut removes its pixels from the
  // parent, including the translucent halo. A joint keeps a small overlap.
  function separateParts() {
    const base = buffer(artwork.naturalWidth, artwork.naturalHeight);
    const scale = base.canvas.width / 1600;
    base.drawImage(artwork, 0, 0);
    function cut(points, pivot, joint = 0) {
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
      const x = Math.floor(Math.min(...xs) * scale), y = Math.floor(Math.min(...ys) * scale);
      const part = buffer(Math.ceil(Math.max(...xs) * scale) - x, Math.ceil(Math.max(...ys) * scale) - y);
      pivot = pivot.map(value => value * scale);
      joint *= scale;
      const shape = new Path2D();
      for (const [px,py] of points) shape.lineTo(px * scale, py * scale);
      shape.closePath();
      part.translate(-x, -y);
      part.clip(shape);
      part.drawImage(base.canvas, 0, 0);
      base.save();
      base.clip(shape);
      if (joint) {
        const keep = new Path2D();
        keep.rect(0,0,base.canvas.width,base.canvas.height);
        keep.moveTo(pivot[0] + joint, pivot[1]);
        keep.arc(...pivot, joint, 0, Math.PI * 2);
        base.clip(keep, 'evenodd');
      }
      base.clearRect(x,y,part.canvas.width,part.canvas.height);
      base.restore();
      return {image:part.canvas, x, y, pivot};
    }
    function rectangle(left, top, right, bottom, hanging = false) {
      const pivot = [(left + right) / 2, hanging ? top : (top + bottom) / 2];
      return cut([[left,top],[right,top],[right,bottom],[left,bottom]],pivot,hanging ? 4 : 0);
    }
    const chains = [
      rectangle(646,54,675,124,true), rectangle(780,150,802,230,true),
      rectangle(855,253,880,325,true), rectangle(968,678,990,775,true)
    ];
    const shards = [
      rectangle(861,0,887,40), rectangle(927,125,950,163),
      rectangle(969,213,995,247), rectangle(960,250,978,276),
      rectangle(1026,352,1064,402), rectangle(1014,544,1053,594)
    ];
    const blades = [
      cut([[883,127],[918,126],[924,161],[948,185],[938,236],[908,213],[891,182]], [914,210],29),
      cut([[892,326],[935,355],[954,407],[907,382]], [942,392],20),
      cut([[995,493],[1002,446],[1048,402],[1038,465]], [1006,467],25),
      cut([[903,543],[947,491],[957,496],[959,542],[913,586]], [930,559],30),
      cut([[757,685],[779,640],[834,619],[818,660],[782,693]], [785,680],22)
    ];
    return {base:base.canvas, chains, shards, blades, scale};
  }

  function setup(canvas) {
    const parts = separateParts();
    canvas.width = parts.base.width;
    canvas.height = parts.base.height;
    const output = canvas.getContext('2d');
    output.drawImage(parts.base, 0, 0);
    return {output, parts};
  }

  function drawPart(ctx, part, angle = 0, dx = 0, dy = 0) {
    const [x,y] = part.pivot;
    ctx.save();
    ctx.translate(x + dx, y + dy);
    ctx.rotate(angle);
    ctx.drawImage(part.image, part.x - x, part.y - y);
    ctx.restore();
  }

  function paint(time) {
    const {parts, output} = contexts;
    // Restore only the ornament area from the unchanged, native-resolution frame.
    const left = Math.floor(610 * parts.scale);
    const width = Math.ceil(490 * parts.scale);
    const height = Math.ceil(800 * parts.scale);
    output.clearRect(left, 0, width, height);
    output.drawImage(parts.base, left, 0, width, height, left, 0, width, height);
    parts.chains.forEach((chain, i) => {
      const swing = Math.sin(time * (2.18 - i * .19) + i * 1.63);
      drawPart(output, chain, swing * (.14 + .04 * Math.sin(time * .65 + i)));
    });
    parts.blades.forEach((blade, i) => {
      const opening = .5 + .5 * Math.sin(time * 1.6 - i * 1.24);
      drawPart(output, blade, (i % 2 ? -1 : 1) * (.02 + .095 * opening));
    });
    parts.shards.forEach((shard, i) => {
      const phase = time * (1.11 + .105 * i) + i * 2.4;
      drawPart(output, shard, .38 * Math.sin(phase), 7 * parts.scale * Math.cos(phase * .73), 12 * parts.scale * Math.sin(phase));
    });
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function play(now) {
    frame = requestAnimationFrame(play);
    const interval = 1000 / profile.fps;
    if (now - lastPaint + 1 < interval) return;
    lastPaint = now - (now - lastPaint) % interval;
    paint(now / 1000);
  }

  function sync() {
    const root = document.querySelector('#crystalDesktopMenu[data-local-lobby]');
    const enabled = root && !root.hidden && !document.hidden && !motion.matches &&
      !window.UI?.save?.settings?.reducedMotion && profiles[root.dataset.quality];
    if (!enabled) {
      stop();
      root?.removeAttribute('data-crystal-surface');
      if (!root) { target = null; contexts = null; }
      return;
    }
    if (!artwork) {
      if (loading) return;
      loading = true;
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => { artwork = image; sync(); };
      image.onerror = () => { loading = false; };
      image.src = artPath;
      return;
    }
    const canvas = root.querySelector('.crystal-foreground-surface');
    profile = enabled;
    if (target !== canvas) {
      stop();
      contexts = setup(canvas);
      target = canvas;
    }
    if (!frame) {
      lastPaint = performance.now();
      paint(lastPaint / 1000);
      root.dataset.crystalSurface = 'animated';
      frame = requestAnimationFrame(play);
    }
  }

  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  window.CHERRIFT_LOBBY_CRYSTAL = {sync};
})();
