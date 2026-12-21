// Rare Cherry effects. Read the combat clocks without starting a second animation loop.
(() => {
  "use strict";
  const proto = window.CherriftGame?.prototype;
  if (!proto || window.CHERRIFT_RARE_VFX) return;
  const tau = 2 * Math.PI,
    cream = "#fff5d9",
    gold = "#ffc673",
    rose = "#ed7890",
    mint = "#98e6b1",
    steel = "#badcf5",
    ruby = "#db435e";
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const low = (g) => g.save?.settings?.effectQuality === "low";
  const ease = (t) => 1 - (1 - t) ** 3;
  const halos = new Map();
  function halo(c, x, y, r, color) {
    if (!(r > 0)) return;
    let tile = halos.get(color);
    if (!tile) {
      tile = document.createElement("canvas");
      tile.width = tile.height = 96;
      const layer = tile.getContext("2d"),
        grad = layer.createRadialGradient(48, 48, 0, 48, 48, 48);
      grad.addColorStop(0, cream);
      grad.addColorStop(0.21, color + "cd");
      grad.addColorStop(0.55, color + "55");
      grad.addColorStop(1, color + "00");
      layer.fillStyle = grad;
      layer.fillRect(0, 0, 96, 96);
      halos.set(color, tile);
    }
    c.drawImage(tile, x - r, y - r, 2 * r, 2 * r);
  }
  function star(c, x, y, r, color = cream) {
    c.beginPath();
    c.moveTo(x, y - r);
    for (const [a, b] of [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ]) {
      c.quadraticCurveTo(
        x + a * r * 0.12,
        y + b * r * 0.15,
        x + (a === b ? 0 : a * 0.78 * r),
        y + (a === b ? b * r : 0),
      );
    }
    c.fillStyle = color;
    c.fill();
  }
  function arc(c, r, a, b, width, color) {
    c.beginPath();
    c.arc(0, 0, r, a, b);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function petal(c, x, y, a, len, w, color) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(len * 0.42, -w, len, -w, len, 0);
    c.bezierCurveTo(len, w, len * 0.42, w, 0, 0);
    c.fillStyle = color;
    c.fill();
    c.fillStyle = cream;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(len * 0.82, 0);
    c.lineTo(len * 0.35, w * 0.18);
    c.fill();
    c.restore();
  }
  function flower(c, x, y, size, angle) {
    for (let k = 0; k < 5; k++)
      petal(c, x, y, angle + (k * tau) / 5, size, size * 0.46, k % 2 ? "#ffd1bd" : "#ffefe3");
    halo(c, x, y, size * 0.8, gold);
    star(c, x, y, size * 0.48);
  }
  function fairy(c, e, t, lite) {
    const r = (e.r || 185) * ease(t),
      count = lite ? 5 : 10;
    c.save();
    c.translate(e.x, e.y);
    c.globalAlpha *= clamp((1 - t) * 2.5);
    c.save();
    c.scale(1, 0.68);
    c.rotate(t * 0.8);
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count;
      arc(c, r * 0.89, a, a + (tau / count) * 0.83, 1.3, "#fff5cbc0");
      petal(c, r * 0.54 * Math.cos(a), r * 0.54 * Math.sin(a), a + 0.36, r * 0.37, r * 0.065, "#98e6b17a");
    }
    c.restore();
    for (let k = 0; k < count; k++) {
      const a = (k * tau) / count + t * 0.8,
        x = r * 0.92 * Math.cos(a),
        y = r * 0.62 * Math.sin(a) - t * t * 22;
      if (k % 2 === 0) flower(c, x, y, 4 + 10 * Math.sin(t * Math.PI), a + t * 2);
      else {
        const flap = 3 + 9 * Math.abs(Math.sin(t * 15 + k));
        for (const side of [-1, 1]) petal(c, x, y, -Math.PI / 2 + side * 0.93, flap, 4, mint);
        star(c, x, y, 5);
      }
    }
    c.restore();
  }
  function claw(c, e, t, lite) {
    const large = e.beastclawSteelWave.life > 0.4,
      reach = e.r || 120;
    const f = ease(t),
      h = reach * (large ? 0.64 : 0.43) * (0.52 + 0.48 * f);
    c.save();
    c.translate(e.x, e.y - (large ? 20 : 14));
    c.rotate(e.a || 0);
    c.translate(reach * (0.25 + 0.56 * f), 0);
    c.rotate(e.beastclawSteelWave.sweep - 0.4 + 0.68 * f);
    c.globalAlpha *= clamp(t * 10) * clamp((1 - t) * 2.3);
    for (let i = -1; i <= 1; i++) {
      c.save();
      c.translate(i * (large ? 16 : 11), -i * 6);
      const end = h * (i === 0 ? 1 : 0.82);
      for (const [w, color] of [
        [14, "#60283870"],
        [8, large ? "#ef9078" : steel],
        [3, cream],
      ]) {
        c.beginPath();
        c.moveTo(-end * 0.35, -end);
        c.quadraticCurveTo(end * 0.7 + w, 0, -end * 0.21, end);
        c.quadraticCurveTo(end * 0.7 - w, 0, -end * 0.35, -end);
        c.fillStyle = color;
        c.fill();
      }
      if (!lite) {
        const y = end * (2 * f - 1),
          x = 0.21 * end - (0.48 * y * y) / end;
        halo(c, x, y, 13, large ? gold : steel);
        star(c, x, y, 9 * (1 - t));
      }
      c.restore();
    }
    c.restore();
  }
  function arrow(c, b, time, lite) {
    const skill = b.style === "archer_arrow_skill",
      len = Math.min(b.archerTravel ?? 85, skill ? 119 : 85);
    c.save();
    c.translate(b.x, b.y);
    c.rotate(Math.atan2(b.vy, b.vx));
    if (len > 5) {
      const gradient = c.createLinearGradient(-len, 0, 0, 0);
      gradient.addColorStop(0, "#ec718500");
      gradient.addColorStop(0.67, skill ? "#ffa66fc0" : "#ef819d99");
      gradient.addColorStop(1, cream);
      c.fillStyle = gradient;
      c.beginPath();
      c.moveTo(-len, 0);
      c.lineTo(-5, -4);
      c.lineTo(1, 0);
      c.lineTo(-5, 4);
      c.fill();
      if (!lite)
        for (let k = 0; k < 4; k++) {
          const u = (time * 2 + k / 4) % 1;
          star(c, -len * u, Math.sin(u * 8 + k) * 8, 3 * (1 - u), gold);
        }
    }
    c.fillStyle = "#7d3e37";
    c.fillRect(-32, -1.7, 34, 3.4);
    c.fillStyle = cream;
    c.fillRect(-32, -1, 34, 1.4);
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) petal(c, -19 - i * 4, 0, Math.PI + side * 0.58, 10, 2.1, i === 1 ? gold : rose);
    halo(c, 0, 0, skill ? 18 : 12, gold);
    c.beginPath();
    c.moveTo(8, 0);
    c.lineTo(-7, -6);
    c.lineTo(-4, 0);
    c.lineTo(-7, 6);
    c.fillStyle = cream;
    c.fill();
    c.strokeStyle = "#be662c";
    c.lineWidth = 1;
    c.closePath();
    c.stroke();
    c.restore();
  }
  function sigil(c, r, a) {
    c.save();
    c.rotate(a);
    arc(c, r, 0, tau, 1.2, gold);
    arc(c, r * 0.83, 0, tau, 0.8, cream);
    c.beginPath();
    for (let i = 0; i <= 5; i++) {
      const x = Math.cos(i * tau * 0.4) * r * 0.83,
        y = Math.sin(i * tau * 0.4) * r * 0.83;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.strokeStyle = "#ffbf9bc0";
    c.stroke();
    for (let j = 0; j < 5; j++) star(c, r * Math.cos((j * tau) / 5), r * Math.sin((j * tau) / 5), 4);
    c.restore();
  }
  function orb(c, b, time, lite) {
    const path = b.mageTrail || [],
      x = b.mageDrawX ?? b.x,
      y = b.mageDrawY ?? b.y;
    const a = time * 5 + (b.phase || 0),
      r = (b.style === "mage_orb_skill" ? 10 : 8) + Math.sin(a * 2);
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    if (path.length) {
      const tail = path[0];
      const g = c.createLinearGradient(tail.x, tail.y, x, y);
      g.addColorStop(0, "#ce507800");
      g.addColorStop(0.7, "#ff87a0aa");
      g.addColorStop(1, cream);
      c.beginPath();
      c.moveTo(tail.x, tail.y);
      for (const point of path) c.lineTo(point.x, point.y);
      c.lineTo(x, y);
      c.strokeStyle = g;
      c.save();
      c.globalAlpha *= 0.34;
      c.lineWidth = r;
      c.stroke();
      c.restore();
      c.lineWidth = 2;
      c.stroke();
      if (!lite)
        for (let j = 1; j < path.length; j += 3) {
          const point = path[j];
          star(c, point.x, point.y + Math.sin(j + a) * 7, (4 * j) / path.length, gold);
        }
    }
    c.restore();
    c.save();
    c.translate(x, y);
    halo(c, 0, 0, r * 2.6, rose);
    c.rotate(a);
    arc(c, r, 0, tau, 1.2, gold);
    star(c, 0, 0, r, cream);
    star(c, r, 0, 3.5);
    c.restore();
  }
  function sparks(c, e, t, mage, lite) {
    const release = e.type === "archerGoldRelease" || e.type === "mageStarLaunch";
    const r = (e.skill ? 47 : 30) * ease(t),
      count = lite ? 4 : 8;
    c.save();
    c.translate(e.x, e.y);
    c.rotate(e.angle || 0);
    c.globalAlpha *= clamp((1 - t) * 2);
    if (mage) {
      c.save();
      if (release) c.scale(0.44, 1);
      sigil(c, r, t * 1.6);
      c.restore();
    } else if (release) {
      for (const side of [-1, 1])
        for (let j = 0; j < 4; j++)
          petal(c, 0, 0, side * (1.15 + j * 0.31), r * (1 - j * 0.12), 3.7, j % 2 ? rose : gold);
    } else {
      for (const side of [-1, 1])
        petal(c, 0, 0, side * 0.38, r * 1.25, 3.5 * (1 - t), gold);
    }
    halo(c, 0, 0, 28 * (1 - t), mage ? rose : gold);
    star(c, 0, 0, 16 * (1 - t));
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count + t,
        d = r * (1 + (i % 3) * 0.19);
      star(c, Math.cos(a) * d, Math.sin(a) * d, 5 * (1 - t), i % 2 ? cream : gold);
    }
    c.restore();
  }
  function blade(c, r, a, sweep, width, lite) {
    c.save();
    c.rotate(a);
    for (const [w, color] of [
      [width * 1.65, "#cf384744"],
      [width, "#c53859cd"],
      [width * 0.55, "#ffae9a"],
      [width * 0.23, cream],
    ]) {
      c.beginPath();
      for (let i = 0; i <= 16; i++) {
        const t = i / 16,
          theta = (t - 1) * sweep,
          dist = r + w * t * (1 - t * t) * 3.2;
        c.lineTo(dist * Math.cos(theta), dist * Math.sin(theta));
      }
      c.arc(0, 0, r, 0, -sweep, true);
      c.fillStyle = color;
      c.fill();
    }
    arc(c, r - 4, -sweep * 0.9, 0.02, 1.35, steel);
    halo(c, r, 0, 20, ruby);
    star(c, r, 0, 12);
    if (!lite)
      for (let j = 1; j <= 7; j++) {
        const theta = -j * 0.12 * sweep,
          d = r + width + Math.sin(a * 3 + j * 5) * 11;
        star(c, d * Math.cos(theta), d * Math.sin(theta), 6 - j * 0.54, j % 2 ? gold : cream);
      }
    c.restore();
  }
  function warrior(c, p, u, spin, front, lite) {
    c.save();
    c.translate(p.x, p.y + (spin ? 13 : -10));
    c.globalAlpha *= clamp(u * 9) * clamp((1 - u) * 7);
    if (spin) {
      c.beginPath();
      c.rect(-195, front ? 0 : -100, 390, 100);
      c.clip();
      c.scale(1, 0.47);
      const r = 125 + 19 * Math.sin(Math.PI * u);
      for (let i = 0; i < 2; i++) {
        const a = u * tau * 2 + i * Math.PI;
        blade(c, r - 9, a, 2.77, 12, lite);
      }
    } else {
      c.rotate(p.warriorAttackAngle || 0);
      if (Math.cos(p.warriorAttackAngle) < 0) c.scale(1, -1);
      blade(c, 94, -1.24 + 2.46 * ease(u), 1.85, 9, lite);
    }
    c.restore();
  }
  const draw = proto.drawPlayer;
  proto.drawPlayer = function (c, p) {
    const id = p?.skin,
      spin = p?.skillCastTimer > 0;
    if (!spin && !(id === "warrior_cherry" && p.attackCastTimer > 0)) return draw.call(this, c, p);
    const u = clamp(
      1 -
        (spin ? p.skillCastTimer : p.attackCastTimer) / ((spin ? p.skillCastDuration : p.attackCastDuration) || 1),
    );
    if (id === "warrior_cherry" && spin) warrior(c, p, u, true, false, low(this));
    if (id === "mage_cherry" || id === "archer_cherry" || id === "fairy_cherry") {
      c.save();
      c.translate(p.x, p.y + 23);
      c.scale(1, 0.42);
      c.globalAlpha *= 0.85 * Math.sin(Math.PI * u);
      if (id === "mage_cherry") sigil(c, 39 + 16 * u, u * 2);
      else
        for (let j = 0; j < 4; j++) {
          const a = u * 2 + (j * tau) / 4;
          arc(c, 39, a - 0.9, a, 2, id === "fairy_cherry" ? mint : gold);
          star(c, 39 * Math.cos(a), 39 * Math.sin(a), 9);
        }
      c.restore();
    }
    const result = draw.call(this, c, p);
    if (id === "warrior_cherry") warrior(c, p, u, spin, true, low(this));
    return result;
  };
  const bullet = proto.drawBullet;
  proto.drawBullet = function (c, b) {
    if (!b || b.__elementalProjectileV095 || b.launchDelay > 0) return bullet.call(this, c, b);
    const t = this.t || 0;
    if (b.style === "archer_arrow" || b.style === "archer_arrow_skill") return arrow(c, b, t, low(this));
    if (b.style === "mage_orb" || b.style === "mage_orb_skill") return orb(c, b, t, low(this));
    if (b.fairyBloom) {
      c.save();
      c.translate(b.x, b.y);
      c.rotate(Math.atan2(b.vy, b.vx));
      for (let k = 1; k <= (low(this) ? 2 : 5); k++) {
        c.globalAlpha = 1 - k * 0.15;
        petal(c, -k * 10, Math.sin(t * 12 - k) * 6, t * 3 + k, 8, 3, k % 2 ? mint : "#ffd2bd");
      }
      c.restore();
    }
    return bullet.call(this, c, b);
  };
  const effect = proto.drawEffect;
  proto.drawEffect = function (c, e) {
    if (!e || !e.life) return effect.call(this, c, e);
    const t = clamp(e.t / (e.life || 1));
    switch (e.type) {
      case "mageStarLaunch":
      case "mageStarImpact":
        return sparks(c, e, t, true, low(this));
      case "archerGoldRelease":
      case "archerGoldImpact":
        return sparks(c, e, t, false, low(this));
    }
    const result = effect.call(this, c, e);
    if (e.fairyBurst && !e.fairyBurstDuplicate) fairy(c, e, t, low(this));
    if (e.beastclawSteelWave) claw(c, e, t, low(this));
    return result;
  };
  window.CHERRIFT_RARE_VFX = Object.freeze({ version: 1 });
})();
