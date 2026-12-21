// Gunner Cherry • rose enamel, ivory and brass. All clocks are simulation clocks.
(() => {
  "use strict";
  if (window.CHERRIFT_GUNNER_VFX) return;
  const TAU = Math.PI * 2;
  const rose = "#ef628c",
    blush = "#ffb5bd",
    brass = "#ffbf68",
    ivory = "#fff6df";
  const states = new WeakMap();
  const textures = new Map();
  const quality = (game) => game.save?.settings?.effectQuality;
  const clamp = (x) => Math.max(0, Math.min(1, x));

  // Barrel tips on the original 192 px strips, relative to their foot pivot.
  const barrels = {
    right: [41, -62],
    down_right: [29, -59],
    down: [-17, -72],
    down_left: [-29, -59],
    left: [-41, -62],
    up_left: [-33, -68],
    up: [59, -85],
    up_right: [33, -68],
  };
  const movingBarrels = {
    right: [51, -64],
    down_right: [46, -67],
    down: [-19, -70],
    down_left: [-46, -67],
    left: [-51, -64],
    up_left: [-53, -73],
    up: [49, -100],
    up_right: [53, -73],
  };
  function state(p) {
    let s = states.get(p);
    if (!s) {
      s = { flash: null, hits: [], next: 0 };
      states.set(p, s);
    }
    return s;
  }
  function tick(p, dt) {
    const s = states.get(p);
    if (!s || !(dt > 0)) return;
    if (s.flash && (s.flash.age += dt) >= 0.31) s.flash = null;
    for (const hit of s.hits) if (hit.age < hit.life) hit.age += dt;
  }
  function fire(p, angle) {
    const cfg = CHERRIFT_CONFIG.player;
    const origin = tip(
      p,
      p.attackDir,
      ((cfg.displayWidth || 116) * 0.95) / 192,
      ((cfg.displayHeight || 116) * 0.95) / 192,
    );
    state(p).flash = {
      origin,
      age: 0,
      angle,
      dir: p.attackDir,
      hand: p.gunnerHand,
      gold: p.gunnerShotCount === 0,
    };
    return origin;
  }
  function impact(game, b, enemy, crit) {
    if (game.player?.skin !== "gunner_cherry") return;
    const s = state(game.player);
    const slot = s.next++ % (quality(game) === "low" ? 5 : 14);
    const hit = (s.hits[slot] ||= {});
    const angle = Math.atan2(b.vy, b.vx),
      offset = Math.min(24, (enemy.r || 0) * 0.65);
    hit.x = enemy.x - Math.cos(angle) * offset;
    hit.y = enemy.y - Math.sin(angle) * offset;
    hit.angle = angle;
    hit.age = 0;
    hit.gold = b.gunnerGold || crit;
    hit.life = hit.gold ? 0.29 : 0.21;
    hit.scale = b.gunnerGold ? 1.24 : b.skill ? 0.68 : 0.9;
  }

  function star(c, x, y, r, color) {
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x + 0.1 * r, y - 0.12 * r, x + 0.8 * r, y);
    c.quadraticCurveTo(x + 0.1 * r, y + 0.12 * r, x, y + r);
    c.quadraticCurveTo(x - 0.1 * r, y + 0.12 * r, x - 0.8 * r, y);
    c.quadraticCurveTo(x - 0.1 * r, y - 0.12 * r, x, y - r);
    c.fillStyle = color;
    c.fill();
  }
  function glow(c, x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, ivory);
    g.addColorStop(0.24, color + "d0");
    g.addColorStop(1, color + "00");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Both pistol trails and all 48 Ballet rounds share two small cached textures.
  function tracer(gold) {
    if (textures.has(gold)) return textures.get(gold);
    const tile = document.createElement("canvas");
    tile.width = 192;
    tile.height = 64;
    const c = tile.getContext("2d"),
      color = gold ? brass : rose;
    c.scale(2, 2);
    c.translate(0, 16);
    const trail = c.createLinearGradient(0, 0, 80, 0);
    trail.addColorStop(0, color + "00");
    trail.addColorStop(0.55, color + "60");
    trail.addColorStop(0.9, color);
    trail.addColorStop(1, ivory);
    c.fillStyle = trail;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(77, -4);
    c.lineTo(82, 0);
    c.lineTo(77, 4);
    c.fill();
    c.strokeStyle = trail;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(6, -6);
    c.quadraticCurveTo(49, -2, 74, -3);
    c.moveTo(14, 7);
    c.quadraticCurveTo(44, 0, 69, 4);
    c.stroke();
    const core = c.createLinearGradient(22, 0, 76, 0);
    core.addColorStop(0, ivory + "00");
    core.addColorStop(1, ivory);
    c.fillStyle = core;
    c.beginPath();
    c.moveTo(16, 0);
    c.lineTo(76, -1.4);
    c.lineTo(76, 1.4);
    c.fill();
    star(c, 47, -4, 2.4, ivory);
    star(c, 31, 5, 1.6, color);
    glow(c, 79, 0, 16, color);
    c.fillStyle = gold ? "#a54233" : "#99234f";
    c.beginPath();
    c.ellipse(79, 0, 9, 4.6, 0, 0, TAU);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(79, 0, 8, 3.8, 0, 0, TAU);
    c.fill();
    c.fillStyle = ivory;
    c.beginPath();
    c.ellipse(80, -0.5, 6.6, 2.1, 0, 0, TAU);
    c.fill();
    star(c, 82, 0, gold ? 10 : 6, ivory);
    textures.set(gold, tile);
    return tile;
  }
  function bullet(game, c, b) {
    const gold = !!b.gunnerGold,
      low = quality(game) === "low";
    const size = gold ? 1.24 : b.skill ? 0.76 : 1;
    // Stretch just the fading tail. The head stays on the collider at all speeds.
    const distance = Math.max(0, 1.15 - b.life) * Math.hypot(b.vx, b.vy);
    let tail = Math.min(low ? 22 : b.skill ? 38 : 68, Math.max(0, (distance - 17) / size));
    let angle = Math.atan2(b.vy, b.vx);
    if (b.gunnerMuzzle && distance < 145) {
      const dx = b.x - b.gunnerMuzzle.x,
        dy = b.y - b.gunnerMuzzle.y;
      const delta = Math.atan2(dy, dx) - angle;
      angle += Math.atan2(Math.sin(delta), Math.cos(delta)) * clamp((145 - distance) / 75);
      tail = Math.min(tail, Math.hypot(dx, dy) / size - 11);
    }
    c.save();
    c.translate(b.x, b.y);
    c.rotate(angle);
    c.globalAlpha *= clamp(b.life / 0.095);
    const tile = tracer(gold);
    if (tail > 1) c.drawImage(tile, 0, 0, 136, 64, -(tail + 11) * size, -16 * size, tail * size, 32 * size);
    c.drawImage(tile, 136, 0, 56, 64, -11 * size, -16 * size, 28 * size, 32 * size);
    c.restore();
  }

  function spark(c, x, y, angle, u, gold, size, low) {
    const f = 1 - u,
      color = gold ? brass : rose;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(size, size);
    c.globalAlpha *= Math.min(1, f * 2.6);
    glow(c, 0, 0, 25 * f, color);
    const count = low ? 4 : gold ? 10 : 7;
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count + 0.4,
        dx = Math.cos(a),
        dy = Math.sin(a);
      const dist = 5 + (1 - f * f) * (18 + ((i * 11) % 17));
      c.beginPath();
      c.moveTo(dx * dist, dy * dist);
      c.lineTo(dx * (dist - 13 * f) - dy * 2 * f, dy * (dist - 13 * f) + dx * 2 * f);
      c.lineTo(dx * (dist - 9 * f) + dy * 2 * f, dy * (dist - 9 * f) - dx * 2 * f);
      c.fillStyle = i % 2 ? color : ivory;
      c.fill();
    }
    c.rotate(0.28 + u * 0.58);
    star(c, 0, 0, 21 * f, color);
    star(c, 0, 0, 16 * f, ivory);
    c.restore();
  }
  function tip(p, dir, sx, sy) {
    const [dx, dy] = (p.moving ? movingBarrels : barrels)[dir] || barrels.down;
    const firstHand = Math.floor((p.gunnerStride || 0) * 8) % 6 < 3;
    const swap = p.moving && (firstHand ? dir === "up" : dir === "down");
    return { x: p.x + (swap ? -dx : dx) * sx, y: p.y + 30 + dy * sy };
  }
  function muzzle(c, p, flash, sx, sy) {
    const pos = tip(p, flash.dir, sx, sy);
    const t = flash.age,
      gold = flash.gold;
    c.save();
    c.translate(pos.x, pos.y);
    c.rotate(flash.angle);
    if (t < 0.115) {
      const f = 1 - t / 0.115;
      c.save();
      c.scale((gold ? 1.25 : 1) * (0.68 + 0.32 * f), 0.62 + 0.38 * f);
      c.globalAlpha *= Math.sqrt(f);
      glow(c, 8, 0, 23, gold ? brass : rose);
      c.beginPath();
      c.moveTo(0, 0);
      for (const [x, y] of [
        [17, -12],
        [14, -4],
        [38, 0],
        [16, 4],
        [21, 11],
        [0, 2],
      ])
        c.lineTo(x, y);
      c.fillStyle = gold ? brass : blush;
      c.fill();
      star(c, 9, 0, 14, ivory);
      star(c, 26, -6, 5, brass);
      c.restore();
    }
    c.restore();
  }
  // One shell per trigger pull. Draw it behind the body so it never covers the face.
  function casing(game, c, p) {
    const flash = states.get(p)?.flash;
    if (!flash || quality(game) === "low") return;
    const t = flash.age;
    c.save();
    c.translate(
      flash.origin.x + (Math.cos(flash.angle) * 68 + flash.hand * 38) * t,
      flash.origin.y + 630 * t * t - 184 * t,
    );
    c.rotate(18 * t);
    c.globalAlpha *= clamp((0.31 - t) * 10);
    c.fillStyle = "#973f43";
    c.fillRect(-3, -1.7, 6, 3.4);
    c.fillStyle = brass;
    c.fillRect(-3, -1.4, 5.5, 2);
    c.fillStyle = ivory;
    c.fillRect(-2, -1.5, 3, 0.75);
    c.restore();
  }

  // Paint the rear and front halves around the untouched character sprite.
  function ballet(game, c, p, turn, front) {
    const cast = p.gunnerSpin,
      t = cast.elapsed;
    const fade = clamp(t / 0.1) * clamp((p.skillCastDuration - t) / 0.15);
    if (!fade) return;
    const low = quality(game) === "low",
      angle = cast.angle + turn * TAU;
    const r = 51 + 39 * fade + 6 * Math.sin(turn * Math.PI);
    c.save();
    c.translate(p.x, p.y + 2);
    c.beginPath();
    c.rect(-160, front ? 0 : -100, 320, 100);
    c.clip();
    c.globalAlpha *= fade;
    c.save();
    c.scale(1, 0.41);
    for (let i = 0; i < 2; i++) {
      const a = angle + i * Math.PI;
      c.save();
      c.rotate(a);
      const hue = i ? brass : rose;
      for (const [width, color] of [
        [10, hue + "36"],
        [5, hue + "ab"],
        [1.8, ivory],
      ]) {
        // Two eccentric arcs meet at the tail and widen toward each pistol.
        c.fillStyle = color;
        c.beginPath();
        c.arc(width, 0, r + width, -Math.PI, 0);
        c.arc(-width, 0, r - width, 0, -Math.PI, true);
        c.fill();
      }
      if (!low) {
        c.lineWidth = 1.6;
        c.strokeStyle = i ? blush : brass;
        c.beginPath();
        c.arc(0, 0, r + 11, -2.1, 0.16);
        c.stroke();
        c.beginPath();
        c.arc(0, 0, r - 14, -3.15, -1.1);
        c.stroke();
      }
      c.restore();
      if (!low)
        for (let j = 0; j < 12; j++) {
          const theta = a - (j * Math.PI) / 12;
          c.save();
          c.rotate(theta);
          c.fillStyle = j % 3 ? blush : ivory;
          c.fillRect(r + 16, -1.25, j % 3 ? 4 : 10, 2.5);
          c.restore();
        }
    }
    c.restore();
    for (let i = 0; i < 2; i++) {
      const a = angle + i * Math.PI,
        x = Math.cos(a) * r,
        y = Math.sin(a) * r * 0.41;
      glow(c, x, y, 21, i ? brass : rose);
      star(c, x, y, 14, ivory);
      if (!low)
        for (let j = 1; j <= 6; j++) {
          const phase = a - j * 0.39,
            dist = r + 9 * Math.sin(j * 3.8 + turn * TAU);
          star(
            c,
            Math.cos(phase) * dist,
            Math.sin(phase) * dist * 0.41 - 12 * Math.sin(j + t * 9),
            6 - j * 0.55,
            j % 2 ? brass : ivory,
          );
        }
    }
    c.restore();
  }
  function foreground(game, c, p, sx, sy) {
    const s = states.get(p),
      low = quality(game) === "low";
    if (s?.flash && s.flash.age < 0.115 && !p.gunnerSpin) muzzle(c, p, s.flash, sx, sy);
    if (s)
      for (const hit of s.hits)
        if (hit.age < hit.life) spark(c, hit.x, hit.y, hit.angle, hit.age / hit.life, hit.gold, hit.scale, low);
    if (p.gunnerAttackSpeedTime > 0 && !p.gunnerSpin) {
      const t = p.gunnerAttackSpeedTime;
      c.save();
      c.globalAlpha *= clamp(t * 4);
      for (let j = 0; j < 3; j++) {
        const a = (j * TAU) / 3 - t * 4;
        star(c, p.x + 29 * Math.cos(a), p.y + 17 + 9 * Math.sin(a), 4 + Math.sin(t * 8 + j), j ? brass : ivory);
      }
      c.restore();
    }
  }
  window.CHERRIFT_GUNNER_VFX = Object.freeze({ fire, impact, tick, bullet, ballet, foreground, casing });
})();
