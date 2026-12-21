import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

for (const effectQuality of ["low", "high"])
  test("Rare effects follow combat time and preserve every sprite at " + effectQuality, () => {
    const calls = [];
    class Game {
      drawPlayer() {
        calls.push("sprite");
      }
      drawBullet() {
        calls.push("bullet");
      }
      drawEffect() {
        calls.push("effect");
      }
    }
    let depth = 0;
    const gradient = { addColorStop() {} };
    const ctx = new Proxy(
      {
        globalAlpha: 1,
        save() {
          depth++;
        },
        restore() {
          assert.ok(depth-- > 0);
        },
        createLinearGradient: () => gradient,
        createRadialGradient: () => gradient,
        drawImage(_image, ...args) {
          assert.ok(args.every(Number.isFinite));
          calls.push("halo");
        },
      },
      {
        get: (obj, key) =>
          obj[key] ??
          ((...args) => {
            assert.ok(
              args.every((x) => Number.isFinite(x) || typeof x === "boolean"),
              String(key),
            );
            calls.push(key);
          }),
      },
    );
    const document = { createElement: () => ({ getContext: () => ctx }) };
    vm.runInNewContext(readFileSync("src/cherrift_rare_vfx.js", "utf8"), {
      window: { CherriftGame: Game },
      document,
    });
    const game = new Game();
    game.save = { settings: { effectQuality } };
    game.t = 0.45;
    for (const name of ["fairy", "archer", "mage", "warrior", "beastclaw"]) {
      calls.length = 0;
      game.drawPlayer(
        ctx,
        Object.freeze({ skin: name + "_cherry", x: 0, y: 0, skillCastTimer: 0.4, skillCastDuration: 0.8 }),
      );
      assert.equal(calls.filter((x) => x === "sprite").length, 1);
      if (name === "warrior") assert.equal(calls.filter((x) => x === "clip").length, 2);
      if (name !== "beastclaw") assert.ok(calls.includes("arc"));
    }
    for (const meta of [
      { fairyBurst: true },
      { beastclawSteelWave: { life: 0.61, sweep: 0.23 } },
      ...["mageStarLaunch", "mageStarImpact", "archerGoldRelease", "archerGoldImpact"].map((type) => ({ type })),
    ]) {
      calls.length = 0;
      game.drawEffect(ctx, Object.freeze({ ...meta, x: 0, y: 0, t: 0.15, life: 0.45, skill: true, r: 165 }));
      assert.ok(calls.includes("fill"));
    }
    for (const style of ["archer_arrow", "archer_arrow_skill", "mage_orb", "mage_orb_skill", "petal"]) {
      calls.length = 0;
      game.drawBullet(
        ctx,
        Object.freeze({
          style,
          x: 100,
          y: 0,
          vx: 80,
          vy: 0,
          archerTravel: 70,
          mageTrail: [{ x: 0, y: 1 }],
          fairyBloom: style === "petal",
        }),
      );
      assert.ok(calls.includes("fill"));
    }
    calls.length = 0;
    game.drawPlayer(ctx, { skin: "ninja_cherry", skillCastTimer: 0.1 });
    game.drawEffect(ctx, { type: "crit", life: 0.3, t: 0.1 });
    game.drawBullet(ctx, { style: "gunner_bullet" });
    game.drawBullet(ctx, { style: "mage_orb", __elementalProjectileV095: true });
    assert.deepEqual(calls, ["sprite", "effect", "bullet", "bullet"]);
    assert.equal(depth, 0);
  });
