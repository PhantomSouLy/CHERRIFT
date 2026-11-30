/* Holdfátyol / Moonveil. Uses the existing Succubus combat events and motion. */
(() => {
  'use strict';
  if (!window.CherriftGame || window.CHERRIFT_SUCCUBUS_CRIMSON_HUNGER) return;

  const ID = 'succubus_cherry';
  const VERSION = '1129-succubus-moonveil';
  const ROOT = 'assets/effects/succubus_moonveil/';
  const sources = {
    crimsonAtlas: 'assets/effects/succubus_crimson_hunger/atlas.png?v=1028-succubus-crimson1',
    moonveilClaws: ROOT + 'claw_combo.png',
    moonveilWave: ROOT + 'wing_wave.png',
    moonveilWisp: ROOT + 'shadow_wisp.png',
    moonveilRibbon: ROOT + 'spirit_ribbon.png',
    moonveilVeil: ROOT + 'ground_veil.png',
    moonveilHit: ROOT + 'spirit_impact.png'
  };
  const proto = window.CherriftGame.prototype;
  const states = new WeakMap();
  const flight = new WeakMap();
  const seen = new WeakSet();
  const low = game => game.save?.settings?.effectQuality === 'low';
  const clamp = value => Math.max(0, Math.min(1, value));

  if (typeof ImageAssets !== 'undefined') {
    const loadAll = ImageAssets.prototype.loadAll;
    ImageAssets.prototype.loadAll = async function loadMoonveil(...args) {
      const result = await loadAll.apply(this, args);
      await Promise.all(Object.entries(sources).map(([key, path]) =>
        this.loadImage(key, key === 'crimsonAtlas' ? path : path + '?v=' + VERSION)));
      return result;
    };
  }

  function state(game) {
    let visual = states.get(game);
    if (visual?.player !== game.player) {
      visual = {player: game.player, distance: 0, foot: 1, prints: []};
      states.set(game, visual);
    }
    return visual;
  }

  // These two established sprites cover the existing shield and footstep cues.
  const regions = {shield: [.01, .67, .37, .30], footprint: [.40, .765, .30, .13]};
  function drawAtlas(ctx, game, key, x, y, width, height, angle, alpha) {
    const image = game.assets?.get?.('crimsonAtlas');
    if (!image || alpha <= 0) return;
    const iw = image.naturalWidth || image.width;
    const ih = image.naturalHeight || image.height;
    const [sx, sy, sw, sh] = regions[key];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha *= alpha;
    ctx.drawImage(image, sx * iw, sy * ih, sw * iw, sh * ih, -width / 2, -height / 2, width, height);
    ctx.restore();
  }

  function paint(ctx, image, x, y, width, height, angle, alpha, frame = 0, count = 1, pivot = .5) {
    if (!image || alpha <= 0 || width <= 0 || height <= 0) return false;
    const cell = (image.naturalWidth || image.width) / count;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha *= alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image, frame * cell, 0, cell, image.naturalHeight || image.height,
      -width * pivot, -height / 2, width, height);
    ctx.restore();
    return true;
  }

  function animate(ctx, image, x, y, width, height, angle, alpha, progress, count = 6, offset = 0, total = count) {
    if (!image) return false;
    const phase = clamp(progress) * (count - 1);
    const cell = Math.floor(phase);
    const blend = phase - cell;
    paint(ctx, image, x, y, width, height, angle, alpha * (1 - blend), offset + cell, total);
    if (blend > .001) paint(ctx, image, x, y, width, height, angle, alpha * blend, offset + cell + 1, total);
    return true;
  }

  function siphons(game, before, hp, shield) {
    const player = game.player;
    if (player?.skin !== ID || !(player.hp > hp || (player.soulShield || 0) > shield)) return;
    const hits = (game.effects || []).filter(effect => !before.has(effect) && !seen.has(effect) &&
      (effect.type === 'succubus_claw_mark_v095' || effect.type === 'succubus_ranged_hit_v095'));
    for (const hit of hits.slice(0, low(game) ? 3 : 6)) {
      seen.add(hit);
      game.effects.push({type: 'crimsonSiphon', x: hit.x, y: hit.y, targetX: player.x, targetY: player.y - 18,
        soul: hit.soul === true, t: 0, life: hit.soul ? .56 : .31});
    }
  }

  const updateBullets = proto.updateBullets;
  proto.updateBullets = function updateMoonveilBullets(dt) {
    const player = this.player;
    if (player?.skin !== ID) return updateBullets.call(this, dt);
    const old = new Set(this.effects || []);
    const hp = player.hp, shield = player.soulShield || 0;
    for (const bullet of this.bullets || []) {
      if (!bullet.succubusV095 || bullet.launchDelay > 0 || flight.has(bullet)) continue;
      flight.set(bullet, [{x: bullet.x, y: bullet.y}]);
    }
    const result = updateBullets.call(this, dt);
    if (this.player !== player) return result;
    for (const bullet of this.bullets || []) {
      if (!bullet.succubusV095 || bullet.launchDelay > 0) continue;
      const trail = flight.get(bullet) || [];
      const last = trail[trail.length - 1];
      if (!last || Math.hypot(bullet.x - last.x, bullet.y - last.y) >= 12) {
        trail.push({x: bullet.x, y: bullet.y});
        if (trail.length > 16) trail.shift();
      }
      flight.set(bullet, trail);
    }
    siphons(this, old, hp, shield);
    return result;
  };

  const update = proto.update;
  proto.update = function updateMoonveil(dt) {
    const player = this.player;
    if (player?.skin !== ID) return update.call(this, dt);
    const x = player.x, y = player.y, playing = this.mode === 'playing';
    const hp = player.hp, shield = player.soulShield || 0;
    const old = new Set(this.effects || []);
    const result = update.call(this, dt);
    if (!playing || this.mode !== 'playing' || this.player !== player || !(dt > 0)) return result;
    siphons(this, old, hp, shield);
    const visual = state(this);
    const distance = Math.hypot(player.x - x, player.y - y);
    visual.prints = visual.prints.filter(mark => (mark.age += dt) < mark.life);
    if (player.moving && distance > .01) {
      visual.distance += distance;
      if (visual.distance >= 34) {
        visual.distance %= 34;
        visual.foot *= -1;
        const angle = Math.atan2(player.y - y, player.x - x);
        visual.prints.push({x: player.x - Math.sin(angle) * visual.foot * 6,
          y: player.y + 27 + Math.cos(angle) * visual.foot * 5, angle, age: 0, life: .48});
        visual.prints = visual.prints.slice(low(this) ? -3 : -6);
      }
    } else {
      visual.distance = 0;
    }
    return result;
  };

  function tail(ctx, image, points, width, alpha, quality) {
    if (!image || points.length < 2) return;
    const end = points.length - 1;
    const segments = Math.min(quality, end);
    for (let i = 0; i < segments; i++) {
      const first = points[Math.round(i * end / segments)];
      const last = points[Math.round((i + 1) * end / segments)];
      const dx = last.x - first.x, dy = last.y - first.y;
      const length = Math.hypot(dx, dy);
      if (length < 2) continue;
      const phase = (i + 1) / segments;
      const iw = image.naturalWidth || image.width;
      const ih = image.naturalHeight || image.height;
      const sx = iw * i / segments;
      // Adjacent source slices share a small overlap so the ribbon reads continuously.
      ctx.save();
      ctx.translate((first.x + last.x) / 2, (first.y + last.y) / 2);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.globalAlpha *= alpha * (.57 + phase * .43);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(image, sx, 0, Math.min(iw - sx, iw / segments + 1), ih,
        -length / 2 - 1, -width / 2, length + 2, width);
      ctx.restore();
    }
  }

  const drawPlayer = proto.drawPlayer;
  proto.drawPlayer = function drawMoonveilPlayer(ctx, player) {
    if (player?.skin !== ID) return drawPlayer.call(this, ctx, player);

    for (const mark of state(this).prints) {
      drawAtlas(ctx, this, 'footprint', mark.x, mark.y, 33, 12, mark.angle, (1 - mark.age / mark.life) * .68);
    }
    const veil = this.assets?.get?.('moonveilVeil');
    for (const effect of this.effects || []) {
      if (effect.type !== 'succubus_skill_burst_v095') continue;
      const progress = clamp((effect.t || 0) / (effect.life || .64));
      const fade = clamp((1 - progress) / .24);
      animate(ctx, veil, effect.x, effect.y + 36, 184 + progress * 31, 96 + progress * 18,
        0, fade * .92, progress);
    }
    const remaining = (player.__succubusShieldFxUntilV095 || 0) - (this.t || 0);
    if (remaining > 0) {
      const age = Math.max(0, (this.t || 0) - (player.__succubusShieldFxStartV095 || 0));
      drawAtlas(ctx, this, 'shield', player.x, player.y - 24, 135, 145, 0,
        .65 * clamp(Math.min(age / .16, remaining / .28)));
    }
    return drawPlayer.call(this, ctx, player);
  };

  const drawBullet = proto.drawBullet;
  proto.drawBullet = function drawMoonveilBullet(ctx, bullet) {
    if (!bullet?.succubusV095) return drawBullet.call(this, ctx, bullet);
    if (bullet.launchDelay > 0) return;
    const soul = bullet.style === 'succubus_soul_v095';
    if (!soul && bullet.style !== 'succubus_ranged_v095') return drawBullet.call(this, ctx, bullet);

    const art = this.assets?.get?.(soul ? 'moonveilWisp' : 'moonveilWave');
    if (!art) return drawBullet.call(this, ctx, bullet);
    const angle = Math.atan2(bullet.vy || 0, bullet.vx || 0);
    const age = Math.max(0, (bullet.maxLife || 1) - bullet.life);
    const fade = clamp(bullet.life / .18);
    const launch = .76 + .24 * clamp(age / .085);
    const pulse = soul ? 1 + Math.sin(age * 18 + (bullet.phase || 0)) * .07 : 1;
    const points = flight.get(bullet) || [];
    const recent = points.slice(soul ? -10 : -7);
    const tip = recent[recent.length - 1];
    if (!tip || Math.hypot(bullet.x - tip.x, bullet.y - tip.y) > .5) recent.push({x: bullet.x, y: bullet.y});
    tail(ctx, this.assets?.get?.('moonveilRibbon'), recent, soul ? 18 : 21,
      fade * (soul ? .88 : .67), low(this) ? 2 : soul ? 5 : 3);
    return paint(ctx, art, bullet.x, bullet.y, (soul ? 55 : 91) * launch * pulse,
      (soul ? 34 : 45) * launch * pulse, angle, fade, 0, 1, .76);
  };

  function returnPoint(effect, player, t) {
    const targetX = player?.x ?? effect.targetX;
    const targetY = (player?.y ?? effect.targetY + 18) - 18;
    const dx = targetX - effect.x, dy = targetY - effect.y;
    const dip = Math.min(effect.soul ? 82 : 40, Math.hypot(dx, dy) * .33);
    return {x: effect.x + dx * t, y: effect.y + dy * t + Math.sin(t * Math.PI) * dip};
  }

  const drawEffect = proto.drawEffect;
  proto.drawEffect = function drawMoonveilEffect(ctx, effect) {
    const type = effect?.type;
    if (type === 'succubusSiphonV091' && this.player?.skin === ID) return;
    if (type === 'succubus_skill_burst_v095' || type === 'succubus_overheal_v095') return;
    const progress = clamp((effect?.t || 0) / (effect?.life || .4));
    const angle = effect?.angle || 0;
    const assets = this.assets;
    if (type === 'succubus_melee_slash_v095') {
      const phase = progress < .31 ? .5 * progress / .31 : .5 + .5 * (progress - .31) / .69;
      const side = effect.strikePhase === 1;
      const distance = 54 + progress * 12;
      const tilt = angle + (side ? .10 : -.12);
      if (animate(ctx, assets?.get?.('moonveilClaws'),
        effect.x + Math.cos(angle) * distance, effect.y + Math.sin(angle) * distance + (side ? 12 : -10),
        131 + 13 * progress, 96 + 8 * progress, tilt, clamp((1 - progress) / .28), phase,
        3, side ? 3 : 0, 6)) return;
    }
    if (type === 'succubus_claw_mark_v095' || type === 'succubus_ranged_hit_v095' || type === 'succubus_heal_v095') {
      const heal = type === 'succubus_heal_v095';
      const size = (heal ? 27 : effect.soul ? 51 : 40) + progress * 18;
      const x = effect.x - Math.cos(angle) * size * .22;
      const y = effect.y - Math.sin(angle) * size * .22 - (heal ? progress * 14 : 4);
      if (animate(ctx, assets?.get?.('moonveilHit'), x, y, size, size, angle,
        clamp((1 - progress) / .27) * (heal ? .65 : 1), progress)) return;
    }
    if (type === 'crimsonSiphon') {
      const ribbon = assets?.get?.('moonveilRibbon');
      const end = 1 - (1 - progress) ** 1.35;
      const from = Math.max(0, end - (effect.soul ? .64 : .57));
      const detail = low(this) ? 4 : 8;
      const points = Array.from({length: detail + 1}, (_, i) =>
        returnPoint(effect, this.player, from + (end - from) * i / detail));
      tail(ctx, ribbon, points, effect.soul ? 25 : 15,
        clamp(progress / .12) * clamp((1 - progress) / .18) * (effect.soul ? 1 : .74), detail);
      return;
    }
    return drawEffect.call(this, ctx, effect);
  };

  window.CHERRIFT_SUCCUBUS_CRIMSON_HUNGER = Object.freeze({version: VERSION,sources: {...sources}});
})();
