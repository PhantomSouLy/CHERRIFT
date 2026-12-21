// Effects only. Original chibi renderers own every pose, pivot and animation clock.
(() => {
  "use strict";
  if (!window.CherriftGame || typeof ImageAssets === "undefined" || !ImageAssets.onSkinPrepare) return;
  const proto = window.CherriftGame.prototype;
  const mobile =
    /Android|iPhone|iPad|Mobile/i.test(window.navigator?.userAgent || "") ||
    Number(window.navigator?.deviceMemory || 8) <= 4;
  const scale = mobile ? 0.625 : 1;
  const clamp = (x) => Math.min(1, Math.max(0, x)),
    tau = 2 * Math.PI;
  function quality(g) {
    const q = g.save?.settings?.effectQuality;
    return q === "low" ? 0 : q === "high" ? 2 : 1;
  }

  // Sample the value of the original glow, keeping its painted transparency.
  // Sakura uses rose and ivory, Succubus uses wine, ruby and warm highlights.
  function ramp(stops) {
    const rgb = new Uint8ClampedArray(256 * 3);
    for (let i = 1; i < stops.length; i++) {
      const [a, ...from] = stops[i - 1],
        [b, ...to] = stops[i];
      for (let v = a; v <= b; v++) {
        for (let j = 0; j < 3; j++) rgb[3 * v + j] = from[j] + ((to[j] - from[j]) * (v - a)) / (b - a);
      }
    }
    return rgb;
  }
  const palettes = {
    sakura: ramp([
      [0, 74, 32, 55],
      [90, 151, 61, 83],
      [135, 213, 106, 127],
      [180, 250, 157, 166],
      [225, 255, 209, 203],
      [255, 255, 243, 226],
    ]),
    succubus: ramp([
      [0, 30, 12, 36],
      [72, 77, 21, 55],
      [117, 163, 31, 70],
      [170, 221, 69, 101],
      [220, 255, 144, 157],
      [255, 255, 221, 200],
    ]),
  };
  // Color each decoded atlas once, before the normal asset cache takes ownership.
  // No pixel reads during combat, and no separate cache keeping inactive skins alive.
  function shade(image, palette) {
    if (!image?.naturalWidth || typeof document === "undefined") return image;
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return image;
    try {
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = pixels.data;
      for (let p = 0; p < data.length; p += 4) {
        if (!data[p + 3]) continue;
        const k = 3 * Math.round((2 * data[p] + 2 * data[p + 1] + data[p + 2]) / 5);
        data[p] = palette[k];
        data[p + 1] = palette[k + 1];
        data[p + 2] = palette[k + 2];
      }
      ctx.putImageData(pixels, 0, 0);
      return canvas;
    } catch (error) {
      // Local file previews may forbid canvas reads.
      if (error.name === "SecurityError") return image;
      throw error;
    }
  }
  const schedule = ImageAssets.prototype.scheduleImage;
  if (schedule)
    ImageAssets.prototype.scheduleImage = function (src) {
      const request = schedule.call(this, src);
      const folder = /^assets\/effects\/chibi-r2\/(sakura|succubus)\//.exec(src)?.[1];
      return folder ? request.then((image) => shade(image, palettes[folder])) : request;
    };

  // The blade, petals and ruby atlas are shared by both resolutions.
  function register(id, folder, specs, extra) {
    const files = new Map(Object.entries(extra)),
      root = "assets/effects/chibi-r2/" + folder + "/";
    for (const [name, v] of Object.entries(specs)) {
      const key = "player_" + id + "_r2_" + name;
      v.push(key);
      files.set(key, root + (mobile ? "mobile/" : "") + name + ".webp");
    }
    ImageAssets.onSkinPrepare(id, (assets) =>
      Promise.all(
        Array.from(files, ([key, src]) => {
          assets.runImages?.set(key, { owner: id, src });
          return assets.get(key) || assets.loadImage(key, src);
        }),
      ),
    );
    // Split spinning effects at the equator so the chibi can stand inside them.
    return function emit(
      game,
      c,
      name,
      index,
      x,
      y,
      angle = 0,
      power = 1,
      size = 1,
      half = 0,
      light = false,
      sign = 1,
    ) {
      const [count, cols, w, h, dx, dy, key] = specs[name],
        img = game.assets.get(key);
      if (!img || img.width !== w * cols * scale || img.height !== ((h * count) / cols) * scale) return false;
      const i = Math.max(0, Math.min(count - 1, Math.floor(index))),
        top = half > 0 ? h / 2 : 0,
        hh = half ? h / 2 : h;
      c.save();
      c.translate(x, y);
      if (angle) c.rotate(angle);
      if (size !== 1 || sign !== 1) c.scale(size, size * sign);
      // Keep highlights translucent on pale terrain instead of adding white.
      c.globalAlpha *= clamp(power) * (light ? 0.66 : 1);
      c.drawImage(
        img,
        (i % cols) * w * scale,
        (Math.floor(i / cols) * h + top) * scale,
        w * scale,
        hh * scale,
        dx - w / 2,
        dy - h / 2 + top,
        w,
        hh,
      );
      c.restore();
      return true;
    };
  }
  function paint(c, img, k, x, y, w, h, ang, a, flip = false) {
    if (!img || a <= 0 || w <= 0 || h <= 0) return;
    c.save();
    c.globalAlpha *= clamp(a);
    c.translate(x, y);
    if (ang) c.rotate(ang);
    if (flip) c.scale(1, -1);
    c.drawImage(img, (k % 3) * 256, Math.floor(k / 3) * 256, 256, 256, -w / 2, -h / 2, w, h);
    c.restore();
  }

  function ninja() {
    if (!window.CHERRIFT_NINJA_CHIBI || window.CHERRIFT_NINJA_SHADOW_SAKURA) return;
    const ID = "ninja_cherry",
      key = "player_ninja_cherry_edge_",
      cuts = ["kesa", "draw", "moon", "reed"];
    const fx = {
      kesa: [20, 5, 224, 208, 80, 0],
      draw: [20, 5, 224, 208, 80, 0],
      moon: [20, 5, 224, 208, 80, 0],
      reed: [20, 5, 224, 208, 80, 0],
      contact: [12, 4, 112, 96, 0, 0],
      step: [12, 4, 80, 56, 0, 0],
      wisp: [16, 4, 96, 64, 0, 0],
      wheel: [24, 4, 352, 192, 0, 0],
      eddy: [16, 4, 224, 112, 0, 0],
      thread: [12, 4, 96, 40, -44, 0],
      flick: [10, 5, 96, 56, 0, 0],
    };
    const emit = register(ID, "ninja", fx, {
      [key + "star"]: "assets/effects/ninja_shadow_sakura/shadow_vortex_shuriken.png?v=1128-ninja-vortex",
    });
    // A separate visual PRNG keeps the game's random sequence intact.
    function next(s, n) {
      let x = s.seed;
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      s.seed = x >>> 0;
      return Math.floor((s.seed * n) / 4294967296);
    }
    function pick(s) {
      if (s.pos === 4) {
        const b = s.bag;
        for (let i = 3; i > 0; i--) {
          let j = next(s, i + 1),
            v = b[i];
          b[i] = b[j];
          b[j] = v;
        }
        if (b[0] === s.last) {
          const j = 1 + next(s, 3);
          b[0] = b[j];
          b[j] = s.last;
        }
        s.pos = 0;
      }
      return (s.last = s.bag[s.pos++]);
    }
    const bank = new WeakMap(),
      variants = new WeakMap();
    function state(p) {
      let s = bank.get(p);
      if (!s) {
        const seed = window.crypto?.getRandomValues?.(new Uint32Array(1))[0] || Date.now() >>> 0 || 1;
        s = {
          seed,
          bag: [0, 1, 2, 3],
          pos: 4,
          last: -1,
          combo: null,
          first: 0,
          second: 1,
          prior: 2,
          clock: 0,
          distance: 0,
          foot: 0,
          hit: 0,
          steps: Array.from({ length: 5 }, () => ({ start: -2 })),
          hits: Array.from({ length: 12 }, () => ({ arc: null })),
          ring: -5,
          duration: 0.42,
        };
        bank.set(p, s);
      }
      return s;
    }
    function prepare(s, k) {
      if (k && k !== s.combo) {
        s.combo = k;
        s.first = pick(s);
        s.second = pick(s);
      }
    }
    const fire = proto.autoFire;
    proto.autoFire = function (...args) {
      const rv = fire.apply(this, args),
        p = this.player;
      if (p?.skin === ID && p.ninjaKatanaCombo) prepare(state(p), p.ninjaKatanaCombo);
      return rv;
    };
    const skill = proto.skill;
    proto.skill = function (...args) {
      const p = this.player,
        ready = p?.skin === ID && !(p.skillTimer > 0),
        rv = skill.apply(this, args);
      if (ready && this.player === p && p.skillCastTimer > 0 && p.ninjaSkillKind === "katana") {
        const s = state(p);
        s.ring = s.clock;
        s.duration = p.skillCastDuration || 0.42;
        s.rx = p.x;
        s.ry = p.y;
      }
      return rv;
    };
    // A katana hit advances combo.next synchronously before invoking the poison callback.
    // This captures actual contacts, including lethal ones, without a second cone check.
    const poison = proto.applyNinjaPoison;
    proto.applyNinjaPoison = function (enemy) {
      const p = this.player,
        k = p?.ninjaKatanaCombo,
        s = p?.skin === ID && k && bank.get(p);
      if (s && s.combo === k && k.next > s.prior && enemy) {
        for (let j = this.effects.length - 1; j >= 0; j--) {
          const e = this.effects[j];
          if (e.type === "ninja_melee_arc" && e.t === 0 && e.side === (k.next === 1 ? -1 : 1)) {
            const h = s.hits[s.hit++ % 12];
            h.arc = e;
            h.x = enemy.x;
            h.y = enemy.y;
            break;
          }
        }
      }
      return poison.call(this, enemy);
    };
    const update = proto.update;
    proto.update = function (dt) {
      const p = this.player;
      if (p?.skin !== ID || this.mode !== "playing" || !(dt > 0)) return update.call(this, dt);
      const x = p.x,
        y = p.y,
        k = p.ninjaKatanaCombo,
        s = state(p),
        paused = this.__hitStopV085 > 0;
      prepare(s, k);
      s.prior = k ? k.next : 2;
      const rv = update.call(this, dt);
      if (this.player !== p || this.mode !== "playing") return rv;
      if (k && k.next > s.prior) {
        for (let j = this.effects.length - 1; j >= 0; j--) {
          const e = this.effects[j];
          if (e.type === "ninja_melee_arc" && e.t === 0 && !variants.has(e))
            variants.set(e, e.side < 0 ? s.first : s.second);
        }
      }
      s.prior = 2;
      if (paused) return rv;
      s.clock += dt;
      if (p.skillCastTimer > 0 && p.ninjaSkillKind === "katana") {
        s.rx = p.x;
        s.ry = p.y;
      }
      const dx = p.x - x,
        dy = p.y - y,
        d = Math.hypot(dx, dy);
      if (p.moving && d > 0.01 && d < 130) {
        const angle = Math.atan2(dy, dx);
        for (let at = 29 - s.distance; at <= d; at += 29) {
          const puff = s.steps[s.foot++ % 5],
            side = (s.foot % 2 ? 1 : -1) * 4;
          puff.x = x + (dx * at) / d - (dy * side) / d;
          puff.y = y + (dy * at) / d + 26 + (dx * side) / d;
          puff.angle = angle;
          puff.start = s.clock - dt * (1 - at / d);
          puff.boosted = p.ninjaSpeedBuff > 0;
        }
        s.distance = (s.distance + d) % 29;
      } else if (!p.moving || d > 130) s.distance = 0;
      return rv;
    };
    function slash(g, c, num, frame, x, y, a, side, alpha) {
      return emit(g, c, cuts[num], frame, x, y - 9, a, alpha, 1, 0, false, side * (num === 1 ? 1 : -1));
    }
    const draw = proto.drawPlayer;
    proto.drawPlayer = function (c, p) {
      if (p?.skin !== ID || this.player !== p) return draw.call(this, c, p);
      const s = state(p),
        q = quality(this),
        k = p.ninjaKatanaCombo;
      for (let i = 0; i < (q === 2 ? 5 : q === 1 ? 3 : 2); i++) {
        const puff = s.steps[(s.foot + 4 - i) % 5],
          age = (s.clock - puff.start) / 0.34;
        if (age >= 0 && age < 1)
          emit(
            this,
            c,
            "step",
            age * 12,
            puff.x,
            puff.y,
            puff.angle,
            puff.boosted ? 0.92 : 0.72,
            puff.boosted ? 0.93 : 0.77,
          );
      }
      const rest = (((p.ninjaChibiIdle || 0) % 3.8) - 1.25) / 0.86;
      if (q && rest >= 0 && rest < 1) emit(this, c, "wisp", 16 * rest, p.x + 4, p.y + 22, 0, 0.62, 0.84);
      for (let i = this.effects.length - 1; i >= 0; i--) {
        const e = this.effects[i];
        if (e.type === "shuriken_storm") {
          emit(this, c, "eddy", (16 * e.t) / e.life, e.x, e.y + 19, 0, 0.92);
          break;
        }
      }
      let age = s.clock - s.ring,
        close = s.duration * 0.88,
        ring = age < close + 0.34,
        frame = age < close ? (16 * age) / close : 16 + (8 * (age - close)) / 0.34;
      if (ring) emit(this, c, "wheel", frame, s.rx, s.ry + 9, 0, 1, 1, -1);

      if (k && k.next < 2) {
        prepare(s, k);
        const second = k.next === 1,
          u = clamp((3 * k.elapsed) / k.duration - k.next),
          side = second ? 1 : -1;
        slash(this, c, second ? s.second : s.first, 5 * u, p.x, p.y, k.angle, side, 1);
      }
      const rv = draw.call(this, c, p);
      if (ring) emit(this, c, "wheel", frame, s.rx, s.ry + 9, 0, 1, 1, 1);
      return rv;
    };
    const impactAngles = [0.81, -0.14, 1.42, 0.98];
    const effect = proto.drawEffect;
    proto.drawEffect = function (c, e) {
      if (this.player?.skin !== ID || !e) return effect.call(this, c, e);
      const r = clamp(e.t / (e.life || 0.225)),
        a = e.angle || 0;
      switch (e.type) {
        case "ninja_melee_arc": {
          const s = state(this.player),
            side = e.side || -1,
            num = variants.get(e) ?? (side === 1 ? s.second : s.first);
          const base = a - side * 0.28;
          if (!slash(this, c, num, 5 + 15 * r, e.x, e.y, base, side, 1)) return effect.call(this, c, e);
          if (e.t < 0.18) {
            const q = quality(this),
              limit = q === 2 ? 6 : q === 1 ? 4 : 2;
            for (let i = 0, count = 0; i < 12 && count < limit; i++) {
              const h = s.hits[(s.hit + 11 - i) % 12];
              if (h.arc !== e) continue;
              emit(
                this,
                c,
                "contact",
                (12 * e.t) / 0.18,
                h.x,
                h.y - 6,
                base + impactAngles[num] * side * (num === 1 ? 1 : -1),
                1,
                0.88,
              );
              count++;
            }
          }
          return;
        }
        case "shuriken_storm":
          if (this.assets.get(fx.eddy[6])) return;
          break;
        case "ninjaBasicThrowFlash":
          if (emit(this, c, "flick", r * 10, e.x, e.y, a, 0.94, 0.8)) return;
          break;
        case "ninjaEpicHit":
        case "poison_hit":
          if (emit(this, c, "contact", r * 12, e.x, e.y - 5, a, 1, 0.58)) return;
          break;
        case "motionTrailV085":
        case "skillPulseV085":
          return;
      }
      return effect.call(this, c, e);
    };
    const bullet = proto.drawBullet;
    proto.drawBullet = function (c, b) {
      if (this.player?.skin !== ID || b?.style !== "ninja_shuriken") return bullet.call(this, c, b);
      const star = this.assets.get(key + "star");
      if (!star?.width) return bullet.call(this, c, b);
      const a = Math.atan2(b.vy, b.vx),
        dist = b.ninjaTravel || 0,
        z = b.ninjaEpicThrow ? 0.82 : 1,
        opacity = clamp(b.life / 0.12);
      if (dist > 5)
        emit(
          this,
          c,
          "thread",
          ((((b.spin || 0) * 2) % 12) + 12) % 12,
          b.x,
          b.y,
          a,
          opacity * 0.92,
          Math.min(dist / 86, z),
        );
      c.save();
      c.globalAlpha *= opacity;
      c.translate(b.x, b.y);
      c.rotate(b.spin || 0);
      c.drawImage(star, -14 * z, -14 * z, 28 * z, 28 * z);
      c.restore();
    };

    window.CHERRIFT_NINJA_SHADOW_SAKURA = Object.freeze({ version: "r2" });
  }

  function succubus() {
    const ID = "succubus_cherry",
      states = window.CHERRIFT_CONFIG?.player?.skins?.[ID]?.states;
    if (
      !window.CHERRIFT_SUCCUBUS_CHIBI ||
      window.CHERRIFT_SUCCUBUS_CRIMSON_HUNGER ||
      !states?.attack_melee?.hitFrames ||
      !states.skill?.burstFrame
    )
      return;
    const fx = {
      rake: [24, 6, 256, 256, 84, 0],
      rend: [28, 7, 256, 272, 84, 0],
      scar: [20, 5, 144, 144, 0, 0],
      charge: [12, 4, 112, 112, 0, 0],
      wave: [16, 4, 160, 112, -50, 0],
      rupture: [16, 4, 160, 160, 0, 0],
      invoke: [20, 5, 192, 176, 0, 0],
      eclipse: [32, 4, 352, 256, 0, 0],
      wisp: [16, 4, 112, 80, -31, 0],
      siphon: [16, 4, 112, 64, -33, 0],
      heal: [16, 4, 80, 96, 0, 0],
      ward: [20, 5, 144, 144, 0, 0],
      wake: [12, 4, 80, 64, 0, 0],
      seal: [24, 6, 112, 64, 0, 0],
    };
    const atlas = "player_succubus_cherry_r2_ruby",
      sources = { ruby: "assets/effects/chibi-r2/succubus/ruby.webp" };
    const emit = register(ID, "succubus", fx, { [atlas]: sources.ruby });
    const seen = new WeakSet(),
      muted = new WeakSet(),
      store = new WeakMap();
    function visual(p) {
      let s = store.get(p);
      if (!s) {
        s = {
          links: Array.from({ length: 6 }, () => ({ start: -10, life: 1 })),
          next: 0,
          time: 0,
          foot: 0,
          distance: 0,
          steps: Array.from({ length: 6 }, () => ({ start: -10 })),
        };
        store.set(p, s);
      }
      return s;
    }
    const update = proto.update;
    proto.update = function (dt) {
      const p = this.player;
      if (p?.skin !== ID || this.mode !== "playing" || !(dt > 0) || this.__hitStopV085 > 0)
        return update.call(this, dt);
      const s = visual(p),
        x = p.x,
        y = p.y,
        hp = p.hp,
        shield = p.soulShield || 0,
        rv = update.call(this, dt);
      if (this.player !== p) return rv;
      s.time += dt;
      if ((p.hp > hp || (p.soulShield || 0) > shield) && this.effects) {
        let hadHeal = false,
          hadShield = false;
        for (let j = this.effects.length - 1, count = 0; j >= 0; j--) {
          const e = this.effects[j];
          if (e.t > dt + 0.0001 || seen.has(e)) continue;
          if (e.type === "succubus_heal_v095" || e.type === "succubus_overheal_v095") {
            const hpFx = e.type === "succubus_heal_v095";
            if (hpFx ? hadHeal : hadShield) muted.add(e);
            if (hpFx) hadHeal = true;
            else hadShield = true;
            seen.add(e);
            continue;
          }
          if (count >= 6 || (e.type !== "succubus_claw_mark_v095" && e.type !== "succubus_ranged_hit_v095"))
            continue;
          seen.add(e);
          const link = s.links[s.next++ % 6];
          count++;
          link.x = e.x;
          link.y = e.y;
          link.start = s.time;
          link.life = e.soul ? 0.52 : 0.32;
        }
      }
      const dx = p.x - x,
        dy = p.y - y;
      if (p.moving && (dx || dy)) {
        s.distance += Math.hypot(dx, dy);
        if (s.distance >= 34) {
          const step = s.steps[s.foot++ % 6];
          s.distance %= 34;
          step.start = s.time;
          step.x = p.x;
          step.y = p.y + 26;
          step.angle = Math.atan2(dy, dx);
        }
      } else s.distance = 0;
      return rv;
    };
    // Each key pose uses the active PC build's event time as its boundary.
    function progress(event) {
      return clamp(event.elapsed / Math.max(0.0001, event.duration));
    }
    function frameAt(n, t) {
      const st = states[n];
      if (n === "attack_melee") {
        const a = st.hitFrames[0] / st.fps / st.duration,
          b = st.hitFrames[1] / st.fps / st.duration;
        return t < a ? (3 * t) / a : t < b ? 3 + (3 * (t - a)) / (b - a) : 6 + (4 * (t - b)) / (1 - b);
      }

      const split = st.burstFrame / st.fps / st.duration;
      return t < split ? (6 * t) / split : 6;
    }
    function slashAngle(attack) {
      return Number.isFinite(attack.angle) ? attack.angle : 0;
    }
    const original = proto.drawPlayer;
    proto.drawPlayer = function (c, p) {
      if (p?.skin !== ID) return original.call(this, c, p);
      const s = visual(p),
        t = s.time,
        cast = p.__succubusSkillV095,
        att = p.__succubusAttackV095;

      const n = cast ? "skill" : att ? att.animation : p.moving ? "walk" : p.succubusIdleVariant || "idle";
      const at = cast
        ? frameAt(n, progress(cast))
        : n === "attack_melee"
          ? frameAt(n, progress(att))
          : n === "idle3"
            ? ((p.succubusIdleElapsed || 0) * 12) / states.idle3.duration
            : 0;
      const i = Math.floor(at);
      let impact = null;
      const x = p.x,
        y = p.y,
        img = this.assets.get(atlas),
        q = quality(this);
      if (img) {
        if (q > 0) {
          for (let j = 0; j < (q === 2 ? 6 : 3); j++) {
            const m = s.steps[(s.foot + 5 - j) % 6],
              age = t - m.start;
            if (age < 0.46 && !emit(this, c, "wake", (age * 12) / 0.46, m.x, m.y, m.angle, 0.84, 0.64))
              paint(c, img, 8, m.x, m.y, 20, 10, m.angle, 0.52 * (1 - age / 0.46));
          }
        }
        for (let j = 0; j < (q === 2 ? 6 : q === 1 ? 4 : 2); j++) {
          const l = s.links[(s.next + 5 - j) % 6],
            r = (t - l.start) / l.life;
          if (r >= 1) continue;
          const dx = x - l.x,
            dy = y - 18 - l.y,
            xx = l.x + dx * r,
            yy = l.y + dy * r + Math.sin(r * Math.PI) * 28;
          if (
            emit(
              this,
              c,
              "siphon",
              r * 16,
              xx,
              yy,
              Math.atan2(dy + 88 * Math.cos(r * Math.PI), dx),
              (0.87 - 0.54 * r) * clamp(5 * r) * clamp(7 * (1 - r)),
              Math.min(0.86, Math.hypot(dx, dy) / 122),
            )
          )
            continue;
          if (q)
            paint(
              c,
              img,
              6,
              xx,
              yy,
              Math.min(88, Math.hypot(dx, dy) * 0.4),
              12,
              Math.atan2(dy + 88 * Math.cos(r * Math.PI), dx),
              1 - r * r,
            );
          paint(c, img, 7, xx, yy, 14, 14, 0, 1 - r * r);
        }
        const charge =
          n === "skill"
            ? Math.sin(Math.PI * progress(cast))
            : n === "idle3"
              ? Math.sin(Math.PI * clamp(at / 12))
              : 0;
        if (
          (q || charge) &&
          !emit(this, c, "seal", (t * 16) % 24, x, y + 25, 0, 0.32 + 0.43 * charge, 0.88 + 0.36 * charge)
        )
          paint(
            c,
            img,
            3,
            x,
            y + 26,
            74 + 72 * charge,
            27 + 33 * charge,
            0,
            (q ? 0.24 + 0.06 * Math.sin(t * 3) : 0) + charge * 0.62,
          );
        if (q === 2 || charge > 0.2) {
          const count = q === 2 ? 4 : 2;
          for (let j = 0; j < count; j++) {
            const phase = t * 1.85 + (tau * j) / count;
            const r = 40 + charge * 15,
              sz = 6 + charge * 6;
            paint(
              c,
              img,
              7,
              x + r * Math.cos(phase),
              y + 9 + Math.sin(phase) * 11 - charge * (30 + 27 * Math.cos(phase)),
              sz,
              sz,
              phase * 0.24,
              0.63,
            );
          }
        }
        if (p.soulShield > 0) {
          const size = 124 + 3 * Math.sin(t * 4);
          if (!emit(this, c, "ward", (t * 16) % 20, x, y - 21, 0, 0.63, size / 144))
            paint(c, img, 5, x, y - 22, size, size, 0, 0.68);
        }
        if (n === "skill" && at < 6) {
          if (!emit(this, c, "invoke", (20 * at) / 6, x, y - 6, 0, 1) && q)
            paint(c, img, 3, x, y - 21, 135 * charge, 135 * charge, t * 1.7, 0.67 * charge);
        }
        if (cast || this.effects?.length) {
          for (let j = (this.effects?.length || 0) - 1; j >= 0; j--) {
            const e = this.effects[j];
            if (e?.type !== "succubus_skill_burst_v095") continue;
            if (emit(this, c, "eclipse", 32 * clamp(e.t / e.life), e.x, e.y, 0, 1, 1, -1)) impact = e;
            break;
          }
        }
        if (att && n === "attack_melee" && at < 6) {
          const target = att.target,
            a = target && !target.dead ? Math.atan2(target.y - y, target.x - x) : slashAngle(att);
          const second = at >= 3,
            idx = (second ? at - 3 : at) * 2;
          emit(this, c, second ? "rend" : "rake", idx, x, y - 8, a, 1);
        } else if (att && n.endsWith("ranged")) {
          const split = states[att.animation].projectileFrame / states[att.animation].fps,
            u = att.elapsed / split;
          if (u < 1) {
            const a = slashAngle(att);
            emit(this, c, "charge", u * 12, x + Math.cos(a) * 25, y - 12 + Math.sin(a) * 24, a, 0.94, 0.87);
          }
        }
      }

      original.call(this, c, p);
      if (impact) emit(this, c, "eclipse", 32 * clamp(impact.t / impact.life), impact.x, impact.y, 0, 1, 1, 1);
      if (img && n === "skill" && i < 6) paint(c, img, 7, x, y - 7, 13 + 4 * i, 13 + 4 * i, 0, (i + 1) / 6);
    };
    const bullet = proto.drawBullet;
    proto.drawBullet = function (c, b) {
      if (!b?.succubusV095 || this.player?.skin !== ID) return bullet.call(this, c, b);
      if (b.launchDelay > 0) return;
      const img = this.assets.get(atlas),
        soul = b.style === "succubus_soul_v095";
      if (!img || (!soul && b.style !== "succubus_ranged_v095")) return bullet.call(this, c, b);
      const a = Math.atan2(b.vy, b.vx),
        q = quality(this),
        f = clamp(b.life / 0.15),
        dx = Math.cos(a),
        dy = Math.sin(a);
      const track = soul ? "wisp" : "wave",
        elapsed = Math.max(0, (b.maxLife || b.life) - b.life);
      const at = (elapsed * (soul ? 36 : 43) + (b.phase || 0) * 2.5) % 16;
      if (emit(this, c, track, at, b.x, b.y, a, f, soul ? 0.68 : 0.96)) {
        if (q === 2 && !soul)
          emit(this, c, track, (at + 15) % 16, b.x - dx * 7, b.y - dy * 7, a, 0.21 * f, 0.94, 0, true);
        return;
      }
      const dist = soul ? 11 : 24;
      if (q && (!soul || b.life < b.maxLife - 0.16))
        paint(c, img, 6, b.x - dx * dist * 2.4, b.y - dy * dist * 2.4, soul ? 47 : 72, 14, a, 0.68 * f);
      paint(c, img, soul ? 4 : 1, b.x - dx * dist, b.y - dy * dist, soul ? 37 : 69, soul ? 21 : 43, a, f);
      if (q === 2) paint(c, img, 7, b.x, b.y, 10, 10, a, 0.48 * f);
    };
    const effect = proto.drawEffect;
    proto.drawEffect = function (c, e) {
      if (this.player?.skin !== ID || !e?.type?.startsWith?.("succubus")) return effect.call(this, c, e);
      const img = this.assets.get(atlas);
      if (!img) return effect.call(this, c, e);
      const p = this.player,
        q = quality(this),
        r = clamp(e.t / (e.life || 0.4)),
        a = e.angle || 0,
        x = e.x,
        y = e.y,
        f = clamp((1 - r) * 2.1);
      switch (e.type) {
        case "succubus_melee_slash_v095": {
          const second = e.strikePhase === 1,
            len = 46 + 26 * r,
            xx = x + Math.cos(a) * len,
            yy = y + Math.sin(a) * len;
          const track = second ? "rend" : "rake",
            index = 6 + r * (second ? 22 : 18);
          const opacity = second ? 1 : 1 - 0.71 * clamp((r - 0.32) / 0.29);
          if (emit(this, c, track, index, x, y, a, opacity)) {
            if (q === 2 && r < 0.42)
              emit(this, c, track, index - 0.96, x, y, a, 0.18 * (1 - r / 0.42), 1.01, 0, true);
            return;
          }
          const turn = a + (second ? -1 : 1) * (0.46 - r * 0.98);
          if (q > 0) paint(c, img, 1, xx, yy, 74 + r * 42, 85, turn, 0.35 * f, second);
          paint(c, img, 0, xx, yy, 76 + 35 * r, 75 + 26 * r, turn, f, second);
          if (q === 2) paint(c, img, 8, xx + 9, yy, 62, 54, a, 0.5 * f, second);
          return;
        }
        case "succubus_claw_mark_v095":
        case "succubus_ranged_hit_v095": {
          const claw = e.type === "succubus_claw_mark_v095";
          if (
            emit(
              this,
              c,
              claw ? "scar" : "rupture",
              r * (claw ? 20 : 16),
              x,
              y,
              a + (claw && e.variant ? -1.56 : 0),
              claw ? 0.91 : 1,
              claw ? (e.variant ? 0.9 : 0.7) : e.soul ? 0.57 : 0.86,
            )
          )
            return;
          const side = e.soul ? 66 : 46,
            size = side * (0.66 + 0.6 * Math.sin(r * 2.2));
          paint(c, img, 2, x, y, size, size, a * 0.25, f);
          if (q && e.soul) paint(c, img, 3, x, y, size * 1.2, size * 1.2, -2 * r, f * 0.68);
          return;
        }
        case "succubus_skill_burst_v095": {
          const art = this.assets.get(fx.eclipse[6]);
          if (art?.width === 1408 * scale && art.height === 2048 * scale && this.effects?.includes(e)) return;
          if (emit(this, c, "eclipse", r * 32, x, y, 0, 1)) return;
          const w = 135 + 95 * (1 - (1 - r) ** 3);
          paint(c, img, 3, x, y + 32, w, w * 0.43, 0, 0.81 * f);
          if (q) paint(c, img, 5, x, y + 32, w * 0.79, w * 0.34, 0, 0.6 * f);
          if (q === 2)
            for (let k = 0; k < 6; k++) {
              const ph = (tau * k) / 6 + 1.6 * r;
              paint(
                c,
                img,
                4,
                x + w * 0.42 * Math.cos(ph),
                y + w * 0.24 * Math.sin(ph) - r * 29,
                23,
                11,
                ph + 1.57,
                0.79 * f,
              );
            }
          return;
        }
        case "succubusSiphonV091":
          return;
        case "succubus_overheal_v095":
        case "succubus_heal_v095":
          if (muted.has(e)) return;
          if (e.type === "succubus_overheal_v095") {
            if (emit(this, c, "ward", r * 20, p.x, p.y - 21, 0, 0.62 * (1 - r), 0.73 + 0.29 * r)) return;
          } else if (emit(this, c, "heal", 16 * r, p.x + 26, p.y - 31 - r * 17, 0, 0.84, 0.79)) return;
          paint(c, img, 7, p.x + 20, p.y - 25 - r * 41, 23 + 9 * r, 23 + 9 * r, 0.2 * r, 0.88 * f);
          if (e.type === "succubus_overheal_v095")
            paint(c, img, 5, p.x, p.y - 21, 107 + 28 * r, 107 + 28 * r, 0, 0.74 * f);
          return;
        default:
          return effect.call(this, c, e);
      }
    };

    window.CHERRIFT_SUCCUBUS_CRIMSON_HUNGER = Object.freeze({ version: "r2", sources });
  }

  function sakura() {
    const ID = "sakura_dance_cherry",
      states = window.CHERRIFT_CONFIG?.player?.skins?.[ID]?.states;
    if (
      !window.CHERRIFT_SAKURA_DANCE_CHIBI ||
      window.CHERRIFT_SAKURA_DANCE_VFX ||
      !states?.attack_dual ||
      !states.skill_move
    )
      return;
    const atlas = "sakuraDanceTrailArt",
      art = { [atlas]: "assets/effects/chibi-r2/sakura/petals.webp" };
    const fx = {
        cleave: [24, 6, 256, 272, 80, 0],
        rise: [24, 6, 256, 272, 80, 0],
        cross: [24, 6, 256, 272, 80, 0],
        cyclone: [32, 4, 448, 256, 0, 0],
        burst: [16, 4, 176, 160, 0, 0],
        wake: [16, 4, 96, 72, 0, 0],
        halo: [24, 6, 128, 80, 0, 0],
      },
      swings = ["cleave", "rise", "cross"];
    const emit = register(ID, "sakura", fx, art);
    const store = new WeakMap();
    function visual(p) {
      let s = store.get(p);
      if (!s) {
        s = {
          hits: Array.from({ length: 8 }, () => ({ start: -10 })),
          next: 0,
          casting: false,
          pending: null,
          time: 0,
          idle: 0,
          foot: 0,
          steps: Array.from({ length: 6 }, () => ({ start: -10 })),
        };
        store.set(p, s);
      }
      return s;
    }
    // Only confirmed HP loss during the melee hit or immediate Spin produces contact sparks.
    const skill = proto.skill,
      damage = proto.damageEnemy;
    proto.skill = function (...args) {
      const p = this.player;
      if (p?.skin !== ID || p.skillTimer > 0) return skill.apply(this, args);
      const s = visual(p);
      s.casting = true;
      try {
        return skill.apply(this, args);
      } finally {
        s.casting = false;
      }
    };
    proto.damageEnemy = function (enemy, amount, ...args) {
      const p = this.player;
      if (p?.skin !== ID || !enemy || enemy.dead) return damage.call(this, enemy, amount, ...args);
      const s = visual(p),
        a = s.pending;
      if (!s.casting && !(a && a === p.sakuraAttack && a.hit)) return damage.call(this, enemy, amount, ...args);
      const hp = enemy.hp,
        x = enemy.x,
        y = enemy.y,
        rv = damage.call(this, enemy, amount, ...args);
      if (enemy.hp < hp || enemy.dead) {
        const b = s.hits[s.next++ % 8];
        b.x = x;
        b.y = y;
        b.start = s.time;
        b.angle = Math.atan2(y - p.y, x - p.x);
        b.size = s.casting ? 0.75 : a.strike === 2 ? 1 : 0.8;
      }
      return rv;
    };
    const update = proto.update;
    proto.update = function (dt) {
      const p = this.player;
      if (p?.skin !== ID || this.mode !== "playing" || !(dt > 0) || this.__hitStopV085 > 0)
        return update.call(this, dt);
      const s = visual(p),
        x = p.x,
        y = p.y,
        prev = p.sakuraStride || 0;
      s.time += dt;
      s.pending = p.sakuraAttack && !p.sakuraAttack.hit ? p.sakuraAttack : null;
      let rv;
      try {
        rv = update.call(this, dt);
      } finally {
        s.pending = null;
      }
      if (this.player !== p) return rv;
      s.idle = p.moving || p.sakuraAttack || p.skillCastTimer > 0 ? 0 : s.idle + dt;
      const dx = p.x - x,
        dy = p.y - y;
      if (
        p.moving &&
        (dx || dy) &&
        Math.floor((prev * states.walk.fps) / 3) !== Math.floor((p.sakuraStride * states.walk.fps) / 3)
      ) {
        const step = s.steps[s.foot++ % 6],
          a = Math.atan2(dy, dx),
          off = (s.foot % 2 ? 1 : -1) * 6;
        step.start = s.time;
        step.x = p.x - off * Math.sin(a);
        step.y = p.y + 26 + off * Math.cos(a);
        step.angle = a;
      }
      return rv;
    };
    function wheel(g, c, img, e, q, front) {
      const at = clamp(e.t / e.life) * 32,
        z = (e.radius || 188) / 188;
      if (emit(g, c, "cyclone", at, e.x, e.y - 5, 0, 1, z, front ? 1 : -1)) {
        if (q === 2 && at < 16) emit(g, c, "cyclone", at, e.x, e.y - 5, 0, 0.14, z * 1.024, front ? 1 : -1, true);
        return;
      }
      const r = clamp(e.t / e.life),
        f = clamp((1 - r) * 3.3),
        radius = e.radius || 188;
      const w = 2 * radius * (1 + 0.11 * r);
      c.save();
      c.translate(e.x, e.y - 5);
      c.scale(1, 0.54);
      c.beginPath();
      c.rect(-w, front ? 0 : -w, 2 * w, w);
      c.clip();
      paint(c, img, 2, 0, 0, w, w, tau * r * 1.35, f);
      if (q) paint(c, img, 2, 0, 0, w * (0.43 + 0.56 * r), w * (0.43 + 0.56 * r), -tau * r, 0.68 * f);
      if (q === 2) {
        c.globalAlpha *= 0.66;
        paint(c, img, 0, 0, 0, w * 0.84, w * 0.94, tau * r * 2, 0.68 * f);
        paint(c, img, 0, 0, 0, w * 0.84, w * 0.94, tau * r * 2 + Math.PI, 0.68 * f);
      }
      c.restore();
    }

    function drawFootsteps(game, c) {
      if (game.player?.skin !== ID) return;
      const s = visual(game.player),
        t = s.time,
        img = game.assets.get(atlas),
        q = quality(game);
      for (let j = 0; j < (q === 2 ? 6 : q ? 4 : 2); j++) {
        const m = s.steps[(s.foot + 5 - j) % 6],
          r = (t - m.start) / 0.85;
        if (r < 1 && !emit(game, c, "wake", 16 * r, m.x, m.y, m.angle, 0.8, q ? 0.75 : 0.62))
          paint(c, img, 7, m.x, m.y, 26 + 13 * r, 15 + 8 * r, m.angle + 0.32 * r, 0.85 * (1 - r * r));
      }
    }
    const ground = proto.drawGround;
    proto.drawGround = function (c, ...args) {
      const rv = ground.call(this, c, ...args);
      drawFootsteps(this, c);
      return rv;
    };
    const original = proto.drawPlayer;
    proto.drawPlayer = function (c, p) {
      if (p?.skin !== ID) return original.call(this, c, p);
      const s = visual(p),
        t = s.time,
        att = p.sakuraAttack;
      const x = p.x,
        y = p.y,
        img = this.assets.get(atlas),
        q = quality(this);
      let pulse = null;
      if (img) {
        const flare = s.idle % 6 >= 4 ? Math.sin((((s.idle % 6) - 4) * Math.PI) / 2) : 0;
        if (
          (q || flare) &&
          !emit(this, c, "halo", ((24 * t) / 1.35) % 24, x, y + 25, 0, 0.28 + 0.56 * flare, 0.78 + 0.55 * flare)
        )
          paint(
            c,
            img,
            2,
            x,
            y + 25,
            76 + 54 * flare,
            23 + 22 * flare,
            0,
            0.19 + 0.06 * Math.sin(t * 3) + flare * 0.48,
          );
        if (q === 2 || flare > 0.1) {
          for (let k = 0; k < 4; k++) {
            const ph = t * 2.7 + (tau * k) / 4,
              size = 7 + 6 * flare;
            paint(
              c,
              img,
              3 + (k % 2),
              x + (33 + 18 * flare) * Math.cos(ph),
              y + 9 + 12 * Math.sin(ph) - flare * (46 + 19 * Math.sin(2 * ph)),
              size,
              Math.max(2, size * Math.abs(Math.sin(ph))),
              ph,
              0.7,
            );
          }
        }
        if (att && !p.skillCastTimer && !att.hit && att.elapsed > 0) {
          const u = clamp((att.elapsed * 3) / att.duration),
            a = att.angle;
          if (!emit(this, c, swings[att.strike] || "cleave", Math.min(5, u * 6), x, y, a, 1))
            paint(
              c,
              img,
              att.strike === 2 ? 1 : 0,
              x + 40 * Math.cos(a),
              y + 40 * Math.sin(a),
              40 + 28 * u,
              72 * u,
              a + (att.strike === 1 ? 1 : -1) * 0.86,
              0.52 * u,
              att.strike === 1,
            );
        }
        for (let j = (this.effects?.length || 0) - 1; j >= 0; j--) {
          const e = this.effects[j];
          if (e.type === "blossom_spin_pulse") {
            pulse = e;
            wheel(this, c, img, e, q, false);
            break;
          }
        }
        if (p.skillCastTimer > 0 && q) emit(this, c, "halo", (t * 74) % 24, x, y - 8, 0, 0.83, 1.26);
      }

      original.call(this, c, p);
      if (pulse) wheel(this, c, img, pulse, q, true);
      for (let k = 0; k < (q === 2 ? 8 : q ? 4 : 2); k++) {
        const h = s.hits[(s.next + 7 - k) % 8],
          age = t - h.start;
        if (age >= 0.29) break;
        emit(this, c, "burst", (age * 16) / 0.29, h.x, h.y, h.angle, q ? 1 : 0.74, h.size, 0, q === 2);
      }
    };
    const effect = proto.drawEffect;
    proto.drawEffect = function (c, e) {
      if (
        this.player?.skin !== ID ||
        !e ||
        (e.type !== "sakura_dance_attack_arc" &&
          e.type !== "blossom_spin_pulse" &&
          e.type !== "sakura_dance_petal")
      )
        return effect.call(this, c, e);
      const img = this.assets.get(atlas);
      if (!img) return effect.call(this, c, e);
      const q = quality(this),
        r = clamp(e.t / e.life),
        f = clamp((1 - r) * 2),
        a = e.angle || 0;
      if (e.type === "blossom_spin_pulse") return;
      if (e.type === "sakura_dance_petal") {
        const k = (e.size || 3) * 4;
        paint(c, img, 3, e.x, e.y, k, k, e.rotation || 0, 1 - r);
        return;
      }
      const track = swings[e.strike] || "cleave",
        at = 6 + r * 18;
      if (emit(this, c, track, at, e.x, e.y, a, 1)) {
        if (q === 2 && r < 0.6) emit(this, c, track, at - 0.87, e.x, e.y, a, 0.23 * (1 - r / 0.6), 1, 0, true);
        if (q && r < 0.78) {
          const z = 1 - r / 0.78;
          for (let k = 0; k < (q === 2 ? 5 : 2); k++) {
            const phase = a + (((k * 0.61) % 1) - 0.5) * 1.84,
              rad = 44 + 90 * (1 - z * z) + k * 5,
              h = 6 + k * 2;
            paint(
              c,
              img,
              3 + (k % 2),
              e.x + rad * Math.cos(phase),
              e.y + rad * Math.sin(phase) + r * r * 16,
              h,
              h * (0.18 + 0.82 * Math.abs(Math.sin(k + r * 8))),
              phase + r * 8,
              z,
            );
          }
        }
        return;
      }
      const dual = e.strike === 2,
        rise = e.strike === 1,
        s = rise ? -1 : 1;
      const sweep = 1 - (1 - r) ** 3,
        len = 64 + 32 * sweep;
      c.save();
      c.translate(e.x, e.y);
      c.rotate(a);
      const arc = rise ? 0.81 - 1.42 * sweep : -0.54 + 0.92 * sweep;
      if (dual) {
        paint(c, img, 1, len, 0, 125 + 52 * sweep, 151 + 66 * sweep, 0, f);
        if (q)
          for (let k = -1; k <= 1; k += 2) paint(c, img, 0, len - 20, k * 8, 108, 186, arc * k, 0.67 * f, k < 0);
      } else {
        if (q)
          paint(
            c,
            img,
            0,
            len - 21,
            rise ? 22 : 0,
            108,
            rise ? 145 : 180,
            arc - 0.22 * s,
            rise ? 0.78 * f : 0.52 * f,
            rise,
          );
        if (rise) paint(c, img, 0, len - 3, 35 - 78 * sweep, 49, 185, -0.73, 0.85 * f, true);
        paint(c, img, 0, len, 0, 116 + 15 * sweep, 161 + 63 * sweep, arc, f, rise);
      }
      const power = dual ? 1.23 : 1;
      if (q === 2) {
        c.save();
        c.globalAlpha *= 0.66;
        paint(c, img, dual ? 1 : 0, len, 0, 132 * power, 201, dual ? 0 : arc, 0.62 * f, rise);
        paint(c, img, 5, 111, 0, 62 * power, 62 * power, r * 1.6, 0.92 * (1 - r) ** 2);
        c.restore();
      }
      for (let j = 0; j < (q === 2 ? 7 : q ? 4 : 2); j++) {
        const h = ((j % 3) + 1) * 4 * power,
          theta = (j * 0.32 - 0.93) * s;
        paint(
          c,
          img,
          3 + (j % 2),
          45 + (65 + 54 * r) * Math.cos(theta),
          107 * Math.sin(theta) + s * (r - 0.5) * 53,
          h,
          h * 0.73,
          theta + r * 5,
          f,
        );
      }
      c.restore();
    };

    window.CHERRIFT_SAKURA_DANCE_VFX = Object.freeze({ version: "r2", art, drawFootsteps });
  }
  ninja();
  succubus();
  sakura();
})();
