/* Painted Sakura Dance effects. The combat events own damage and combo order. */
(() => {
  "use strict";
  if (!window.CherriftGame || window.CHERRIFT_SAKURA_DANCE_VFX) return;

  const ID = "sakura_dance_cherry";
  const ROOT = "assets/effects/sakura_dance_cherry/";
  const ART = {
    sakuraDanceComboArt:"legendary_combo.webp?v=petal-traces-3",
    sakuraDanceSpinArt:"legendary_blossom_spin.webp",
    sakuraDanceTrailArt:"legendary_petal_steps.webp"
  };
  const FOOTPRINT_LIFE = .96;
  const FRAMES_PER_FOOTFALL = 3;
  const proto = CherriftGame.prototype;
  const trails = new WeakMap();
  const lowQuality = game => game.save?.settings?.effectQuality === "low";
  const clamp = value => Math.max(0, Math.min(1, value));

  if (typeof ImageAssets !== "undefined") {
    const loadAll = ImageAssets.prototype.loadAll;
    ImageAssets.prototype.loadAll = async function loadSakuraDanceEffects(...args) {
      const result = await loadAll.apply(this, args);
      await Promise.all(Object.entries(ART).map(([key, file]) => this.loadImage(key, ROOT + file)));
      return result;
    };
  }

  function cell(ctx, image, col, row, rows, width, height, half = null) {
    const sw = (image.naturalWidth || image.width) / 4;
    const sh = (image.naturalHeight || image.height) / rows;
    const split = half !== null;
    const crop = split ? sh / 2 : sh;
    const destinationHeight = split ? height / 2 : height;
    ctx.drawImage(image, col * sw, row * sh + (half === 1 ? crop : 0), sw, crop,
      -width / 2, half === 1 ? 0 : -height / 2, width, destinationHeight);
  }

  function stamp(ctx, image, frame, row, width, height, x, y, angle, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = true;
    cell(ctx, image, frame, row, 2, width, height);
    ctx.restore();
  }

  function spinHalf(ctx, image, effect, half) {
    const progress = clamp(effect.t / effect.life);
    const frame = Math.min(7, Math.floor(progress * 8));
    const radius = effect.radius || 188;
    const scale = 1 + .06 * progress;
    const alpha = clamp(progress * 14 + .28) * clamp((1 - progress) * 4);
    ctx.save();
    ctx.translate(effect.x, effect.y + 13);
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = true;
    cell(ctx, image, frame % 4, frame >> 2, 2, radius * 2.45 * scale, radius * 1.38 * scale, half);
    ctx.restore();
  }

  function slash(ctx, image, strike, frame, x, y, angle, alpha) {
    const row = Math.min(2, Math.max(0, strike || 0));
    const size = row === 2 ? 262 : 238;
    ctx.save();
    ctx.translate(x, y - 13);
    ctx.rotate(angle || 0);
    ctx.translate(36, 0);
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = true;
    cell(ctx, image, frame, row, 3, size, size * .85);
    ctx.restore();
  }

  const drawPlayer = proto.drawPlayer;
  proto.drawPlayer = function drawSakuraDanceEffects(ctx, player) {
    if (player?.skin !== ID) return drawPlayer.call(this, ctx, player);
    const image = this.assets?.get?.("sakuraDanceSpinArt");
    const spin = image && this.effects?.find(effect => effect.type === "blossom_spin_pulse");
    if (spin) spinHalf(ctx, image, spin, 0);
    const result = drawPlayer.call(this, ctx, player);
    if (spin) spinHalf(ctx, image, spin, 1);
    const attack = player.sakuraAttack;
    if (attack && !player.moving && !attack.hit && !(player.skillCastTimer > 0)) {
      const windup = clamp(attack.elapsed * 3 / attack.duration);
      const combo = windup > 0 && this.assets?.get?.("sakuraDanceComboArt");
      if (combo) slash(ctx, combo, attack.strike, 0, player.x, player.y, attack.angle, windup * .62);
    }
    return result;
  };

  const update = proto.update;
  proto.update = function updateSakuraDanceEffects(dt) {
    const result = update.call(this, dt);
    const player = this.player;
    if (player?.skin === ID && this.mode === "playing" && player.skillCastTimer > 0) {
      const spin = this.effects?.find(effect => effect.type === "blossom_spin_pulse");
      if (spin) {
        spin.x = player.x;
        spin.y = player.y;
      }
    }
    return result;
  };

  const drawEffect = proto.drawEffect;
  proto.drawEffect = function drawSakuraDanceEffect(ctx, effect) {
    if (effect.type === "sakura_dance_attack_arc") {
      const image = this.assets?.get?.("sakuraDanceComboArt");
      if (image) {
        const progress = clamp(effect.t / effect.life);
        const frame = Math.min(3, 1 + Math.floor(progress * 3));
        slash(ctx, image, effect.strike, frame, effect.x, effect.y, effect.angle, clamp((1 - progress) * 3));
        return;
      }
    }
    if (effect.type === "blossom_spin_pulse" && this.player?.skin === ID && this.assets?.get?.("sakuraDanceSpinArt")) return;
    if (effect.type === "sakura_dance_petal") {
      const image = this.assets?.get?.("sakuraDanceTrailArt");
      if (image) {
        const size = (effect.size || 3) * 5;
        stamp(ctx, image, 2, 0, size, size, effect.x, effect.y, effect.rotation || 0, 1 - clamp(effect.t / effect.life));
        return;
      }
    }
    return drawEffect.call(this, ctx, effect);
  };

  const movePlayer = proto.movePlayer;
  proto.movePlayer = function moveSakuraDanceEffects(vector, dt) {
    const player = this.player;
    if (player?.skin !== ID || this.mode !== "playing" || !(dt > 0) || !this.assets?.get?.("sakuraDanceTrailArt")) {
      return movePlayer.call(this, vector, dt);
    }
    const {x, y} = player;
    const previousStride = player.sakuraStride || 0;
    const result = movePlayer.call(this, vector, dt);
    if (this.player !== player) return result;
    const dx = player.x - x;
    const dy = player.y - y;
    const travelled = Math.hypot(dx, dy);
    if (travelled <= .01) return result;

    const fps = this.activeSkinConfig().states.walk.fps;
    const before = previousStride * fps / FRAMES_PER_FOOTFALL;
    const after = player.sakuraStride * fps / FRAMES_PER_FOOTFALL;
    if (!(after > before)) return result;

    let marks = trails.get(player);
    const first = Math.floor(before) + (marks ? 1 : 0);
    const last = Math.floor(after);
    if (first > last) return result;
    if (!marks) {
      marks = [];
      trails.set(player, marks);
    }
    const capacity = lowQuality(this) ? 3 : 6;
    const now = this.time ?? this.t ?? 0;
    const angle = Math.atan2(dy, dx);
    for (let contact = Math.max(first, last - capacity + 1); contact <= last; contact++) {
      const fraction = clamp((contact - before) / (after - before));
      const row = contact % 2;
      const side = row ? 8 : -8;
      marks.push({
        x:x + dx * fraction - dy / travelled * side,
        y:y + dy * fraction + dx / travelled * side + 25,
        angle, time:now, row
      });
    }
    if (marks.length > capacity) marks.splice(0, marks.length - capacity);
    return result;
  };

  function drawFootsteps(game, ctx) {
    const marks = game.player && trails.get(game.player);
    if (!marks?.length) return;
    const image = game.assets?.get?.("sakuraDanceTrailArt");
    if (!image) return;
    const now = game.time ?? game.t ?? 0;
    while (marks.length && now - marks[0].time >= FOOTPRINT_LIFE) marks.shift();
    for (const mark of marks) {
      const progress = clamp((now - mark.time) / FOOTPRINT_LIFE);
      const frame = Math.min(3, Math.floor(progress * 4));
      stamp(ctx, image, frame, mark.row, 68, 49, mark.x, mark.y, mark.angle, 1 - progress * progress);
    }
  }

  const drawGround = proto.drawGround;
  proto.drawGround = function drawSakuraDanceTrail(ctx, ...args) {
    const result = drawGround.call(this, ctx, ...args);
    drawFootsteps(this, ctx);
    return result;
  };

  window.CHERRIFT_SAKURA_DANCE_VFX = Object.freeze({art:ART, drawFootsteps});
})();
