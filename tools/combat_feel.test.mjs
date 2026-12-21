import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../src/cherrift_combat_feel.js", import.meta.url), "utf8");
function setup(settings = {}) {
  const log = [],
    ctx = new Proxy(
      { globalAlpha: 1 },
      {
        get(o, k) {
          return (
            o[k] ??
            ((...args) => {
              log.push([k, ...args]);
              return { addColorStop() {} };
            })
          );
        },
      },
    );
  class Game {
    camera = { x: 100, y: 100 };
    player = { x: 100, y: 100, skin: "fairy_cherry", speed: 200, lastDir: "right" };
    save = { settings };
    mode = "playing";
    w = 1000;
    h = 600;
    zoom = 1;
    elapsed = 0;
    update(dt) {
      this.elapsed += dt;
    }
    drawWorld() {
      this.view = { ...this.camera };
    }
    drawEnemy() {}
    autoFire() {
      this.player.fireTimer = 0.4;
    }
    skill() {
      this.player.skillTimer = 12;
    }
  }
  const window = { CherriftGame: Game, __CHERRIFT_RUNTIME_READY__: true };
  vm.runInNewContext(src, { window, document: { createElement: () => ({ getContext: () => ctx }) } });
  return { g: new Game(), ctx, log, fx: window.CHERRIFT_FEEL, e: { x: 180, y: 100, r: 18 } };
}
test("A volley shares one capped kick and one 24 ms stop, preserving the leftover frame", () => {
  const { g, fx, ctx, e } = setup();
  for (let i = 0; i < 100; i++) fx.impact(g, e, true);
  g.drawWorld(ctx);
  assert.ok(g.view.x > 100 && g.view.x <= 100.68);
  assert.equal(g.camera.x, 100);
  g.update(0.016);
  assert.equal(g.elapsed, 0);
  g.update(0.016);
  assert.ok(Math.abs(g.elapsed - 0.008) < 1e-6);
  fx.impact(g, e, true);
  assert.equal(g.__hitStopV085, 0);
  g.update(0.24);
  g.drawWorld(ctx);
  assert.deepEqual(g.camera, g.view);
});
test("Ordinary hits recoil visually without changing position, time or camera", () => {
  const { g, fx, ctx, e, log } = setup();
  fx.impact(g, e, false);
  g.drawEnemy(ctx, e);
  assert.ok(log.some(([k, x]) => k === "translate" && x === 2));
  assert.equal(e.x, 180);
  g.update(0.016);
  assert.equal(g.elapsed, 0.016);
  g.drawWorld(ctx);
  assert.deepEqual(g.camera, g.view);
});
test("Skill zoom, biome response and light fade independently of gameplay", () => {
  const { g, ctx, log, fx } = setup();
  g.skill();
  g.update(0.24);
  g.drawWorld(ctx);
  fx.ground(g, ctx);
  const out = [];
  fx.lights(g, out);
  assert.equal(out[0].l.color, "#92e2b1");
  assert.ok(log.some(([k, x]) => k === "scale" && x === 1.026));
  assert.ok(log.some(([k]) => k === "drawImage"));
  g.update(0.6);
  log.length = out.length = 0;
  fx.lights(g, out);
  fx.ground(g, ctx);
  assert.equal(log.length + out.length, 0);
});
test("Reduced motion suppresses recoil, zoom, shake, stop and ground particles", () => {
  const { g, ctx, log, fx, e } = setup({ reducedMotion: true });
  g.skill();
  g.autoFire();
  fx.impact(g, e, true);
  g.update(0.06);
  g.drawEnemy(ctx, e);
  fx.ground(g, ctx);
  assert.equal(log.length, 0);
  g.drawWorld(ctx);
  assert.deepEqual(g.camera, g.view);
  assert.equal(g.elapsed, 0.06);
  assert.ok(!log.some(([k, x]) => k === "scale" && x !== 1));
});
test("Shared impacts, movement and pickups use textured sprites without stroked rings", () => {
  const { g, ctx, log, fx } = setup();
  for (const type of ["death", "crit", "hit", "dash", "skillPulseV085", "motionTrailV085", "pickupBurstV085"]) {
    log.length = 0;
    fx.effect(g, ctx, { type, t: 0.1, life: 0.3, x: 0, y: 0 });
    assert.ok(
      log.some(([k]) => k === "drawImage"),
      type,
    );
    assert.ok(!log.some(([k]) => k === "arc" || k === "stroke"));
  }
});
