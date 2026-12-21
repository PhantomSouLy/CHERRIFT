// Shared, simulation-timed presentation for both meadow and legacy world renderers.
(() => {
  "use strict";
  if (window.CHERRIFT_FEEL) return;
  const states = new WeakMap(),
    recoil = new WeakMap(),
    art = new Map();
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const themes = {
    cherry_default: ["#ff92af", "petal"],
    fairy_cherry: ["#92e2b1", "leaf"],
    sakura_dance_cherry: ["#efa0aa", "petal"],
    succubus_cherry: ["#bc3159", "gem"],
    ninja_cherry: ["#c398e5", "blade"],
    gunner_cherry: ["#ffad88", "spark"],
    warrior_cherry: ["#f18a86", "blade"],
    beastclaw_cherry: ["#bad4ed", "blade"],
    archer_cherry: ["#ffd283", "leaf"],
    mage_cherry: ["#f598bc", "star"],
    kimono_cherry: ["#f99399", "petal"],
    sport_cherry: ["#84dbe2", "blade"],
    cake_deliver_cherry: ["#ffc39b", "star"],
    school_uniform_cherry: ["#fca6c8", "spark"],
    pajama_cherry: ["#b8adff", "star"],
  };
  const theme = (g) => themes[g.player?.skin] || themes.cherry_default;
  const low = (g) => g.save?.settings?.effectQuality === "low";
  function level(g, key) {
    const cfg = g.save?.settings;
    if (cfg?.reducedMotion || cfg?.[key] === "off") return 0;
    return (cfg?.[key] ?? (key === "screenShake" ? "low" : "full")) === "full" ? 1 : 0.45;
  }
  function state(g) {
    let s = states.get(g);
    if (!s || s.player !== g.player || s.stage !== g.stage) {
      s = {
        player: g.player,
        stage: g.stage,
        clock: 0,
        hits: [],
        next: 0,
        heavy: -1,
        stop: -1,
        shot: -1,
        cast: -2,
        dx: 0,
        dy: 0,
        ax: 0,
        ay: 0,
        angle: 0,
      };
      states.set(g, s);
    }
    return s;
  }
  // Bake tiny luminous shards once. No texture reads, random calls or blur filters per particle.
  function sprite(shape, color) {
    const key = shape + color;
    if (art.has(key)) return art.get(key);
    const tile = document.createElement("canvas");
    tile.width = tile.height = 80;
    const c = tile.getContext("2d");
    c.translate(40, 40);
    const bloom = c.createRadialGradient(0, 0, 0, 0, 0, 40);
    bloom.addColorStop(0, color + "dc");
    bloom.addColorStop(0.42, color + "58");
    bloom.addColorStop(1, color + "00");
    c.fillStyle = bloom;
    c.fillRect(-40, -40, 80, 80);
    if (shape !== "light") {
      const grad = c.createLinearGradient(-24, -12, 28, 12);
      grad.addColorStop(0, color);
      grad.addColorStop(0.48, "#fff9e7");
      grad.addColorStop(1, color);
      c.fillStyle = grad;
      c.beginPath();
      if (shape === "drop") {
        c.moveTo(-34,0);
        c.bezierCurveTo(8,-6,9,-29,26,-13);
        c.bezierCurveTo(43,15,12,25,-34,0);
      } else if (shape === "stone") {
        c.moveTo(-29,-6); c.lineTo(-8,-27); c.lineTo(24,-14);
        c.lineTo(30,8); c.lineTo(6,24); c.lineTo(-19,15);
      } else if (shape === "leaf" || shape === "petal") {
        c.moveTo(-31, 0);
        c.bezierCurveTo(-3, -8, 17, -34, 29, -5);
        c.lineTo(shape === "petal" ? 19 : 35, 0);
        c.bezierCurveTo(25, 24, 1, 18, -31, 0);
      } else if (shape === "star" || shape === "spark") {
        for (let i = 0; i < 4; i++) {
          c.rotate(Math.PI / 2);
          c.lineTo(35, 0);
          c.quadraticCurveTo(4, 4, 0, 35);
        }
      } else {
        c.moveTo(-38, 0);
        c.lineTo(12, -10);
        c.lineTo(35, 0);
        c.lineTo(5, 9);
      }
      c.closePath();
      c.fill();
      c.fillStyle = "#fffbe9";
      c.beginPath();
      c.moveTo(-19, 0);
      c.lineTo(20, -3);
      c.lineTo(8, 3);
      c.fill();
    }
    art.set(key, tile);
    return tile;
  }
  function stamp(c, img, x, y, a, w, h, opacity) {
    if (!(opacity > 0 && w > 0 && h > 0)) return;
    c.save();
    c.globalAlpha *= clamp(opacity);
    c.translate(x, y);
    if (a) c.rotate(a);
    c.drawImage(img, -w / 2, -h / 2, w, h);
    c.restore();
  }
  function impact(g, e, strong) {
    if (!g.player || !e || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return;
    const s = state(g),
      p = g.player,
      a = Math.atan2(e.y - p.y, e.x - p.x);
    const slot = s.next++ % (low(g) ? 8 : 24),
      hit = (s.hits[slot] ??= {});
    hit.x = e.x - Math.cos(a) * Math.min(18, (e.r || 0) * 0.55);
    hit.y = e.y - 5;
    hit.a = a;
    hit.start = s.clock;
    hit.strong = strong;
    hit.serial = s.next;
    hit.targetX = e.x;
    hit.targetY = e.y;
    recoil.set(e, { a, start: s.clock, player: p, strong });
    // A volley has a single beat. Ordinary chip damage never stalls the simulation.
    if (strong && s.clock - s.heavy > 0.18) {
      s.heavy = s.clock;
      s.angle = a;
      if (s.clock - s.stop > 0.32 && !g.save?.settings?.reducedMotion) {
        g.__hitStopV085 = Math.max(g.__hitStopV085 || 0, 0.024);
        s.stop = s.clock;
      }
    }
  }
  function material(type="") {
    if(/ghost|bat|night/.test(type))return ["#b9a2ff","light"];
    if(/slime/.test(type))return [/blue/.test(type)?"#72caff":/green/.test(type)?"#91e17c":"#ff8fa9","drop"];
    if(/guardian|sentinel|golem/.test(type))return ["#e8b477","stone"];
    if(/ent|mushroom/.test(type))return ["#b5dc80","leaf"];
    if(/spider|scorpion|crawler/.test(type))return ["#a382c5","gem"];
    return ["#ebca9a","spark"];
  }
  function spray(g, c, x, y, t, a, kind, seed = 0, family) {
    if (t < 0 || t >= 1) return;
    const [tone, shape] = kind==="death" ? material(family) : theme(g),
      reduced = g.save?.settings?.reducedMotion;
    const gold = kind === "crit" || kind === "pickupBurstV085",
      color = gold ? "#ffcd76" : tone;
    const big = kind === "crit" || kind === "burst" || kind === "death",
      skill = kind === "skillPulseV085";
    const trail = kind === "motionTrailV085" || kind === "dash",
      pickup = kind === "pickupBurstV085";
    const radius = skill ? 66 : trail ? 23 : pickup ? 18 : big ? 41 : 26;
    const alpha = (1 - t) ** 1.5,
      travel = 1 - (1 - t) ** 3;
    if (!trail && !pickup) {
      const w = (big ? 79 : 51) * (1 - 0.55 * t);
      stamp(c, sprite("light", color), x, y, a, w, w * 0.84, alpha);
      stamp(c, sprite("star", color), x, y, a + 0.35, w * 0.82, w * 0.53, alpha);
      if (shape === "blade") {
        const count = g.player?.skin === "beastclaw_cherry" ? 3 : 1;
        for (let i = 0; i < count; i++) {
          const off = (i - (count - 1) / 2) * 7;
          stamp(
            c,
            sprite("blade", "#ffefcd"),
            x + off * Math.sin(0.68 - a),
            y + off * Math.cos(0.68 - a),
            a - 0.68,
            w * 1.14,
            w * 0.22,
            alpha,
          );
        }
      }
    }
    if (reduced) return;
    const n = trail ? 2 : low(g) ? 4 : big || skill ? 11 : 7;
    const fleck = sprite(shape, color);
    for (let j = 0; j < n; j++) {
      const offset = ((j * 17 + seed * 11) % 23) / 23;
      const directed = kind==="crit" || kind==="hit";
      const angle = trail ? a + Math.PI + (j ? 1 : -1) * 0.52 :
        directed && j%3!==0 ? a+(offset-.5)*2.1 : a + j * 2.4 + offset * 0.55;
      const d = radius * (0.37 + 0.7 * offset) * (pickup ? 1 - t : travel);
      const len = (trail ? 16 : big ? 25 : 17) * (0.64 + offset * 0.58) * (1 - 0.58 * t);
      const spin = trail || skill || kind === "death" ? t * 3 : 0;
      stamp(
        c,
        j % 3 === 2 ? sprite("spark", "#fff0bb") : fleck,
        x + Math.cos(angle) * d,
        y + Math.sin(angle) * d + (kind==="death" && shape!=="light" ? 65*t*t-49*t : (trail ? -9 : kind === "death" ? -24 : 10) * t * t),
        angle + spin,
        len,
        shape !== "blade" || j % 3 === 2 ? len * 0.83 : len * 0.4,
        alpha * (trail ? 0.6 : 1),
      );
    }
  }
  function effect(g, c, e) {
    const t = e.t / e.life;
    const quiet = g.save?.settings?.reducedMotion;
    if (e.type==="enemyProjectile") {
      const a=Math.atan2(e.vy,e.vx);
      if(!quiet) stamp(c,sprite("blade","#ff435b"),e.x-11*Math.cos(a),e.y-11*Math.sin(a),a,35,13,.85);
      stamp(c,sprite("light","#fb2144"),e.x,e.y,a,42,38,.96);
      stamp(c,sprite("drop","#ff7638"),e.x,e.y,a,24,24,1);
      stamp(c,sprite("spark","#fff4ad"),e.x,e.y,quiet?0:t*18,13,13,1);
      return;
    }
    if (["playerHitV088","eliteBreakV088","mushroomCast","enemyProjectileHit"].includes(e.type)) {
      const guarded=e.absorbed>0, elite=e.type==="eliteBreakV088";
      const color=guarded?"#8aeaff":elite?"#ffbd55":"#ff5269";
      const a=e.angle||0, x=e.x+Math.cos(a)*(e.angle==null?0:16), y=e.y+Math.sin(a)*(e.angle==null?0:16);
      const size=e.broken||elite?88:52;
      stamp(c,sprite("light",color),x,y,a,size,size*.84,1-t);
      stamp(c,sprite("star",color),x,y,a+.35,size*.93,size*.46,1-t);
      if(!quiet)for(let i=0;i<(low(g)?4:elite||e.broken?13:7);i++){
        const angle=a+i*2.4, r=(1-(1-t)**3)*size*(.35+.14*(i%3));
        stamp(c,sprite(guarded?"gem":"blade",color),x+Math.cos(angle)*r,y+Math.sin(angle)*r+14*t*t,angle+t*.6,22-9*t,guarded?13:7,1-t);
      }
      return;
    }
    if (e.type === "hit" || e.type === "crit") {
      // Projectile callbacks may also emit a marker for the same damage event.
      const s = states.get(g);
      if (
        s?.hits.some(
          (h) => Math.abs(s.clock - h.start - e.t) < 0.08 && Math.hypot(h.targetX - e.x, h.targetY - e.y) < 38,
        )
      )
        return;
    }
    if (e.type === "motionTrailV085") {
      if (g.player?.skin === "sakura_dance_cherry" || g.player?.skin === "ninja_cherry") return;
      spray(g, c, e.x, e.y + 24, t, e.angle || 0, e.dash ? "dash" : e.type);
    } else if (["hit", "death", "crit", "dash", "burst", "pickupBurstV085", "skillPulseV085"].includes(e.type)) {
      spray(g, c, e.x, e.y, t, e.angle ?? Math.atan2(e.vy || 0, e.vx || 0), e.type,0,e.family);
    }
  }
  function lights(g, out) {
    const s = states.get(g);
    if (!s || s.player !== g.player) return;
    const color = theme(g)[0],
      age = s.clock - s.cast;
    if (age < 0.48) out.push({ o: g.player, l: { color, radius: 176, intensity: 0.85 * (1 - age / 0.48) } });
    for (let j = 0; j < Math.min(s.next, low(g) ? 2 : 6); j++) {
      const h = s.hits[(s.next - 1 - j) % (low(g) ? 8 : 24)];
      if (h && s.clock - h.start < 0.2)
        out.push({
          o: h,
          l: {
            color: h.strong ? "#ffc482" : color,
            radius: h.strong ? 108 : 75,
            intensity: 0.75 * (1 - (s.clock - h.start) / 0.2),
          },
        });
    }
  }
  function ground(g, c) {
    const s = states.get(g),
      cfg = g.save?.settings;
    if (
      !s ||
      s.player !== g.player ||
      cfg?.environmentDetail === "off" ||
      cfg?.environmentPerformance === "on" ||
      cfg?.reducedMotion
    )
      return;
    const t = (s.clock - s.cast) / 0.56;
    if (t < 0 || t >= 1) return;
    const grass = [1, 3].includes(g.stage?.world);
    const color = window.CHERRIFT_ENVIRONMENT?.biome(g)?.dust || "#bd9776";
    const img = sprite(grass ? "leaf" : "light", color);
    for (let k = 0; k < (low(g) ? 6 : 14); k++) {
      const a = k * 2.4,
        d = (51 + (k % 5) * 15) * (1 - (1 - t) ** 3);
      stamp(
        c,
        img,
        s.cx + Math.cos(a) * d,
        s.cy + Math.sin(a) * d * 0.55 - 12 * Math.sin(Math.PI * t),
        a + t * 3,
        grass ? 16 : 23 + t * 29,
        grass ? 8 : 16 + t * 9,
        (1 - t) * (grass ? 0.85 : 0.5),
      );
    }
  }
  function cast(g, s) {
    s.cast = s.clock;
    s.cx = g.player.x;
    s.cy = g.player.y + 24;
  }
  function install() {
    const p = window.CherriftGame?.prototype;
    if (!p || p.__combatFeel) return;
    p.__combatFeel = true;
    const update = p.update,
      skill = p.skill,
      draw = p.drawWorld,
      enemy = p.drawEnemy,
      fire = p.autoFire;
    p.skill = function (...args) {
      const player = this.player,
        ready = player && !(player.skillTimer > 0);
      const rv = skill.apply(this, args);
      if (ready && this.player === player && player.skillTimer > 0) cast(this, state(this));
      return rv;
    };
    p.autoFire = function (...args) {
      const player = this.player,
        ready = player && !(player.fireTimer > 0);
      const rv = fire.apply(this, args);
      if (ready && this.player === player && player.fireTimer > 0) {
        const s = state(this);
        if (s.clock - s.shot > 0.16) {
          const d = String(player.attackDir || player.lastDir || "").toLowerCase();
          s.shot = s.clock;
          s.ax = d?.includes("left") ? -1 : d?.includes("right") ? 1 : 0;
          s.ay = d?.includes("up") ? -1 : d?.includes("down") ? 1 : 0;
        }
      }
      return rv;
    };
    p.update = function (dt, ...args) {
      const player = this.player;
      if (!player || this.mode !== "playing" || !(dt > 0)) return update.call(this, dt, ...args);
      const s = state(this),
        x = player.x,
        y = player.y;
      s.clock += dt;
      if (this.__hitStopV085 > 0) {
        const pause = Math.min(dt, this.__hitStopV085);
        this.__hitStopV085 -= pause;
        dt -= pause;
        if (dt <= 0) return;
      }
      const rv = update.call(this, dt, ...args);
      const speed = Math.max(1, player.speed || 235),
        mix = 1 - Math.exp(-dt * 6);
      const length = player.dashTimer > 0 ? 13 : 7;
      s.dx += (Math.max(-1, Math.min(1, (player.x - x) / dt / speed)) * length - s.dx) * mix;
      s.dy += (Math.max(-1, Math.min(1, (player.y - y) / dt / speed)) * length - s.dy) * mix;
      return rv;
    };
    p.drawEnemy = function (c, e, ...args) {
      if(e?.eliteV088 && !e.dead && !window.CHERRIFT_ENCOUNTER_ART){
        const y=e.y-(e.r||18)-19;
        const lift=this.save?.settings?.reducedMotion?0:Math.sin(this.t*3)*2;
        stamp(c,sprite("light","#ffa12b"),e.x,e.y+8,0,96,55,.54);
        for(let i=-1;i<=1;i++)stamp(c,sprite("gem","#ffb433"),e.x+i*8,y+lift+4*Math.abs(i),Math.PI/2+i*.42,i?13:20,10,1);
      }
      const h = recoil.get(e),
        s = states.get(this);
      if (!h || h.player !== this.player || !s || s.clock - h.start >= 0.13 || this.save?.settings?.reducedMotion)
        return enemy.call(this, c, e, ...args);
      const n = (h.strong ? 4 : 2) * (1 - (s.clock - h.start) / 0.13) ** 2;
      c.save();
      c.translate(n * Math.cos(h.a), n * Math.sin(h.a));
      try {
        return enemy.call(this, c, e, ...args);
      } finally {
        c.restore();
      }
    };
    p.drawWorld = function (c, ...args) {
      if (!this.player || !this.camera) return draw.call(this, c, ...args);
      const s = state(this),
        cam = this.camera,
        small = this.w < 800 ? 0.65 : 1;
      const motion = level(this, "cameraMotion") * small,
        shake = level(this, "screenShake") * small;
      const age = s.clock - s.cast,
        hit = s.clock - s.heavy;
      const zoom = 1 + motion * 0.026 * Math.sin(Math.PI * clamp(age / 0.48)) ** 2;
      const kick = motion * 1.25 * Math.sin(Math.PI * clamp((s.clock - s.shot) / 0.145)) ** 2;
      const z = this.zoom || 1;
      const jolt = (shake * 1.5 * Math.cos(hit * 62) * clamp(1 - hit / 0.115) ** 2) / z;
      const x = cam.x,
        y = cam.y;
      cam.x += motion * s.dx - s.ax * kick + Math.cos(s.angle) * jolt;
      cam.y += motion * s.dy - s.ay * kick + Math.sin(s.angle) * jolt;
      c.save();
      try {
        if (zoom !== 1) {
          c.translate(this.w / 2, this.h / 2);
          c.scale(zoom, zoom);
          c.translate(-this.w / 2, -this.h / 2);
        }
        const rv = draw.call(this, c, ...args);
        c.translate(this.w / 2, this.h / 2);
        c.scale(this.zoom || 1, this.zoom || 1);
        c.translate(-cam.x, -cam.y);
        for (const h of s.hits) {
          const t = (s.clock - h.start) / 0.235;
          if (t < 1) spray(this, c, h.x, h.y, t, h.a, h.strong ? "crit" : "hit", h.serial);
        }
        return rv;
      } finally {
        cam.x = x;
        cam.y = y;
        c.restore();
      }
    };
  }
  window.CHERRIFT_FEEL = Object.freeze({ impact, effect, lights, ground, sprite });
  if (window.__CHERRIFT_RUNTIME_READY__) install();
  else window.addEventListener("cherrift:runtime-clean-ready", install, { once: true });
})();
