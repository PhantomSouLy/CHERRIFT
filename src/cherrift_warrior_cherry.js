/* Warrior's eight-direction art and VFX. The existing combat code owns hits and cooldowns. */
(() => {
  "use strict";

  const id = "warrior_cherry";
  const playerConfig = window.CHERRIFT_CONFIG?.player;
  const config = playerConfig?.skins?.[id];
  const proto = window.CherriftGame?.prototype;
  if (!config || !proto || window.CHERRIFT_WARRIOR_CHERRY) return;

  const directions = ["right", "down_right", "down", "down_left", "left", "up_left", "up", "up_right"];
  const sheets = {idle:"idle", walk:"walk", attack:"melee", skill:"ranged"};
  const size = 192;
  config.states.idle.frames = 18;
  config.states.idle.fps = 12;
  config.states.skill.frames = 8;
  config.states.skill.fps = 8 / config.states.skill.duration;
  for (const [state, sheet] of Object.entries(sheets)) {
    config.states[state].dirs = Object.fromEntries(directions.map(direction => [
      direction, `assets/player/skins/warrior_cherry/warrior_cherry_${sheet}_${direction}.png?v=warrior-ears-2`
    ]));
  }

  const version = "warrior-steel-edge-7";
  const attackVfx = {frameWidth:200, frameHeight:216, width:200, height:216, columns:5, frames:20};
  const cleanAttack = {...attackVfx};
  const whirlwindVfx = {frameWidth:258, frameHeight:123, width:344, height:164, columns:4, frames:32};

  ImageAssets.onSkinPrepare(id, async assets => {
    await Promise.all([
      assets.loadImage("steel_edge_attack", `assets/effects/warrior_cherry/steel_edge_attack.webp?v=${version}`),
      assets.loadImage("steel_edge_whirlwind", `assets/effects/warrior_cherry/steel_edge_whirlwind.webp?v=${version}`)
    ]);
    whirlwindVfx.image = assets.get("steel_edge_whirlwind");
    attackVfx.image = cleanAttack.image = assets.get("steel_edge_attack");
    if (!attackVfx.image || cleanAttack.canvas) return;
    try {
      makeCleanAttack();
    } catch (error) {
      console.warn("[CHERRIFT] Warrior attack atlas processing failed:", error);
    }
  });

  function makeCleanAttack() {
    const atlas = document.createElement("canvas");
    atlas.width = attackVfx.image.naturalWidth;
    atlas.height = attackVfx.image.naturalHeight;
    const brush = atlas.getContext("2d", { willReadFrequently: true });
    brush.drawImage(attackVfx.image, 0, 0);

    const pixels = brush.getImageData(0, 0, atlas.width, atlas.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const warmth = pixels.data[i] - pixels.data[i + 1];
      pixels.data[i + 3] *= Math.max(0, Math.min(1, (warmth - 15) / 12));
    }
    brush.putImageData(pixels, 0, 0);

    for (let frame = 0; frame < attackVfx.frames; frame++) {
      const t = frame / (attackVfx.frames - 1);
      const travel = 1 - (1 - t) ** 2;
      const radius = 43 + 24 * travel;
      const end = .46 + 1.22 * travel;
      const length = 1.45 + 1.05 * travel;
      const start = end - length;

      brush.save();
      brush.translate(
        (frame % attackVfx.columns) * attackVfx.frameWidth + 39 + 20 * travel,
        Math.floor(frame / attackVfx.columns) * attackVfx.frameHeight + 105
      );
      brush.globalAlpha = Math.min(1, t / .13, (1 - t) / .44);
      const steel = brush.createRadialGradient(0, 0, radius - 21, 0, 0, radius);
      steel.addColorStop(0, "#26211f");
      steel.addColorStop(.73, "#625b56");
      steel.addColorStop(.90, "#b9b6b2");
      steel.addColorStop(1, "#fffdf5");
      brush.fillStyle = steel;

      brush.beginPath();
      brush.arc(0, 0, radius, start, end);
      for (let segment = 1; segment <= 32; segment++) {
        const u = 1 - segment / 32;
        const angle = start + length * u;
        const inner = radius - 21 * Math.sin(Math.PI * u);
        brush.lineTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      }
      brush.closePath();
      brush.fill();
      brush.restore();
    }

    cleanAttack.canvas = atlas;
  }

  function drawAtlas(ctx, atlas, progress, x, y, top = 0, fraction = 1) {
    const { image, frameWidth, frameHeight, width, height, columns, frames } = atlas;
    if (!atlas.canvas && (!image?.complete || !image.naturalWidth)) return;

    const frame = Math.round(progress * (frames - 1));
    const sourceX = (frame % columns) * frameWidth;
    const sourceY = Math.floor(frame / columns) * frameHeight;
    // Both halves share a cut at a whole source pixel to prevent a seam.
    const start = Math.floor(frameHeight * top);
    const end = Math.floor(frameHeight * (top + fraction));
    ctx.drawImage(atlas.canvas || image, sourceX, sourceY + start, frameWidth, end - start,
      x, y + height * top, width, height * fraction);
  }

  function directionFromAngle(angle) {
    return directions[(Math.round(angle / (Math.PI / 4)) + directions.length) % directions.length];
  }

  const move = proto.movePlayer;
  proto.movePlayer = function moveWarrior(vector, dt) {
    const p = this.player;
    if (p?.skin !== id) return move.call(this, vector, dt);
    const {x, y} = p;
    const result = move.call(this, vector, dt);
    if (Math.hypot(vector.x, vector.y) > .04) {
      p.warriorFacing = directionFromAngle(Math.atan2(vector.y, vector.x));
      const distance = Math.hypot(p.x - x, p.y - y);
      p.warriorStride = (p.warriorStride || 0) + Math.min(dt, distance / Math.max(1, p.speed));
    }
    return result;
  };

  const autoFire = proto.autoFire;
  proto.autoFire = function fireWarrior(...args) {
    const p = this.player;
    if (p?.skin !== id) return autoFire.apply(this, args);
    const before = this.effects.length;
    const result = autoFire.apply(this, args);
    for (let i = before; i < this.effects.length; i++) {
      const effect = this.effects[i];
      if (effect.type !== "warrior_slash" || !Number.isFinite(effect.angle)) continue;
      p.warriorAttackAngle = effect.angle;
      p.warriorAttackFacing = directionFromAngle(effect.angle);
      if (!p.moving) p.warriorFacing = p.warriorAttackFacing;
      break;
    }
    return result;
  };

  const skill = proto.skill;
  proto.skill = function skillWarrior(...args) {
    const p = this.player;
    if (p?.skin !== id) return skill.apply(this, args);
    const active = p.whirlwindTimer > 0;
    const result = skill.apply(this, args);
    if (!active && p.whirlwindTimer > 0) p.warriorSkillFacing = p.warriorFacing || p.skillDir;
    return result;
  };

  function animationProgress(remaining, duration) {
    return Math.max(0, Math.min(1, 1 - remaining / duration));
  }

  function drawRingHalf(ctx, p, progress, front) {
    const {width, height} = whirlwindVfx;
    const half = height / 2;
    ctx.save();
    ctx.globalAlpha *= front ? 1 : .78;
    drawAtlas(ctx, whirlwindVfx, progress, p.x - width / 2, p.y + 13 - half,
      front ? .5 : 0, .5);
    ctx.restore();
  }

  function drawSlash(ctx, p, progress, direction) {
    const angle = Number.isFinite(p.warriorAttackAngle)
      ? p.warriorAttackAngle : Math.max(0, directions.indexOf(direction)) * Math.PI / 4;
    ctx.save();
    ctx.translate(p.x, p.y - 10);
    ctx.rotate(angle);
    if (Math.cos(angle) < -.001) ctx.scale(1, -1);
    // The atlas origin follows the sword's reach along the locked attack angle.
    drawAtlas(ctx, cleanAttack, progress, 10 - 33, -attackVfx.height / 2);
    ctx.restore();
  }

  const drawPlayer = proto.drawPlayer;
  proto.drawPlayer = function drawWarrior(ctx, p) {
    if (p?.skin !== id) return drawPlayer.call(this, ctx, p);
    const spinning = p.skillCastTimer > 0;
    const attacking = !spinning && p.attackCastTimer > 0;
    const state = spinning ? "skill" : attacking ? "attack" : p.moving ? "walk" : "idle";
    const facing = p.warriorFacing || p.lastDir || "down";
    const direction = spinning ? p.warriorSkillFacing || p.skillDir || facing
      : attacking ? p.warriorAttackFacing || p.attackDir || facing : facing;
    const image = this.assets.get(`player_${id}_${state}_${direction}`)
      || this.assets.get(`player_${id}_${state}_down`);
    if (!image) return drawPlayer.call(this, ctx, p);

    const {fps, frames, duration} = config.states[state];
    const progress = spinning ? animationProgress(p.skillCastTimer, p.skillCastDuration || duration)
      : attacking ? animationProgress(p.attackCastTimer, p.attackCastDuration || duration) : 0;
    const phase = spinning || attacking ? Math.min(frames - 1, progress * frames)
      : ((state === "walk" ? p.warriorStride || 0 : this.t || 0) * fps) % frames;
    const width = (playerConfig.displayWidth || 116) * .95;
    const height = (playerConfig.displayHeight || 116) * .95;

    ctx.save();
    ctx.globalAlpha *= .20;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 25, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (spinning) drawRingHalf(ctx, p, progress, false);
    const x = p.x - width / 2;
    const y = p.y + 30 - 184 * height / size;
    ctx.drawImage(image, Math.floor(phase) * size, 0, size, size, x, y, width, height);
    if (spinning) drawRingHalf(ctx, p, progress, true);
    else if (attacking) drawSlash(ctx, p, progress, direction);
  };
  window.CHERRIFT_WARRIOR_CHERRY = Object.freeze({version, directions:[...directions]});
})();
