/* Painted, eight-direction Sakura Dance poses. Combat owns the strike clock. */
(() => {
  "use strict";
  if (!window.CherriftGame || !window.CHERRIFT_CONFIG || window.CHERRIFT_SAKURA_DANCE_CHIBI) return;

  const ID = "sakura_dance_cherry";
  const skin = CHERRIFT_CONFIG.player.skins[ID];
  if (!skin) return;
  const VERSION = "1206-sakura-dance-combo";
  const ROOT = "assets/player/cherry_skins/sakura_dance_cherry/sheets192";
  const DIRECTIONS = ["right", "down_right", "down", "down_left", "left", "up_left", "up", "up_right"];
  const TURN_DIRECTIONS = ["down", "down_left", "left", "up_left", "up", "up_right", "right", "down_right"];
  const TURN_FRAMES = TURN_DIRECTIONS.length;
  const TURN_OFFSETS = Object.fromEntries(TURN_DIRECTIONS.map((direction, index) => [direction, index]));
  const STRIKE_SUFFIXES = ["", "_left", "_dual"];
  const CELL = 192;
  const PIVOT = {x:96, y:184};
  const attackDuration = skin.states.attack.duration;
  const skillDuration = skin.states.skill.duration;

  function state(name, frames, fps, duration = frames / fps) {
    return {
      frames, fps, duration, pivot:PIVOT, loop:name === "idle" || name === "walk",
      dirs:Object.fromEntries(DIRECTIONS.map(direction => [
        direction, `${ROOT}/sakura_dance_cherry_${name}_${direction}.png?v=${VERSION}`
      ]))
    };
  }

  function spinState(name) {
    const source = `${ROOT}/sakura_dance_cherry_${name}_spin.png`;
    return {
      frames:TURN_FRAMES, fps:TURN_FRAMES / skillDuration, duration:skillDuration, pivot:PIVOT,
      frameOffsets:TURN_OFFSETS,
      dirs:Object.fromEntries(DIRECTIONS.map(direction => [direction, source]))
    };
  }

  skin.states = {
    idle:state("idle", 4, 3),
    walk:state("walk", 6, 8),
    skill:spinState("skill"),
    skill_move:spinState("skill_move")
  };
  for (const suffix of STRIKE_SUFFIXES) {
    for (const prefix of ["attack", "walk_attack"]) {
      const name = prefix + suffix;
      skin.states[name] = state(name, 3, 3 / attackDuration, attackDuration);
    }
  }

  function facing(x, y, fallback = "down") {
    return Math.hypot(x, y) < .04 ? fallback
      : DIRECTIONS[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8];
  }

  const proto = CherriftGame.prototype;
  const move = proto.movePlayer;
  proto.movePlayer = function moveSakuraDance(vector, dt) {
    const player = this.player;
    if (player?.skin !== ID) return move.call(this, vector, dt);
    const {x, y} = player;
    const result = move.call(this, vector, dt);
    if (this.player === player) {
      player.sakuraFacing = facing(vector.x, vector.y, player.sakuraFacing);
      if (dt > 0) {
        const travelled = Math.hypot(player.x - x, player.y - y);
        player.sakuraStride = (player.sakuraStride || 0) + Math.min(dt, travelled / Math.max(1, player.speed));
      }
    }
    return result;
  };

  const fire = proto.autoFire;
  proto.autoFire = function fireSakuraDance(...args) {
    const player = this.player;
    const before = player?.sakuraAttack;
    const result = fire.apply(this, args);
    if (player?.skin === ID && player.sakuraAttack && player.sakuraAttack !== before) {
      const angle = player.sakuraAttack.angle;
      player.sakuraAttackFacing = facing(Math.cos(angle), Math.sin(angle), player.sakuraFacing);
      if (!player.moving) player.sakuraFacing = player.sakuraAttackFacing;
    }
    return result;
  };

  const skill = proto.skill;
  proto.skill = function skillSakuraDance(...args) {
    const player = this.player;
    const ready = player?.skin === ID && !(player.skillTimer > 0);
    const result = skill.apply(this, args);
    if (ready && player.skillCastTimer > 0) player.sakuraSkillFacing = player.sakuraFacing || player.skillDir;
    return result;
  };

  const update = proto.update;
  proto.update = function updateSakuraDance(dt) {
    if (this.player?.skin === ID && this.mode !== "playing") return;
    return update.call(this, dt);
  };

  const drawPlayer = proto.drawPlayer;
  proto.drawPlayer = function drawSakuraDance(ctx, player) {
    if (player?.skin !== ID) return drawPlayer.call(this, ctx, player);
    const casting = player.skillCastTimer > 0;
    const attack = !casting && player.sakuraAttack;
    let direction = player.sakuraFacing || player.lastDir;
    let name = player.moving ? "walk" : "idle";
    if (casting) {
      name = player.moving ? "skill_move" : "skill";
      direction = player.sakuraSkillFacing || player.skillDir || direction;
    } else if (attack) {
      name = (player.moving ? "walk_attack" : "attack") + STRIKE_SUFFIXES[attack.strike];
      if (!player.moving) direction = player.sakuraAttackFacing || direction;
    }
    if (!DIRECTIONS.includes(direction)) direction = "down";
    let image = this.assets.get(`player_${ID}_${name}_${direction}`);
    if (!image && casting && name === "skill_move") {
      name = "skill";
      image = this.assets.get(`player_${ID}_skill_${direction}`);
    }
    if (!image) {
      name = "idle";
      image = this.assets.get(`player_${ID}_idle_${direction}`) || this.assets.get(`player_${ID}_idle_down`);
    }
    if (!image) return;

    const config = skin.states[name];
    const count = Math.min(config.frames, Math.floor((image.naturalWidth || image.width) / CELL));
    if (count < 1) return;
    let frame;
    if (name === "skill" || name === "skill_move") {
      const duration = player.skillCastDuration || skillDuration;
      const progress = Math.max(0, Math.min(1, 1 - player.skillCastTimer / duration));
      // Revisit the opening heading for the final beat, before returning to idle/walk.
      const turn = Math.min(count, Math.floor(progress * (count + 1)));
      frame = (config.frameOffsets[direction] + turn) % count;
    } else if (name.includes("attack")) {
      frame = Math.min(count - 1, Math.floor(attack.elapsed * config.fps));
    } else {
      const elapsed = name === "walk" ? player.sakuraStride || 0 : this.t || 0;
      frame = Math.floor(elapsed * config.fps) % count;
    }

    const width = (CHERRIFT_CONFIG.player.displayWidth || 116) * .95 * 4 / 3;
    const height = (CHERRIFT_CONFIG.player.displayHeight || 116) * .95 * 4 / 3;
    ctx.save();
    ctx.globalAlpha *= .2;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 25, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, frame * CELL, 0, CELL, CELL, player.x - width / 2,
      player.y + 30 - PIVOT.y * height / CELL, width, height);
    ctx.restore();
  };

  window.CHERRIFT_SAKURA_DANCE_CHIBI = Object.freeze({version:VERSION, id:ID, directions:DIRECTIONS, idleVariants:["idle"]});
})();
