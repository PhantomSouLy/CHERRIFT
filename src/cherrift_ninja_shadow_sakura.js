/* Ninja Cherry's generated effects. Combat still supplies the hit times and shot directions. */
(() => {
  'use strict';
  if (!window.CherriftGame || window.CHERRIFT_NINJA_SHADOW_SAKURA) return;

  const ID = 'ninja_cherry';
  const VERSION = '1128-ninja-vortex';
  const proto = window.CherriftGame.prototype;
  const states = new WeakMap();
  const low = game => game.save?.settings?.effectQuality === 'low';
  const clamp = value => Math.max(0, Math.min(1, value));
  const ready = image => image?.complete && image.naturalWidth && image.naturalHeight;
  const assets = {};

  const sources = Object.fromEntries(['katana', 'vortex', 'ground', 'shuriken', 'trail', 'impact'].map(name =>
    [name, 'assets/effects/ninja_shadow_sakura/shadow_vortex_' + name + '.png?v=' + VERSION]));
  Object.assign(sources, {
    katanaRing:'assets/effects/ninja_shadow_sakura/katana_spin_ring192.png?v=1129-ninja-ring',
    basicSlash:'assets/effects/ninja_shadow_sakura/katana_double_cut192.png?v=1129-ninja-attacks',
    throwFlash:'assets/effects/ninja_shadow_sakura/shuriken_release_flash.png?v=1129-ninja-attacks'
  });
  if (typeof ImageAssets !== 'undefined') {
    ImageAssets.onSkinPrepare(ID, gameAssets => Promise.all(Object.entries(sources).map(async ([name, src]) => {
      const key = 'ninjaShadow_' + name;
      await gameAssets.loadImage(key, src);
      assets[name] = gameAssets.get(key);
    })));
  } else if (typeof Image === 'function') {
    // The standalone animation fixture supplies its own image loader.
    for (const [name, src] of Object.entries(sources)) {
      const image = new Image();
      image.decoding = 'async';
      image.src = src;
      assets[name] = image;
    }
  }

  function paint(c, name, x, y, width, height, angle, opacity, frame = 0, count = 1) {
    const image = assets[name];
    if (!ready(image) || opacity <= 0) return;
    const cell = image.naturalWidth / count;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.globalAlpha *= opacity;
    c.drawImage(image, frame * cell, 0, cell, image.naturalHeight,
      -width / 2, -height / 2, width, height);
    c.restore();
  }

  function animate(c, name, offset, frames, total, progress, x, y, width, height, angle, opacity) {
    const phase = clamp(progress) * (frames - 1);
    const frame = Math.floor(phase);
    const blend = phase - frame;
    paint(c, name, x, y, width, height, angle, opacity * (1 - blend), offset + frame, total);
    if (blend > .001) {
      paint(c, name, x, y, width, height, angle, opacity * blend, offset + frame + 1, total);
    }
  }

  function getState(game) {
    let state = states.get(game);
    if (state?.player !== game.player) {
      state = {player: game.player, dust: [], ghosts: [], step: 0, echo: 0, foot: 1};
      states.set(game, state);
    }
    return state;
  }

  const skill = proto.skill;
  proto.skill = function skillShadowVortex(...args) {
    const player = this.player;
    if (player?.skin !== ID) return skill.apply(this, args);
    const readyToCast = !(player.skillTimer > 0);
    const start = this.effects.length;
    const result = skill.apply(this, args);
    this.effects = this.effects.filter((effect, index) => {
      if (index < start) return true;
      if (effect.type === 'skillPulseV085') return false;
      if (effect.type === 'shuriken_storm') effect.type = 'ninjaShadowStorm';
      return true;
    });
    if (readyToCast && player === this.player && player.ninjaSkillKind === 'katana' && player.skillCastTimer > 0) {
      const closeAt = player.skillCastDuration * .88;
      this.effects.push({type: 'ninjaKatanaRing', x: player.x, y: player.y, t: 0,
        closeAt, life: closeAt + .43});
    }
    return result;
  };

  const update = proto.update;
  proto.update = function updateShadowVortex(dt) {
    const player = this.player;
    const playing = this.mode === 'playing';
    const x = player?.x, y = player?.y;
    const result = update.call(this, dt);
    if (!playing || this.mode !== 'playing' || player?.skin !== ID || player !== this.player || !(dt > 0)) return result;

    const state = getState(this);
    const ring = this.effects.find(effect => effect.type === 'ninjaKatanaRing');
    if (ring && player.skillCastTimer > 0) {
      ring.x = player.x;
      ring.y = player.y;
    }
    state.ghosts = state.ghosts.filter(ghost => (ghost.age += dt) < .18);
    state.dust = state.dust.filter(puff => (puff.age += dt) < .36);
    this.effects = this.effects.filter(effect => effect.type !== 'motionTrailV085' && effect.type !== 'skillPulseV085');

    const dx = player.x - x, dy = player.y - y;
    const distance = Math.hypot(dx, dy);
    if (!player.moving || distance < .01 || distance > 130) {
      state.step = 0;
      state.echo = 0;
      return result;
    }

    const boosted = player.ninjaSpeedBuff > 0;
    const step = 28;
    const angle = Math.atan2(dy, dx);
    const quality = low(this);
    for (let offset = step - state.step; offset <= distance; offset += step) {
      state.foot *= -1;
      const f = offset / distance;
      state.dust.push({
        x: x + dx * f - dy / distance * state.foot * 5,
        y: y + dy * f + 26 + dx / distance * state.foot * 4,
        angle: Math.sin(angle) * .14, age: dt * (1 - f), boosted
      });
    }
    state.step = (state.step + distance) % step;
    state.dust = state.dust.slice(quality ? -4 : -8);

    const spacing = boosted ? 20 : 31;
    state.echo += distance;
    if (state.echo >= spacing) {
      state.echo %= spacing;
      state.ghosts.push({age: 0, opacity: boosted ? .20 : .10, player: {...player, x, y,
        ninjaChibiAttack: player.ninjaChibiAttack ? {...player.ninjaChibiAttack} : null}});
      state.ghosts = state.ghosts.slice(quality ? -1 : -2);
    }
    return result;
  };

  function groundEffects(game, c, player, state) {
    for (const effect of game.effects) {
      if (effect.type !== 'ninjaShadowStorm') continue;
      const progress = clamp(effect.t / effect.life);
      const size = 255 * (.55 + .60 * progress);
      const opacity = clamp((1 - progress) * 2.6) * (low(game) ? .83 : 1);
      animate(c, 'vortex', 0, 6, 6, progress, effect.x, effect.y + 24,
        size, size * .56, 0, opacity);
      animate(c, 'vortex', 0, 6, 6, clamp(progress * 1.13 + .10), effect.x, effect.y + 24,
        size * .47, size * .26, 0, opacity * .84);
    }
    for (const puff of state.dust) {
      const progress = clamp(puff.age / .36);
      const size = (puff.boosted ? 43 : 34) * (.65 + progress * .58);
      animate(c, 'ground', 0, 3, 6, progress, puff.x, puff.y, size, size * .64,
        puff.angle, (puff.boosted ? .85 : .69) * (1 - progress));
    }
    const idle = (player.ninjaChibiIdle || 0) % 3.8;
    if (idle >= 1.25 && idle < 2.03) {
      const progress = (idle - 1.25) / .78;
      animate(c, 'ground', 3, 3, 6, progress, player.x + 12, player.y + 24,
        46, 34, 0, Math.sin(progress * Math.PI) * (low(game) ? .41 : .65));
    }
  }

  const drawGround = proto.drawGround;
  proto.drawGround = function drawGroundShadowVortex(c, ...args) {
    const result = drawGround.call(this, c, ...args);
    const player = this.player;
    if (player?.skin === ID) groundEffects(this, c, player, getState(this));
    return result;
  };

  function drawKatanaRing(c, ring, front) {
    if (!ready(assets.katanaRing) || ring.t >= ring.life) return;
    const age = ring.t;
    const holdUntil = ring.closeAt + .10;
    const dissolve = clamp((age - holdUntil) / (ring.life - holdUntil));
    const progress = age < ring.closeAt ? .6 * age / ring.closeAt : .6 + .4 * dissolve;
    const opacity = clamp(age / .030) * clamp((ring.life - age) / .13);
    const width = 312 * (1 + .065 * dissolve);
    const height = 154 * (1 + .065 * dissolve);
    const y = ring.y + 10;
    // Put the far edge behind the character and the near edge in front.
    c.save();
    c.beginPath();
    c.rect(ring.x - width / 2, front ? y : y - height / 2, width, height / 2);
    c.clip();
    animate(c, 'katanaRing', 0, 6, 6, progress, ring.x, y, width, height, 0, opacity);
    c.restore();
  }

  const drawPlayer = proto.drawPlayer;
  proto.drawPlayer = function drawPlayerShadowVortex(c, player) {
    if (player === this.player && player?.skin === ID) {
      for (const ghost of getState(this).ghosts) {
        c.save();
        c.globalAlpha *= ghost.opacity * (1 - ghost.age / .18);
        drawPlayer.call(this, c, ghost.player);
        c.restore();
      }
    }
    const ring = player === this.player && player?.skin === ID
      ? this.effects.find(effect => effect.type === 'ninjaKatanaRing') : null;
    if (ring) drawKatanaRing(c, ring, false);
    const result = drawPlayer.call(this, c, player);
    if (ring) drawKatanaRing(c, ring, true);
    return result;
  };

  const drawBullet = proto.drawBullet;
  proto.drawBullet = function drawBulletShadowVortex(c, bullet) {
    if (bullet?.style !== 'ninja_shuriken' || !ready(assets.shuriken)) return drawBullet.call(this, c, bullet);

    const basic = bullet.ninjaEpicThrow;
    const angle = Math.atan2(bullet.vy, bullet.vx);
    const opacity = clamp(bullet.life / .12);
    const length = Math.min(basic ? 76 : 137, bullet.ninjaTravel || 0);
    if (length > 8) {
      const offset = length / 2 + 3;
      paint(c, 'trail', bullet.x - Math.cos(angle) * offset, bullet.y - Math.sin(angle) * offset,
        length, basic ? 13 : 17, angle, opacity * (basic ? .76 : .90));
    }
    const size = basic ? 27 : 30;
    paint(c, 'shuriken', bullet.x, bullet.y, size, size, bullet.spin || 0, opacity);
  };

  const drawEffect = proto.drawEffect;
  proto.drawEffect = function drawEffectShadowVortex(c, effect) {
    if (effect?.type === 'ninjaShadowStorm' || effect?.type === 'ninjaKatanaRing') return;
    if (effect?.type === 'ninja_melee_arc') {
      const angle = effect.angle || 0;
      const progress = clamp(effect.t / effect.life);
      const reach = 51 + progress * 9;
      const newSheet = ready(assets.basicSlash);
      const frames = newSheet ? 6 : 3;
      const offset = effect.side === 1 ? frames : 0;
      // Reach the bright cut early so its smoke is already fading at the next hit.
      const phase = progress < .26 ? .4 * progress / .26 : .4 + .6 * (progress - .26) / .74;
      animate(c, newSheet ? 'basicSlash' : 'katana', offset, frames, frames * 2, phase,
        effect.x + Math.cos(angle) * reach, effect.y - 10 + Math.sin(angle) * reach,
        126 + progress * 12, 106 + progress * 8, angle, clamp((1 - progress) / .26));
      return;
    }
    if (effect?.type === 'ninjaBasicThrowFlash') {
      const progress = clamp(effect.t / effect.life);
      animate(c, 'throwFlash', 0, 6, 6, progress, effect.x, effect.y,
        52 + 12 * progress, 27 + 8 * progress, effect.angle, .9 * clamp((1 - progress) / .25));
      return;
    }
    if ((effect?.type === 'ninjaEpicHit' || (effect?.type === 'poison_hit' && this.player?.skin === ID)) &&
        ready(assets.impact)) {
      const progress = clamp(effect.t / effect.life);
      const size = 23 + progress * 19;
      paint(c, 'impact', effect.x, effect.y - 5, size, size * .7, effect.angle || 0, (1 - progress) ** 1.5);
      return;
    }
    return drawEffect.call(this, c, effect);
  };

  window.CHERRIFT_NINJA_SHADOW_SAKURA = Object.freeze({version: VERSION});
})();
