/* Holdfátyol / Moonveil. Uses the existing Succubus combat events and motion. */
(() => {
  'use strict';
  if (!window.CherriftGame || window.CHERRIFT_SUCCUBUS_CRIMSON_HUNGER) return;

  const ID = 'succubus_cherry';
  const VERSION = '1130-succubus-moonveil-buffs';
  const COMBAT_ART_VERSION = '1129-succubus-moonveil';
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
  const statuses = {
    moonveilBasicHit: ROOT + 'basic_hit_combo.png',
    moonveilSoulHit: ROOT + 'soul_drain_hit.png',
    moonveilHeal: ROOT + 'healing_bloom.png',
    moonveilShield: ROOT + 'soul_shield_loop.png'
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
      await Promise.all([
        ...Object.entries(sources).map(([key, path]) =>
          this.loadImage(key, key === 'crimsonAtlas' ? path : path + '?v=' + COMBAT_ART_VERSION)),
        ...Object.entries(statuses).map(([key, path]) => this.loadImage(key, path + '?v=' + VERSION))
      ]);
      return result;
    };
  }

  function state(game) {
    let visual = states.get(game);
    if (visual?.player !== game.player) {
      visual = {player: game.player, distance: 0, foot: 1, prints: [], shieldAge: 0, shieldFade: 0};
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
    const shielded = (player.soulShield || 0) > 0;
    visual.shieldFade = clamp(visual.shieldFade + dt * (shielded ? 1 / .15 : -1 / .24));
    visual.shieldAge = visual.shieldFade > 0 ? visual.shieldAge + dt : 0;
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

    const visual = state(this);
    for (const mark of visual.prints) {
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
    const shielded = (player.soulShield || 0) > 0;
    const envelope = Math.max(visual.shieldFade, shielded ? .16 : 0);
    if (envelope > 0) {
      const charge = clamp(((player.__succubusShieldFxUntilV095 || 0) - (this.t || 0)) / .9);
      const phase = ((visual.shieldAge * 6) % 6) / 5;
      const image = this.assets?.get?.('moonveilShield');
      const opacity = envelope * (.56 + .24 * charge);
      // Crossfade the last painted pose back to the first on the gameplay clock.
      const wrap = Math.max(0, phase * 5 - 5);
      if (animate(ctx, image, player.x, player.y - 24, 132, 145, 0, opacity * (1 - wrap), phase)) {
        if (wrap > .001) paint(ctx, image, player.x, player.y - 24, 132, 145, 0, opacity * wrap, 0, 6);
      } else {
        drawAtlas(ctx, this, 'shield', player.x, player.y - 24, 135, 145, 0, opacity);
      }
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
    if (type === 'succubus_heal_v095') {
      const player = this.player;
      const x = player?.skin === ID ? player.x : effect.x;
      const y = player?.skin === ID ? player.y - 26 : effect.y;
      if (animate(ctx, assets?.get?.('moonveilHeal'), x, y - progress * 42,
        46 + progress * 18, 54 + progress * 12, 0, .85 * clamp((1 - progress) / .22), progress)) return;
    }
    if (type === 'succubus_claw_mark_v095' || type === 'succubus_ranged_hit_v095') {
      const soul = effect.soul === true;
      const melee = type === 'succubus_claw_mark_v095';
      const size = (soul ? 57 : melee ? 47 : 43) + progress * 17;
      const alpha = clamp((1 - progress) / .24);
      const phase = progress < .32 ? progress * 1.42 : .455 + (progress - .32) * .80;
      const image = assets?.get?.(soul ? 'moonveilSoulHit' : 'moonveilBasicHit');
      const contactOffset = soul || melee ? 0 : size * .19;
      if (animate(ctx, image, effect.x - Math.cos(angle) * contactOffset,
        effect.y - 4 - Math.sin(angle) * contactOffset, size, size * (melee ? .76 : .89), angle, alpha,
        phase, soul ? 6 : 3, soul || melee ? 0 : 3, 6)) return;
      if (animate(ctx, assets?.get?.('moonveilHit'), effect.x, effect.y - 4, size, size, angle, alpha, phase)) return;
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

  window.CHERRIFT_SUCCUBUS_CRIMSON_HUNGER = Object.freeze({version: VERSION,sources: {...sources, ...statuses}});
})();
