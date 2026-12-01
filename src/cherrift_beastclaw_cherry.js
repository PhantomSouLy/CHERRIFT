/* Beastclaw Cherry presentation. The existing runtime owns combat and Savage Rend. */
(() => {
  "use strict";

  const id = "beastclaw_cherry";
  const playerConfig = window.CHERRIFT_CONFIG?.player;
  const config = playerConfig?.skins?.[id];
  const proto = window.CherriftGame?.prototype;
  if (!config || !proto || window.CHERRIFT_BEASTCLAW_CHERRY) return;

  const size = 192;
  const pivot = {x:96, y:182};
  const directions = ["right", "down_right", "down", "down_left", "left", "up_left", "up", "up_right"];
  const root = "assets/player/cherry_skins/beastclaw_cherry/sheets192";
  let steelWave;
  ImageAssets.onSkinPrepare(id, async assets => {
    await assets.loadImage("beastclawSteelWave", "assets/effects/beastclaw_cherry/steel_wave.webp?v=1129");
    steelWave = assets.get("beastclawSteelWave");
  });
  const attackWave = {life:.30, width:.72, height:.98, sweep:.14, dust:5};
  const attackSweep = {...attackWave, sweep:-.32};
  const skillWave = {life:.61, width:.98, height:1.44, sweep:.23, dust:11};
  const nextAttackWave = new WeakMap();
  const poses = new Map();
  const imageIds = new WeakMap();
  let nextImageId = 0;
  const legacyStates = config.states;
  const animation = {
    idle:{...legacyStates.idle, loop:true},
    walk:{...legacyStates.walk, loop:true},
    attack:{...legacyStates.attack, loop:false},
    walk_attack:{...legacyStates.attack, loop:false},
    skill:{...legacyStates.skill, loop:false}
  };

  config.states = Object.fromEntries(Object.entries(animation).map(([name, state]) => [
    name, {
      ...state,
      pivot,
      dirs:Object.fromEntries(directions.map(dir => [dir, `${root}/${id}_${name}_${dir}.png?v=beastclaw-v2`]))
    }
  ]));

  function directionForAngle(angle) {
    return directions[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
  }

  function drawPose(context, sprite, state, elapsed, x, y, width, height, reducedMotion) {
    const phase = Math.max(0, elapsed * state.fps);
    const tick = Math.floor(phase);
    const frame = state.loop ? tick % state.frames : Math.min(state.frames - 1, tick);
    const next = state.loop ? (frame + 1) % state.frames : Math.min(state.frames - 1, frame + 1);
    const steps = Math.min(12, Math.ceil(60 / state.fps));
    const mixStep = reducedMotion ? 0 : Math.round((phase - tick) * steps);
    if (frame === next || mixStep === 0 || mixStep === steps) {
      context.drawImage(sprite, (mixStep === steps ? next : frame) * size, 0, size, size, x, y, width, height);
      return;
    }

    // Composite onto transparent art so overlapping opaque poses stay opaque.
    // Cache each blend separately for the shared silhouette shadow renderer.
    if (!imageIds.has(sprite)) imageIds.set(sprite, ++nextImageId);
    const key = `${imageIds.get(sprite)}/${frame}/${mixStep}`;
    let pose = poses.get(key);
    if (pose) {
      poses.delete(key);
    } else {
      if (poses.size >= 96) poses.delete(poses.keys().next().value);
      pose = document.createElement("canvas");
      pose.width = pose.height = size;
      const layer = pose.getContext("2d");
      const mix = mixStep / steps;
      layer.globalAlpha = 1 - mix;
      layer.drawImage(sprite, frame * size, 0, size, size, 0, 0, size, size);
      layer.globalCompositeOperation = "lighter";
      layer.globalAlpha = mix;
      layer.drawImage(sprite, next * size, 0, size, size, 0, 0, size, size);
    }
    poses.set(key, pose);
    context.drawImage(pose, x, y, width, height);
  }

  for (const [method, skill] of [["autoFire", false], ["skill", true]]) {
    const previous = proto[method];
    proto[method] = function(...args) {
      const player = this.player;
      if (player?.skin !== id) return previous.apply(this, args);
      const before = this.effects.length;
      const result = previous.apply(this, args);
      const profile = skill ? skillWave : nextAttackWave.get(player) || attackWave;
      let emittedSlash = false;
      for (let i = before; i < this.effects.length; i++) {
        const effect = this.effects[i];
        if (effect.type !== "slash") continue;
        effect.beastclawSteelWave = profile;
        effect.life = profile.life;
        effect.light = {color:"#c5d5ef", radius:skill ? 115 : 60, intensity:skill ? .28 : .14};
        emittedSlash = true;
      }
      if (!skill && emittedSlash) nextAttackWave.set(player, profile === attackWave ? attackSweep : attackWave);
      return result;
    };
  }

  function drawDust(ctx, effect, profile, t) {
    const dustAge = Math.max(0, (t - .08) / .92);
    if (dustAge === 0) return;
    const spread = 1 - (1 - dustAge) ** 2;
    const r = effect.r;
    ctx.save();
    ctx.translate(effect.x, effect.y + 7);
    ctx.rotate(effect.a);
    ctx.globalAlpha *= Math.min(1, dustAge * 10) * (1 - dustAge) ** 1.55;
    for (let i = 0; i < profile.dust; i++) {
      const lane = i / (profile.dust - 1) * 2 - 1;
      const x = r * (.26 + spread * .59 - .29 * lane * lane);
      const y = r * lane * (.15 + spread * .43);
      const size = (5 + (i * 7 % 6)) * (.62 + 1.3 * spread);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1.65, .58);
      const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
      haze.addColorStop(0, "#cdbca5ca");
      haze.addColorStop(.55, "#af92716b");
      haze.addColorStop(1, "#af927100");
      ctx.fillStyle = haze;
      ctx.fillRect(-size, -size, size * 2, size * 2);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWaveEdge(ctx, x, width, height) {
    const paint = ctx.createLinearGradient(x - width, 0, x, 0);
    paint.addColorStop(0, "#343d4d00");
    paint.addColorStop(.63, "#354152dd");
    paint.addColorStop(1, "#edf6ff");
    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.moveTo(x - width, -height * .49);
    ctx.bezierCurveTo(x - width * .20, -height * .60, x - width * .17, -height * .31, x, -height * .23);
    ctx.quadraticCurveTo(x - width * .18, -height * .24, x, 0);
    ctx.quadraticCurveTo(x - width * .16, .06 * height, x - width * .06, height * .24);
    ctx.quadraticCurveTo(x - width * .29, height * .48, x - width, height * .48);
    ctx.bezierCurveTo(x - width * .25, height * .30, x - width * .26, -height * .29, x - width, -height * .49);
    ctx.fill();
  }

  const drawEffect = proto.drawEffect;
  proto.drawEffect = function drawBeastclawSteelWave(ctx, effect) {
    const profile = effect?.beastclawSteelWave;
    if (!profile) return drawEffect.call(this, ctx, effect);

    const skill = profile === skillWave;
    const t = Math.max(0, Math.min(1, effect.t / effect.life));
    const travel = 1 - (1 - t) ** 3;
    const onset = Math.min(1, t / .16);
    const fade = Math.max(0, (t - .42) / .58);
    const opacity = (.12 + .88 * onset * onset * (3 - 2 * onset)) * (1 - fade ** 1.5);
    const front = effect.r * (.24 + .75 * travel);
    const width = effect.r * profile.width * (.56 + .44 * travel);
    const height = effect.r * profile.height * (.48 + .52 * travel);

    drawDust(ctx, effect, profile, t);
    ctx.save();
    ctx.translate(effect.x, effect.y - (skill ? 20 : 14));
    ctx.rotate(effect.a + profile.sweep * (travel - .60));
    const alpha = ctx.globalAlpha;
    if (skill && t > .13) {
      const echo = Math.min(1, (t - .13) / .14) * (1 - t);
      ctx.globalAlpha = alpha * echo * .70;
      ctx.beginPath();
      ctx.ellipse(front - width * .30, 0, width * (.33 + .13 * travel), height * (.43 + .17 * travel), 0, -1.24, 1.24);
      ctx.strokeStyle = "#263343";
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.strokeStyle = "#e3efff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = alpha * opacity;
    if (profile === attackSweep) ctx.scale(1, -1);
    if (steelWave?.complete && steelWave.naturalWidth) {
      // The source faces left. Flip it so the teeth always lead along the hit angle.
      ctx.scale(-1, 1);
      ctx.drawImage(steelWave, -front, -height / 2, width, height);
    } else {
      drawWaveEdge(ctx, front, width, height);
    }
    ctx.restore();
  };

  const move = proto.movePlayer;
  proto.movePlayer = function moveBeastclaw(vector, dt) {
    const player = this.player;
    if (player?.skin !== id) return move.call(this, vector, dt);
    const {x, y} = player;
    const result = move.call(this, vector, dt);
    if (player.skillCastTimer > 0 || Math.hypot(vector.x, vector.y) <= .04) return result;
    player.beastclawFacing = directionForAngle(Math.atan2(vector.y, vector.x));
    const travel = Math.hypot(player.x - x, player.y - y);
    player.beastclawStride = (player.beastclawStride || 0) + Math.min(dt, travel / Math.max(1, player.speed));
    return result;
  };

  const meleeHit = proto.meleeHit;
  proto.meleeHit = function aimBeastclawArt(angle, ...args) {
    const player = this.player;
    if (player?.skin === id && !(player.skillCastTimer > 0)) {
      player.beastclawAttackFacing = directionForAngle(angle);
      if (!player.moving) player.beastclawFacing = player.beastclawAttackFacing;
    }
    return meleeHit.call(this, angle, ...args);
  };

  const draw = proto.drawPlayer;
  proto.drawPlayer = function drawBeastclaw(context, player) {
    if (player?.skin !== id) return draw.call(this, context, player);
    const skill = player.skillCastTimer > 0;
    const attack = player.attackCastTimer > 0;
    const facing = player.beastclawFacing || player.lastDir || "down";
    let stateName = skill ? "skill" : attack ? (player.moving ? "walk_attack" : "attack") : player.moving ? "walk" : "idle";
    // An attack uses the actual hit angle even if movement updates the walking direction.
    const requestedDir = skill ? player.skillDir || facing
      : attack ? player.beastclawAttackFacing || player.attackDir || facing : facing;
    const dir = directions.includes(requestedDir) ? requestedDir : "down";
    let sprite = this.assets.get(`player_${id}_${stateName}_${dir}`);
    if (!sprite && stateName === "walk_attack") {
      stateName = "attack";
      sprite = this.assets.get(`player_${id}_attack_${dir}`);
    }
    if (!sprite) return draw.call(this, context, player);
    const state = config.states[stateName];

    const elapsed = skill ? (player.skillCastDuration || state.duration) - player.skillCastTimer
      : attack ? (player.attackCastDuration || state.duration) - player.attackCastTimer
      : player.moving ? player.beastclawStride || 0 : this.t || 0;
    const width = (playerConfig.displayWidth || 116) * .95;
    const height = (playerConfig.displayHeight || 116) * .95;

    context.save();
    context.globalAlpha *= .22;
    context.fillStyle = "#000";
    context.beginPath();
    context.ellipse(player.x, player.y + 25, 26, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    drawPose(context, sprite, state, elapsed,
      player.x - pivot.x * width / size, player.y + 30 - pivot.y * height / size,
      width, height, this.save?.settings?.reducedMotion);
  };

  window.CHERRIFT_BEASTCLAW_CHERRY = Object.freeze({id, directions});
})();
