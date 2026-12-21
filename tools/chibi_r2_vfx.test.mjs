import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ids = ["ninja_cherry", "sakura_dance_cherry", "succubus_cherry"];
const scripts = [
  ...readFileSync("index.html", "utf8").matchAll(
    /src="(src\/cherrift_(?:(?:ninja|sakura_dance|succubus)_chibi|chibi_r2_vfx|ninja_shadow_sakura|sakura_dance_vfx|succubus_crimson_hunger)\.js)/g,
  ),
].map((m) => m[1]);

test("Only Sakura and Succubus R2 effects use the skin palettes; their alpha is preserved", async () => {
  const image = { naturalWidth: 3, width: 3, height: 1 };
  class ImageAssets {
    static onSkinPrepare() {}
    async scheduleImage() {
      return image;
    }
  }
  const document = {
    createElement() {
      return {
        getContext() {
          return this;
        },
        drawImage() {},
        getImageData() {
          return { data: new Uint8ClampedArray([255, 0, 165, 128, 255, 255, 255, 255, 0, 0, 0, 0]) };
        },
        putImageData({ data }) {
          this.pixels = [...data];
        },
      };
    },
  };
  const env = { window: { CherriftGame: class {} }, ImageAssets, document };
  vm.runInNewContext(readFileSync("src/cherrift_chibi_r2_vfx.js", "utf8"), env);
  const assets = new ImageAssets();
  const load = (path) => assets.scheduleImage("assets/effects/chibi-r2/" + path);
  assert.equal(await load("ninja/wheel.webp"), image);
  assert.equal(
    await assets.scheduleImage(
      "assets/player/cherry_skins/sakura_dance_cherry/sheets192/sakura_dance_cherry_idle_down.png",
    ),
    image,
  );
  const rose = await load("sakura/cross.webp");
  const ruby = await load("succubus/mobile/rend.webp");
  assert.deepEqual(rose.pixels, [213, 106, 127, 128, 255, 243, 226, 255, 0, 0, 0, 0]);
  assert.deepEqual(ruby.pixels, [183, 44, 81, 128, 255, 221, 200, 255, 0, 0, 0, 0]);
});

for (const mobile of [false, true])
  test("Chibi sprites and R2 effects on " + (mobile ? "mobile" : "desktop"), async () => {
    const skins = Object.fromEntries(
      ids.map((id) => [
        id,
        {
          states: {
            attack: { duration: 0.36 },
            attack_melee: { hitFrames: [2, 4] },
            attack_ranged: { projectileFrame: 3 },
            walk_attack_ranged: { projectileFrame: 3 },
            skill: { duration: 0.6, burstFrame: 4, fps: 12 },
          },
        },
      ]),
    );
    class Game {
      skill() {
        Object.assign(this.player, { skillCastTimer: 0.3, skillCastDuration: 0.42, ninjaSkillKind: "katana" });
      }
      ninjaShurikenSpinPhase() {
        return 0.25;
      }
      drawEffect() {}
      drawBullet() {}
      update() {}
      drawPlayer() {}
    }
    class ImageAssets {
      static loaders = new Map();
      static onSkinPrepare(id, fn) {
        this.loaders.set(id, fn);
      }
      runImages = new Map();
      images = new Map();
      get(key) {
        return this.images.get(key);
      }
      loadImage(key, src) {
        const file = src.split("?")[0],
          data = readFileSync(file);
        let width, height;
        if (file.endsWith(".png")) {
          width = data.readUInt32BE(16);
          height = data.readUInt32BE(20);
        } else {
          assert.match(file, /^assets\/effects\/chibi-r2\//);
          if (!/(petals|ruby)\.webp$/.test(file)) assert.equal(file.includes("/mobile/"), mobile);
          assert.equal(data.toString("ascii", 12, 16), "VP8X");
          width = data.readUIntLE(24, 3) + 1;
          height = data.readUIntLE(27, 3) + 1;
        }
        this.images.set(key, { file, width, height });
      }
    }
    const env = {
      CherriftGame: Game,
      ImageAssets,
      CHERRIFT_CONFIG: { player: { skins } },
      navigator: { deviceMemory: mobile ? 4 : 8 },
    };
    env.window = env;
    const context = vm.createContext(env);
    for (const path of scripts) vm.runInContext(readFileSync(path, "utf8"), context, { filename: path });
    assert.equal(ImageAssets.loaders.size, 3);
    for (const [index, id] of ids.entries()) {
      const assets = new ImageAssets();
      await ImageAssets.loaders.get(id)(assets);
      assert.equal(assets.runImages.size, [12, 8, 15][index]);
      for (const [key, item] of assets.runImages) {
        assert.equal(item.owner, id);
        assert.match(item.src, /^assets\/effects\//);
        assert.ok(assets.get(key));
      }
      for (const [name, state] of Object.entries(skins[id].states)) {
        for (const [direction, path] of Object.entries(state.dirs)) {
          assert.ok(path.startsWith("assets/player/cherry_skins/" + id + "/sheets192/"));
          assets.loadImage("player_" + id + "_" + name + "_" + direction, path);
        }
      }
      const calls = [];
      const ctx = {
        globalAlpha: 1,
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        scale() {},
        beginPath() {},
        ellipse() {},
        fill() {},
        drawImage(img, ...args) {
          assert.ok(args.every(Number.isFinite), img.file);
          const [x, y, w, h] = args;
          assert.ok(x >= 0 && y >= 0 && x + w <= img.width && y + h <= img.height, img.file);
          calls.push(img.file);
        },
      };
      const p = { skin: id, x: 0, y: 0, lastDir: "down", skillTimer: 0, skillCastTimer: 0, hp: 100 };
      const game = Object.assign(new Game(), {
        assets,
        player: p,
        mode: "playing",
        t: 0,
        effects: [],
        save: { settings: { effectQuality: "normal" } },
        input: { getMoveVector: () => ({ x: 0, y: 0 }) },
      });
      const draw = () => {
        calls.length = 0;
        game.drawPlayer(ctx, p);
        for (const e of game.effects) game.drawEffect(ctx, e);
        const body = calls.filter((file) => file.includes("/sheets192/"));
        assert.equal(body.length, 1, id);
        return body[0];
      };
      assert.match(draw(), /_idle_down/);
      const arc = {
        type: ["ninja_melee_arc", "sakura_dance_attack_arc", "succubus_melee_slash_v095"][index],
        t: 0.05,
        life: 0.24,
        x: 0,
        y: 0,
        angle: 0,
        side: -1,
        strike: 2,
        strikePhase: 1,
      };
      calls.length = 0;
      game.drawEffect(ctx, arc);
      assert.match(calls[0], [/kesa\.webp$/, /cross\.webp$/, /rend\.webp$/][index]);
      if (index === 0) {
        game.skill();
        game.update(0.18);
      } else {
        game.effects.push({ ...arc, type: index === 1 ? "blossom_spin_pulse" : "succubus_skill_burst_v095" });
        if (index === 1) Object.assign(p, { skillCastTimer: 0.28, skillCastDuration: 0.6 });
        else p.__succubusSkillV095 = { elapsed: 0.42, duration: 0.6 };
      }
      assert.match(draw(), index === 0 ? /_attack_melee_/ : /_skill_/);
      const layers = calls.filter(
        (f) => f.includes("/sheets192/") || f.endsWith(["wheel.webp", "cyclone.webp", "eclipse.webp"][index]),
      );
      assert.deepEqual(
        layers.map((f) => f.includes("/sheets192/")),
        [false, true, false],
      );
    }
  });
