import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import {
  applyGameAction,
  canonicalSkinId,
  prepareSave,
  serverPower,
  catalog,
} from "../supabase/functions/_shared/gameplay.mjs";

const NOW = Date.UTC(2026, 9, 16, 12);
function starter() {
  return prepareSave(
    {
      coins: 500,
      bloomGems: 0,
      energy: 50,
      chests: { common: 3, rare: 0, epic: 0 },
      account: { level: 1, xp: 0, totalXp: 0 },
      profile: {},
      security: { accountOwnerId: "a" },
      unlockedSkins: ["cherry_default"],
      unlockedStages: ["world_1_1"],
    },
    NOW,
    () => 0.5,
  );
}
const act = (s, operation, params = {}, now = NOW) =>
  applyGameAction(s, operation, params, {
    now,
    random: () => operation === "open_chest" ? 0.3 : 0.5,
    id: () => "server-id",
  });
test("server opening charges an owned chest and creates its own item", () => {
  const before = starter(),
    { save, rewards } = act(before, "open_chest", {
      tier: "common",
      count: 1,
      item: { damage: 1e12 },
    });
  assert.equal(save.chests.common, 2);
  assert.equal(save.inventory.length, 1);
  assert.notEqual(save.inventory[0].id, "client-id");
  assert.ok(serverPower(save) < 1e9);
  assert.equal(rewards.length, 1);
  assert.equal(before.chests.common, 3);
});
test("invalid chest tiers, counts and absent resources cannot mint rewards", () => {
  for (const params of [
    { tier: "legendary", count: 1 },
    { tier: "common", count: 999 },
    { tier: "epic", count: 1 },
    { tier: "__proto__", count: 1 },
  ])
    assert.throws(() => act(starter(), "open_chest", params));
});
test("server enforces purchase prices and insufficient balance", () => {
  const bought = act(starter(), "buy_chest", { tier: "common" }).save;
  assert.equal(bought.coins, 50);
  assert.equal(bought.chests.common, 4);
  assert.throws(() => act(bought, "buy_chest", { tier: "common" }));
  assert.throws(() => act(starter(), "buy_chest", { tier: "epic", count: 10 }));
});
test("skin purchase checks the server catalogue, price and duplicate ownership", () => {
  const s = starter(),
    skin = catalog.skins.find((x) => x.id !== "cherry_default");
  s.sakuraEssence = 10000;
  const next = act(s, "buy_skin", { skin_id: skin.id }).save;
  assert.ok(next.unlockedSkins.includes(skin.id));
  assert.ok(next.sakuraEssence < 10000);
  assert.throws(() => act(next, "buy_skin", { skin_id: skin.id }));
});

test("Gunner is a purchasable Epic skin in the authoritative catalogue", () => {
  const skin = catalog.skins.find(skin => skin.id === "gunner_cherry");
  assert.equal(skin?.rarity, "Epic");
  const save = starter();
  save.sakuraEssence = 10000;
  const bought = act(save, "buy_skin", {skin_id:"gunner_cherry"}).save;
  assert.ok(bought.unlockedSkins.includes("gunner_cherry"));
  assert.ok(bought.sakuraEssence < save.sakuraEssence);
  assert.throws(() => act(bought, "buy_skin", {skin_id:"gunner_cherry"}));
});

test("training requires an owned active GM title and cannot grant rewards or spend run resources", () => {
  assert.throws(() => act(starter(),"start_run",{stage_id:"training_test"}));
  const forged=starter();
  forged.profile.activeTitle="gm";
  assert.throws(() => act(forged,"start_run",{stage_id:"training_test"}));
  const gm=starter();
  gm.ownedTitles=["gm"];
  gm.profile.activeTitle="gm";
  gm.energy=0;
  const before=structuredClone(gm);
  const started=act(gm,"start_run",{stage_id:"training_test"}).save;
  assert.equal(started.security.online.run.training,true);
  assert.equal(started.selectedStageId,"training_test");
  assert.equal(started.energy,0);
  assert.equal(started.stats.runs,before.stats.runs);
  assert.deepEqual(started.buffs,before.buffs);
  const progress={run_id:"server-id",star:3,kills:1000};
  assert.throws(() => act(started,"checkpoint_run",progress,NOW+60000));
  assert.throws(() => act(started,"end_run",progress,NOW+60000));
  const result=act(started,"end_run",{run_id:"server-id",star:0,kills:0},NOW+60000);
  assert.deepEqual(result.rewards,[]);
  assert.equal(result.save.security.online.run.ended,true);
  for(const key of ["coins","bloomGems","inventory","account","stageStars","stats"])
    assert.deepEqual(result.save[key],before[key],key);
});
test("run tickets enforce locks, one active run, elapsed time, caps and no replay", () => {
  let s = starter();
  assert.throws(() => act(s, "start_run", { stage_id: "world_6_5" }));
  s = act(s, "start_run", { stage_id: "world_1_1" }).save;
  assert.throws(() => act(s, "start_run", { stage_id: "world_1_1" }));
  assert.throws(() =>
    act(
      s,
      "checkpoint_run",
      { run_id: "forged", star: 3, kills: 120 },
      NOW + 60000,
    ),
  );
  assert.throws(() =>
    act(
      s,
      "checkpoint_run",
      { run_id: "server-id", star: 1, kills: 10 },
      NOW + 1000,
    ),
  );
  assert.throws(() =>
    act(
      s,
      "end_run",
      { run_id: "server-id", star: 3, kills: 1e9 },
      NOW + 60000,
    ),
  );
  s = act(
    s,
    "end_run",
    { run_id: "server-id", star: 3, kills: 120 },
    NOW + 60000,
  ).save;
  assert.equal(s.energy, 45);
  assert.equal(s.stats.clears, 1);
  assert.equal(s.stageStars.world_1_1, 3);
  assert.ok(s.unlockedStages.includes("world_1_2"));
  assert.throws(() =>
    act(
      s,
      "end_run",
      { run_id: "server-id", star: 3, kills: 120 },
      NOW + 61000,
    ),
  );
});
test("repeating a checkpoint cannot double-charge energy or award rewards twice", () => {
  let s = act(starter(), "start_run", { stage_id: "world_1_1" }).save;
  s = act(
    s,
    "checkpoint_run",
    { run_id: "server-id", star: 1, kills: 40 },
    NOW + 61000,
  ).save;
  const coins = s.coins;
  s = act(
    s,
    "checkpoint_run",
    { run_id: "server-id", star: 1, kills: 40 },
    NOW + 62000,
  ).save;
  assert.equal(s.coins, coins);
  assert.equal(s.energy, 45);
});
test("aborting before the first checkpoint grants no progression", () => {
  let s = act(starter(), "start_run", { stage_id: "world_1_1" }).save;
  s = act(
    s,
    "end_run",
    { run_id: "server-id", star: 0, kills: 20 },
    NOW + 10000,
  ).save;
  assert.equal(s.energy, 50);
  assert.equal(s.coins, 500);
  assert.equal(s.stats.kills, 0);
});
test("server login and event claims are once per server day", () => {
  let s = act(starter(), "claim_login").save;
  assert.equal(s.coins, 650);
  assert.throws(() => act(s, "claim_login"));
  s = act(s, "event_login", { day: 1 }).save;
  assert.equal(s.coins, 950);
  assert.throws(() => act(s, "event_login", { day: 1 }));
  assert.throws(() => act(s, "event_login", { day: 7 }));
});
test("daily and weekly rewards require canonical progress", () => {
  const s = starter();
  assert.throws(() => act(s, "claim_daily_bonus"));
  assert.throws(() => act(s, "claim_weekly"));
  const q = s.daily.quests[0];
  assert.throws(() => act(s, "claim_daily", { quest_id: q.id, progress: 1e9 }));
});
test("refills use server dates, costs and limits", () => {
  let s = starter();
  s.coins = 5000;
  s.energy = 20;
  s = act(s, "refill_energy", { kind: "coins" }).save;
  assert.equal(s.coins, 4400);
  assert.equal(s.energy, 30);
  s = act(s, "refill_energy", { kind: "coins" }).save;
  assert.throws(() => act(s, "refill_energy", { kind: "coins" }));
  assert.throws(() => act(s, "refill_energy", { kind: "ad" }));
});
test("equipment operations can only use actual server-owned items", () => {
  let s = act(starter(), "open_chest", { tier: "common", count: 1 }).save;
  assert.throws(() => act(s, "equip", { item_id: "forged" }));
  const item = s.inventory[0];
  s = act(s, "equip", { item_id: item.id }).save;
  assert.equal(s.equipped[item.slot].id, item.id);
  s = act(s, "unequip", { slot: item.slot }).save;
  s = act(s, "lock", { item_id: item.id }).save;
  assert.throws(() => act(s, "sell", { item_id: item.id }));
  assert.throws(() => act(s, "dismantle", { item_ids: [item.id] }));
});
test("skill and arsenal upgrades check level, points, sequence and materials", () => {
  const s = starter();
  assert.throws(() => act(s, "upgrade_arsenal", { slot: "Weapon" }));
  assert.throws(() => act(s, "upgrade_skill", { node_id: "bossDamage" }));
  const next = act(s, "upgrade_skill", { node_id: "damage" }).save;
  assert.equal(next.account.skillPoints, 0);
  assert.throws(() => act(next, "upgrade_skill", { node_id: "damage" }));
});
test("achievements cannot be claimed based on supplied client stats", () => {
  assert.throws(() =>
    act(starter(), "claim_achievement", {
      achievement_id: "veteran_bunny",
      level: 999,
    }),
  );
  const s = starter();
  s.stats.clears = 1;
  const next = act(s, "claim_achievement", {
    achievement_id: "first_bloom",
  }).save;
  assert.ok(next.fixAchievementsClaimed.includes("first_bloom"));
  assert.throws(() =>
    act(next, "claim_achievement", { achievement_id: "first_bloom" }),
  );
});
test("unknown operations and NaN-derived counts fail closed", () => {
  assert.throws(() => act(starter(), "grant_money", { coins: 1e12 }));
  assert.throws(() =>
    act(starter(), "open_chest", { tier: "common", count: "NaN" }),
  );
});
test("prototype names and missing item IDs cannot create items or alter shared state", () => {
  for (const slot of ["__proto__", "constructor", "toString"]) {
    assert.throws(() => act(starter(), "unequip", { slot }));
    assert.throws(() => act(starter(), "upgrade_arsenal", { slot }));
    assert.throws(() => act(starter(), "refill_energy", { kind: slot }));
  }
  assert.throws(() => act(starter(), "sell", {}));
  assert.equal(Object.prototype.level, undefined);
});

function functionSource(source, name) {
  const start = source.search(new RegExp(`(?:async )?function ${name}\\(`));
  assert.ok(start >= 0, name);
  const rest = source.slice(start);
  const next = rest.search(/\n(?:  )?(?:async )?function /);
  return next < 0 ? rest : rest.slice(0, next);
}
const server = stripTypeScriptTypes(
  readFileSync("supabase/functions/player-api/index.ts", "utf8"),
  { mode: "transform" },
);
test("raw save uploads cannot change any protected progression or entitlement", () => {
  const context = vm.createContext({
    canonicalSkinId,
    structuredClone,
    TextEncoder,
    Date,
    serverPower,
    prepareSave,
    catalog,
    MAX_SAVE_BYTES: 1500000,
    GM_TITLE_IDS: new Set(["gm", "senior_gm", "head_gm"]),
    sanitizeElementalResonance: (x) => x,
    discordProfile: () => ({ authProvider: "discord" }),
    starterSave: starter,
  });
  for (const name of [
    "isObject",
    "safeText",
    "boundedInteger",
    "sanitizeProgressSave",
  ])
    vm.runInContext(functionSource(server, name), context);
  const current = starter();
  current.prebeta.entitlements = {};
  current.ownedTitles = ["gm"];
  current.security.schema = 2;
  current.security.initializedBy = "player-api";
  const forged = {
    ...structuredClone(current),
    coins: 1e12,
    energy: 1e8,
    account: { level: 999 },
    inventory: [{ id: "forged" }],
    unlockedStages: ["world_6_5"],
    ownedTitles: ["head_gm"],
    prebeta: { entitlements: { owner: true } },
    security: { accountOwnerId: "a", online: { receipts: [] } },
  };
  const actual = context.sanitizeProgressSave(forged, current, { id: "a" });
  for (const key of [
    "coins",
    "energy",
    "account",
    "inventory",
    "unlockedStages",
    "ownedTitles",
    "prebeta",
    "security",
  ])
    assert.deepEqual(
      JSON.parse(JSON.stringify(actual[key])),
      JSON.parse(JSON.stringify(current[key])),
      key,
    );
});

const authSource = readFileSync("src/cherrift_auth.js", "utf8");
// Never let a missing mocked request starve the event loop until CI times out.
async function waitForMockRequest(ready) {
  for(let turn=0;turn<1000;turn++) {
    if(ready())return;
    await Promise.resolve();
  }
  assert.fail("Expected mocked request was not reached within 1000 microtask turns");
}
function authHarness() {
  const data = new Map(),
    applied = [],
    requests = [];
  const runtime = {
    session: { user: { id: "a" } },
    activeUserId: "a",
    accountGeneration: 1,
    pendingSave: null,
    lastCloudSavedAt: "r1",
    lastSavedJson: "",
    mode: "discord",
    cloudReady: true,
    onlinePolicy: false,
    savePromise: Promise.resolve(),
  };
  const context = vm.createContext({
    runtime,
    console,
    structuredClone,
    Date,
    JSON,
    crypto,
    Blob,
    URL,
    TextEncoder,
    Promise,
    SAVE_VERSION: "test",
    SAVE_DEBOUNCE_MS: 700,
    saveStats: {duplicatePending:0, duplicateAcknowledged:0, progressRequests:0},
    window: {
      localStorage: {
        getItem: (key) => data.get(key) || null,
        setItem: (key, value) => data.set(key, value),
      },
      clearTimeout() {},
      setTimeout() {
        return 1;
      },
      CHERRIFT_OBTAINED: { reset() {} },
      UI: { toast() {} },
    },
    normalizeSave: structuredClone,
    cloneJson: structuredClone,
    isObject: (x) => !!x && typeof x === "object" && !Array.isArray(x),
    language: () => "en",
    text: (x) => x,
    applyDiscordProfile: (save, session = runtime.session) => {
      save.security = { ...save.security, accountOwnerId: session.user.id };
    },
    applySaveToUi: (save) => applied.push(save),
    starterDiscordSave: starter,
    syncAccountUi() {},
    callPlayerApi: async (action, payload) => {
      requests.push({ action, payload });
      return {
        ok: true,
        save_data: {
          coins: 500,
          security: { accountOwnerId: runtime.session.user.id },
        },
        updated_at: "r1",
      };
    },
  });
  for (const name of [
    "accountContext",
    "isCurrentAccount",
    "backupKey",
    "readBackup",
    "writeBackup",
    "preserveRecovery",
    "progressDiffers",
    "bootstrapCloud",
    "fallbackDiscordSave",
    "queueCloudSave",
    "sendProgress",
    "flushCloudSave",
    "resolveDiscordSave",
    "reconnectCloud",
    "gameAction",
    "acceptServerSave",
    "processPendingAuthEvent",
  ])
    vm.runInContext(functionSource(authSource, name), context);
  return { context, runtime, data, applied, requests };
}
test("a signed-in legacy-server session can reconnect after deployment without uploading legacy progress", async () => {
  const {context:c,runtime:r,requests}=authHarness();
  r.cloudReady=true;
  r.onlinePolicy=false;
  r.pendingSave={coins:999999,security:{accountOwnerId:"a"}};
  c.callPlayerApi=async (action) => {
    requests.push(action);
    assert.equal(action,"bootstrap_save");
    return {gameplay_policy:"online-v1",save_data:{coins:500,security:{accountOwnerId:"a"}},updated_at:"r2"};
  };
  assert.equal(await c.reconnectCloud(),true);
  assert.equal(r.onlinePolicy,true);
  assert.equal(r.cloudReady,true);
  assert.equal(r.pendingSave,null);
  assert.deepEqual(requests,["bootstrap_save"]);
});

function onlineHarness() {
  let current={mode:"discord",cloudReady:true,onlinePolicy:false}, account="a";
  const messages=[], requests=[], listeners=new Map();
  class Game {
    async start(){ this.started=true; return true; }
    update(){} stageClear(){} gameOver(){}
    getSelectedStage(){return {id:"world_1_1"};}
  }
  const UI={save:{coins:1000,settings:{language:"en"},security:{}},toast:message=>messages.push(message),quit(){}};
  const {document,HTMLDialogElement}=new JSDOM().window;
  HTMLDialogElement.prototype.showModal=function(){
    this.open=true;
    this.querySelector("button:last-child").click();
  };
  HTMLDialogElement.prototype.close=function(){this.open=false;};
  const window={UI,CherriftGame:Game,CherriftStorage:{save:()=>true},
    addEventListener:(name,handler)=>listeners.set(name,handler),dispatchEvent(){},
    CHERRIFT_AUTH:{getState:()=>current,captureAccount:()=>account,isCurrentAccount:context=>context===account,
      reconnectCloud:async()=>false,
      gameAction:async (operation,params)=>{requests.push({operation,params});return {save_data:{security:{online:{run:{id:"ticket"}}}}};}
    }
  };
  vm.runInNewContext(readFileSync("src/cherrift_ui.js","utf8"),{window,document});
  vm.runInNewContext(readFileSync("src/cherrift_online.js","utf8"),{
    window,UI,document,CustomEvent:class {},console,setTimeout,clearTimeout
  });
  listeners.get("cherrift:runtime-clean-ready")();
  return {window,current,messages,requests,Game,switchAccount:()=>{account="b";}};
}

for(const confirmed of [false,true])test("pause retry waits for the previous run to close (confirmed="+confirmed+")",async()=>{
  const {window,current,Game}=onlineHarness();
  current.onlinePolicy=true;
  const calls=[];
  window.CHERRIFT_AUTH.gameAction=async(operation,params)=>{
    calls.push({operation,params});
    const run={id:"previous",ended:operation==="end_run" && confirmed};
    return {save_data:{security:{online:{run}}}};
  };
  const game=new Game();
  assert.equal(await game.start(),true);
  game.stage={id:"world_1_1",goalKills:120};
  game.stageState={};
  game.kills=64;
  game.mode="paused";
  game.__runEscrowV0931={currentStar:2,rolledBack:false};
  assert.equal(await game.start(),false);
  assert.equal(calls.length,1);
  game.__runEscrowV0931.rolledBack=true;
  assert.equal(await game.start(),confirmed);
  assert.deepEqual(calls.map(c=>c.operation),confirmed?["start_run","end_run","start_run"]:["start_run","end_run"]);
  assert.equal(calls[1].params.star,2);
  assert.equal(calls[1].params.run_id,"previous");
});

test("legacy-server purchases explain the server mismatch and background saves never repeat the toast",async()=>{
  const {window,messages,requests}=onlineHarness();
  for(let i=0;i<10;i++) assert.equal(window.CherriftStorage.save({}),false);
  assert.equal(messages.length,0);
  assert.equal(await window.CHERRIFT_ONLINE.perform("buy_chest",{tier:"common"}),null);
  assert.match(messages[0],/signed in with Discord.*server needs an update/);
  assert.equal(requests.length,0);
});

test("purchases and run starts resume after the deployed server becomes ready",async()=>{
  const {window,current,requests,Game}=onlineHarness();
  let reconnects=0;
  window.CHERRIFT_AUTH.reconnectCloud=async()=>{reconnects++;current.onlinePolicy=true;return true;};
  assert.ok(await window.CHERRIFT_ONLINE.perform("buy_chest",{tier:"common"}));
  assert.equal(requests[0].operation,"buy_chest");
  const game=new Game();
  assert.equal(await game.start(),true);
  assert.equal(game.started,true);
  assert.equal(requests[1].operation,"start_run");
  assert.equal(reconnects,1);
});

test("reconnecting a purchase cannot apply it to a newly switched account",async()=>{
  const {window,current,requests,switchAccount}=onlineHarness();
  window.CHERRIFT_AUTH.reconnectCloud=async()=>{switchAccount();current.onlinePolicy=true;return true;};
  assert.equal(await window.CHERRIFT_ONLINE.perform("buy_chest",{tier:"common"}),null);
  assert.equal(requests.length,0);
});

test("dirty backup at the same revision survives successful reload", async () => {
  const { context: c, runtime: r, data } = authHarness();
  c.writeBackup(
    { coins: 900, security: { accountOwnerId: "a" } },
    "a",
    true,
    "r1",
  );
  const loaded = await c.resolveDiscordSave(r.session);
  assert.equal(loaded.coins, 900);
  assert.equal(r.pendingSave.coins, 900);
  assert.equal(
    JSON.parse(data.get("cherrift-discord-backup-v2:a")).dirty,
    true,
  );
});
test("divergent remote and local saves are both retained", async () => {
  const { context: c, runtime: r, data } = authHarness();
  c.writeBackup(
    { coins: 900, security: { accountOwnerId: "a" } },
    "a",
    true,
    "old",
  );
  const loaded = await c.resolveDiscordSave(r.session);
  assert.equal(loaded.coins, 500);
  assert.equal(
    JSON.parse(data.get("cherrift-discord-backup-v2:a:recovery"))[0].saveData
      .coins,
    900,
  );
  assert.equal(
    JSON.parse(data.get("cherrift-discord-backup-v2:a")).dirty,
    false,
  );
});
for (const kind of ["success", "conflict", "failure"])
  test(`late ${kind} from account A cannot mutate B`, async () => {
    const { context: c, runtime: r, data, applied } = authHarness();
    let finish;
    c.callPlayerApi = () =>
      new Promise((resolve, reject) => {
        finish = kind === "failure" ? reject : resolve;
      });
    const context = c.accountContext(),
      pending = c.sendProgress(
        { coins: 900, security: { accountOwnerId: "a" } },
        context,
      );
    r.session = { user: { id: "b" } };
    r.accountGeneration++;
    r.pendingSave = { coins: 42 };
    r.lastCloudSavedAt = "b1";
    finish(
      kind === "failure"
        ? new Error("network")
        : {
            ok: true,
            conflict: kind === "conflict",
            save_data: { coins: 900, security: { accountOwnerId: "a" } },
            updated_at: "a2",
          },
    );
    await pending.catch(() => {});
    assert.equal(r.lastCloudSavedAt, "b1");
    assert.equal(r.pendingSave.coins, 42);
    assert.equal(data.size, 0);
    assert.equal(applied.length, 0);
  });
test("acknowledging an older write preserves the newer dirty snapshot", async () => {
  const { context: c, runtime: r, data } = authHarness();
  let finish;
  c.callPlayerApi = () => new Promise((resolve) => (finish = resolve));
  const pending = c.sendProgress({
    coins: 600,
    security: { accountOwnerId: "a" },
  });
  r.pendingSave = { coins: 700, security: { accountOwnerId: "a" } };
  finish({ ok: true, updated_at: "r2" });
  await pending;
  const record = JSON.parse(data.get("cherrift-discord-backup-v2:a"));
  assert.equal(record.saveData.coins, 700);
  assert.equal(record.cloudUpdatedAt, "r2");
  assert.equal(record.dirty, true);
});
test("stale bootstrap cannot change the new account revision or UI", async () => {
  const { context: c, runtime: r, applied } = authHarness();
  let finish;
  c.callPlayerApi = () => new Promise((resolve) => (finish = resolve));
  const pending = c.resolveDiscordSave(r.session);
  r.session = { user: { id: "b" } };
  r.activeUserId = "b";
  r.accountGeneration++;
  r.lastCloudSavedAt = "b1";
  finish({ save_data: { coins: 900 }, updated_at: "a2" });
  assert.equal(await pending, null);
  assert.equal(r.lastCloudSavedAt, "b1");
  assert.equal(applied.length, 0);
});

test("lost action acknowledgement retries the same operation ID", async () => {
  const { context: c, runtime: r } = authHarness();
  r.onlinePolicy = true;
  const ids = [];
  c.callPlayerApi = async (_action, payload) => {
    ids.push(payload.operation_id);
    if (ids.length === 1) throw new TypeError("fetch failed");
    return {
      ok: true,
      save_data: { coins: 500, security: { accountOwnerId: "a" } },
      updated_at: "r2",
    };
  };
  await c.gameAction("open_chest", { tier: "common", count: 1 });
  assert.equal(ids.length, 2);
  assert.equal(ids[0], ids[1]);
  assert.equal(r.lastCloudSavedAt, "r2");
});
test("account switching while awaiting a flush cannot replace the new account queue", async () => {
  const { context: c, runtime: r } = authHarness();
  r.onlinePolicy = true;
  let finish;
  c.flushCloudSave = () => new Promise((resolve) => (finish = resolve));
  const pending = c.gameAction("open_chest");
  r.session = { user: { id: "b" } };
  r.accountGeneration++;
  const newQueue = Promise.resolve("new-account");
  r.savePromise = newQueue;
  finish();
  await assert.rejects(pending, /online_account_required/);
  assert.equal(r.savePromise, newQueue);
});
test("a late game action cannot hydrate another account", async () => {
  const { context: c, runtime: r, applied, data } = authHarness();
  r.onlinePolicy = true;
  let finish;
  c.callPlayerApi = () => new Promise((resolve) => (finish = resolve));
  const pending = c.gameAction("open_chest");
  await waitForMockRequest(()=>!!finish);
  r.session = { user: { id: "b" } };
  r.accountGeneration++;
  r.lastCloudSavedAt = "b1";
  finish({
    ok: true,
    updated_at: "a2",
    save_data: { coins: 900, security: { accountOwnerId: "a" } },
  });
  await assert.rejects(pending, /stale_account_response/);
  assert.equal(r.lastCloudSavedAt, "b1");
  assert.equal(applied.length, 0);
  assert.equal(data.size, 0);
});
test("optional service hydration rejects stale contexts and wrong owners", () => {
  const { context: c, runtime: r, data } = authHarness(),
    context = c.accountContext();
  r.accountGeneration++;
  assert.equal(
    c.acceptServerSave({ security: { accountOwnerId: "a" } }, "r2", context),
    false,
  );
  assert.equal(
    c.acceptServerSave({ security: { accountOwnerId: "b" } }, "r3"),
    false,
  );
  assert.equal(data.size, 0);
});
test("a checkpoint unlocks the next chapter using the existing one-star rule", () => {
  let s = act(starter(), "start_run", { stage_id: "world_1_1" }).save;
  s = act(
    s,
    "end_run",
    { run_id: "server-id", star: 1, kills: 30 },
    NOW + 61000,
  ).save;
  assert.ok(s.unlockedStages.includes("world_1_2"));
  assert.ok(!s.unlockedStages.includes("world_2_1"));
});


test("Play joins background cloud recovery instead of failing while reconnect is in flight",async()=>{
 const {context:c,runtime:r,requests}=authHarness();r.cloudReady=false;
 let finish;c.callPlayerApi=action=>{requests.push(action);return new Promise(resolve=>finish=resolve)};
 const background=c.reconnectCloud();const play=c.reconnectCloud();
 await waitForMockRequest(()=>!!finish);assert.deepEqual(requests,["bootstrap_save"]);
 finish({gameplay_policy:"online-v1",save_data:{coins:500,security:{accountOwnerId:"a"}},updated_at:"r2"});
 assert.equal(await background,true);assert.equal(await play,true);
 assert.equal(r.cloudReady,true);assert.equal(r.reconnectPromise,null);
});

test("a rejected pending upload recovers through bootstrap and preserves the local branch",async()=>{
 const {context:c,runtime:r,data,requests,applied}=authHarness();
 r.cloudReady=false;r.onlinePolicy=true;r.pendingSave={coins:900,security:{accountOwnerId:"a"}};
 c.callPlayerApi=async action=>{
  requests.push(action);if(action==="save_progress")throw new Error("cloud_save_rejected");
  return {gameplay_policy:"online-v1",save_data:{coins:500,security:{accountOwnerId:"a"}},updated_at:"r2"};
 };
 assert.equal(await c.reconnectCloud(),true);
 assert.deepEqual(requests,["save_progress","bootstrap_save"]);
 assert.equal(r.cloudReady,true);assert.equal(r.offlineAccount,false);assert.equal(r.pendingSave,null);
 assert.equal(applied.at(-1).coins,500);
 assert.equal(JSON.parse(data.get("cherrift-discord-backup-v2:a:recovery"))[0].saveData.coins,900);
});

test("failed recovery keeps the dirty save and reports a retryable connection error",async()=>{
 const {context:c,runtime:r,data}=authHarness();r.cloudReady=false;r.onlinePolicy=true;
 r.pendingSave={coins:900,security:{accountOwnerId:"a"}};
 c.callPlayerApi=async()=>{throw new Error("network unavailable")};
 assert.equal(await c.reconnectCloud(),false);assert.equal(r.cloudReady,false);
 assert.equal(r.pendingSave.coins,900);assert.equal(r.reconnecting,false);assert.equal(r.reconnectPromise,null);
 assert.match(r.errorDetail,/network unavailable/);
 assert.equal(JSON.parse(data.get("cherrift-discord-backup-v2:a")).saveData.coins,900);
});

test("account switch during reconnect cannot hydrate or mark the next account online",async()=>{
 const {context:c,runtime:r,applied}=authHarness();r.cloudReady=false;
 let finish;c.callPlayerApi=()=>new Promise(resolve=>finish=resolve);
 const old=c.reconnectCloud();await waitForMockRequest(()=>!!finish);
 r.session={user:{id:"b"}};r.activeUserId="b";r.accountGeneration++;r.lastCloudSavedAt="b1";
 r.reconnectPromise=Promise.resolve("new account recovery");
 finish({gameplay_policy:"online-v1",save_data:{coins:500},updated_at:"a2"});
 assert.equal(await old,false);assert.equal(applied.length,0);assert.equal(r.lastCloudSavedAt,"b1");
 assert.equal(await r.reconnectPromise,"new account recovery");
});


test("a refreshed same-account session is updated without rehydrating and retries offline cloud",()=>{
 const {context:c,runtime:r,applied}=authHarness();r.bootstrapDone=true;r.started=true;r.cloudReady=false;
 const refreshed={access_token:"refreshed-fixture",user:{id:"a"}};r.pendingAuthEvent={event:"TOKEN_REFRESHED",session:refreshed};
 let retries=0;c.reconnectCloud=()=>{retries++;return Promise.resolve(true)};
 c.processPendingAuthEvent();assert.equal(r.session,refreshed);assert.equal(retries,1);
 assert.equal(applied.length,0);assert.equal(r.accountGeneration,1);
});


function recoveredPlayHarness({pending=false,gm=true,queueDuringHydration=false,previousRun=false}={}) {
 const auth=authHarness(), online=onlineHarness(), {context:c,runtime:r}=auth;
 const calls=[];let revision=1,server=starter();
 if(gm){server.ownedTitles=["gm"];server.profile.activeTitle="gm";}
 server.unlockedStages.push("world_1_2");server.stageStars.world_1_1=1;server.selectedStageId="world_1_1";
 if(previousRun)server=act(server,"start_run",{stage_id:"world_1_1"}).save;
 online.window.UI.save={...structuredClone(server),selectedStageId:"world_1_2"};
 r.onlinePolicy=true;r.cloudReady=false;
 if(pending)r.pendingSave={...structuredClone(online.window.UI.save),coins:900};
 c.window.UI=online.window.UI;
 c.applySaveToUi=save=>{
  online.window.UI.save=save;
  if(queueDuringHydration)c.queueCloudSave(save);
 };
 online.Game.prototype.getSelectedStage=()=>({id:online.window.UI.save.selectedStageId});
 Object.assign(online.window.CHERRIFT_AUTH,{
  getState:()=>r,captureAccount:c.accountContext,isCurrentAccount:c.isCurrentAccount,
  reconnectCloud:c.reconnectCloud,gameAction:c.gameAction
 });
 c.callPlayerApi=async(action,payload)=>{
  calls.push({action,operation:payload?.operation,stage:payload?.params?.stage_id});
  if(action==="save_progress")throw new Error("cloud_save_rejected");
  if(action==="game_action")server=act(server,payload.operation,payload.params).save;
  return {ok:true,gameplay_policy:"online-v1",save_data:structuredClone(server),updated_at:"r"+(++revision)};
 };
 return {...online,auth,calls,server:()=>server};
}

test("GM Play recovers a rejected save and starts the chapter clicked before hydration",async()=>{
 const f=recoveredPlayHarness({pending:true,queueDuringHydration:true});const game=new f.Game();
 assert.equal(await game.start(),true);assert.equal(game.started,true);
 assert.deepEqual(f.calls.map(x=>x.operation||x.action),["save_progress","bootstrap_save","start_run"]);
 assert.equal(f.server().security.online.run.stageId,"world_1_2");
 assert.equal(f.window.UI.save.selectedStageId,"world_1_2");
 assert.equal(f.server().coins,500,"local fallback cannot mint currency");
 const recovery=JSON.parse(f.auth.data.get("cherrift-discord-backup-v2:a:recovery"));
 assert.equal(recovery[0].saveData.coins,900,"unsynced local branch remains available");
});

test("ordinary Play keeps the selected chapter after loading authoritative cloud state",async()=>{
 const f=recoveredPlayHarness({gm:false});const game=new f.Game();
 assert.equal(await game.start(),true);assert.equal(f.server().security.online.run.stageId,"world_1_2");
});


test("closing an existing run cannot replace the new Play selection with its older chapter",async()=>{
 const f=recoveredPlayHarness({previousRun:true});f.auth.runtime.cloudReady=true;
 const game=new f.Game();assert.equal(await game.start(),true);
 assert.deepEqual(f.calls.map(x=>x.operation||x.action),["abandon_run","start_run"]);
 assert.equal(f.server().security.online.run.stageId,"world_1_2");
});

test("recovered Play still requires chapter unlock when an owned GM title is inactive",async()=>{
 const f=recoveredPlayHarness();f.server().stageStars.world_1_1=0;f.server().profile.activeTitle="";
 const game=new f.Game();assert.equal(await game.start(),false);assert.notEqual(game.started,true);
 assert.equal(f.server().security.online.run,undefined);
 assert.match(f.messages.at(-1),/nincs feloldva/);
});


test("account switching during async recovery archival cannot acknowledge into the new account",async()=>{
 const {context:c,runtime:r,applied,data}=authHarness();r.onlinePolicy=true;
 let finish;c.window.CHERRIFT_RECOVERY={preserve:()=>new Promise(resolve=>finish=resolve)};
 const pending=c.sendProgress({coins:900,security:{accountOwnerId:"a"}});
 await waitForMockRequest(()=>!!finish);
 r.session={user:{id:"b"}};r.accountGeneration++;r.lastCloudSavedAt="b1";
 finish(true);assert.equal(await pending,false);
 assert.equal(r.lastCloudSavedAt,"b1");assert.equal(applied.length,0);assert.equal(data.size,0);
});


test("UI zero skill ranks and key order are equivalent, but actual ranks and resets remain recoverable",()=>{
 const {context:c}=authHarness();
 const server={account:{level:1,skillTreeV082:{ranks:{}}},coins:500};
 const normalized={coins:500,account:{skillTreeV082:{resetCount:0,ranks:{damage:0,maxHp:0}},level:1}};
 assert.equal(c.progressDiffers(normalized,server),false);
 normalized.account.skillTreeV082.ranks.damage=1;assert.equal(c.progressDiffers(normalized,server),true);
 normalized.account.skillTreeV082.ranks.damage=0;normalized.account.skillTreeV082.resetCount=1;
 assert.equal(c.progressDiffers(normalized,server),true);
});


test("an equivalent online revision conflict retries presentation without archiving progress",async()=>{
 const {context:c,runtime:r,data,applied}=authHarness();r.onlinePolicy=true;
 const local={coins:500,account:{level:1},settings:{effectQuality:"low"},security:{accountOwnerId:"a"}};
 const seen=[];
 c.callPlayerApi=async (_action,payload)=>{
  seen.push(payload.expected_updated_at);
  if(seen.length===1)return {conflict:true,updated_at:"r2",save_data:{...local,settings:{effectQuality:"high"}}};
  return {ok:true,updated_at:"r3",save_data:local};
 };
 assert.equal(await c.sendProgress(local),true);
 assert.deepEqual(seen,["r1","r2"]);assert.equal(r.lastCloudSavedAt,"r3");
 assert.equal(data.has("cherrift-discord-backup-v2:a:recovery"),false);
 assert.equal(applied.at(-1).settings.effectQuality,"low");
});

test("a GM reset is still authoritative even when numeric progression happens to match",async()=>{
 const {context:c,runtime:r,data}=authHarness();r.onlinePolicy=true;
 const local={coins:500,prebeta:{serverEdit:{requestId:"old"}},security:{accountOwnerId:"a"}};
 let calls=0;c.callPlayerApi=async()=>{calls++;return {conflict:true,updated_at:"r2",save_data:{...local,prebeta:{serverEdit:{requestId:"reset"}}}};};
 assert.equal(await c.sendProgress(local),false);assert.equal(calls,1);
 assert(data.has("cherrift-discord-backup-v2:a:recovery"));assert.equal(r.lastCloudSavedAt,"r2");
});

test("online presentation conflict retry is bounded",async()=>{
 const {context:c,runtime:r}=authHarness();r.onlinePolicy=true;
 const save={coins:500,security:{accountOwnerId:"a"}};
 let calls=0;c.callPlayerApi=async()=>({conflict:true,updated_at:`r${++calls+1}`,save_data:save});
 assert.equal(await c.sendProgress(save),false);assert.equal(calls,2);
});

test("cloud presentation saves retain valid graphics quality without changing progression",()=>{
 const c=vm.createContext({canonicalSkinId,structuredClone,TextEncoder,Date,serverPower,prepareSave,catalog,MAX_SAVE_BYTES:1500000,
   GM_TITLE_IDS:new Set(["gm","senior_gm","head_gm"]),sanitizeElementalResonance:x=>x,discordProfile:()=>({authProvider:"discord"}),starterSave:starter});
 for(const name of ["isObject","safeText","boundedInteger","sanitizeProgressSave"])vm.runInContext(functionSource(server,name),c);
 const current=starter();current.settings={effectQuality:"medium"};
 for(const quality of ["low","medium","high"]){const value={...current,coins:1e12,settings:{effectQuality:quality}};
  const actual=c.sanitizeProgressSave(value,current,{id:"a"});assert.equal(actual.settings.effectQuality,quality);assert.equal(actual.coins,500);}
 assert.equal(c.sanitizeProgressSave({...current,settings:{effectQuality:"invalid"}},current,{id:"a"}).settings.effectQuality,"medium");
});

test("Sakura Dance canonicalizes owned online skins without creating a duplicate entitlement", () => {
  const save = starter();
  save.selectedSkin = "wuxia_sakura_cherry";
  save.unlockedSkins.push("wuxia_sakura_cherry","sakura_dance_cherry");
  const migrated = prepareSave(save);
  assert.equal(migrated.selectedSkin,"sakura_dance_cherry");
  assert.deepEqual(migrated.unlockedSkins,["cherry_default","sakura_dance_cherry"]);
  assert.equal(catalog.skins.find(skin => skin.id === migrated.selectedSkin).rarity,"Legendary");
});

 test("Gear actions keep the authoritative save path and avoid a second global refresh",async()=>{
 const {window,current,requests}=onlineHarness();current.onlinePolicy=true;
 let refreshes=0;window.UI.refreshMenu=()=>refreshes++;
 // A hidden or absent Gear view retains the ordinary global refresh behavior.
 assert.ok(await window.CHERRIFT_ONLINE.perform("equip",{item_id:"test-item"}));
 assert.deepEqual(requests[0],{operation:"equip",params:{item_id:"test-item"}});
 assert.equal(refreshes,1);
 const source=readFileSync("src/cherrift_online.js","utf8");
 assert.match(source,/gearChange && result && gear && !gear.hidden/);
 const app=readFileSync("src/cherrift_app.js","utf8");
 assert.match(app,/button\.__cherriftItemSignature !== itemSignature/);
 const css=readFileSync("assets/cherrift_desktop_gear.css","utf8");
 for(const q of ["low","medium","high"])assert(css.includes("sakura-elegance/"+q+"/panels/panel-plain.webp"));
 });

test("balance catalog: all gacha probabilities sum to 100 and gear is deliberately reduced",()=>{
  for(const [tier,expected] of Object.entries({common:45,rare:52,epic:61})){
    const table=catalog.balance.gachaTables[tier];
    assert.equal(table.reduce((sum,row)=>sum+row[0],0),100);
    assert.equal(table.filter(row=>row[1]==="gear").reduce((sum,row)=>sum+row[0],0),expected);
  }
  assert.equal(catalog.stages.length,30);
});
test("new pacing releases early mobs gradually and applies a cumulative cap",()=>{
  const source=readFileSync("src/cherrift_app.js","utf8");
  const start=source.indexOf("  proto.spawn = function spawnV041e(");
  const end=source.indexOf("\n  };",start)+5;
  const proto={};
  const context=vm.createContext({proto,window:{CHERRIFT_BALANCE:catalog.balance},goal:g=>g.stage.goalKills,spawnState:g=>g.stageState,trim:()=>{}});
  vm.runInContext(source.slice(start,end),context);
  for(const stage of catalog.stages){
    const game={stage,stageState:{spawnedCount:0,spawnTimer:0,nextRaidAt:stage.raidEvery||99999},player:{},mode:"playing",enemies:[],kills:0,time:0,spawnEnemy(){this.enemies.push({});this.stageState.spawnedCount++;return true;}};
    // Simulate unlimited damage; the pacing budget (not DPS) limits releases.
    for(let i=1;i<=3600;i++){
      game.time=i/10;
      proto.spawn.call(game,.1);
      const cap=catalog.balance.pacing.maxCaps[stage.world-1][stage.index-1];
      assert.ok(game.enemies.length<=cap);
      game.kills+=game.enemies.length;game.enemies=[];
      if(i===205&&stage.id==="world_1_1")assert.equal(game.kills,4);
      if(i===605&&stage.id==="world_1_1")assert.equal(game.kills,20);
      if(game.kills>=stage.goalKills-(stage.boss?1:0))break;
    }
    assert.equal(game.kills,stage.goalKills-(stage.boss?1:0),stage.id);
  }
});
test("balance-aware tickets reject premature clears; first/repeat XP and reward receipts are distinct",()=>{
  const start=(save,now)=>act(save,"start_run",{stage_id:"world_1_1",balance_version:catalog.balance.gearRoll.version},now).save;
  let s=start(starter(),NOW);
  assert.throws(()=>act(s,"end_run",{run_id:"server-id",star:3,kills:120},NOW+60000),/invalid_run_progress/);
  const before=s.coins;
  s=act(s,"checkpoint_run",{run_id:"server-id",star:1,kills:20},NOW+65000).save;
  const checkpoint=s.coins;
  assert.equal(checkpoint-before,20);
  s=act(s,"checkpoint_run",{run_id:"server-id",star:1,kills:20},NOW+66000).save;
  assert.equal(s.coins,checkpoint);
  s=act(s,"end_run",{run_id:"server-id",star:3,kills:120},NOW+185000).save;
  assert.equal(s.account.totalXp,168);
  assert.equal(s.coins,before+380);
  assert.equal(s.stats.bosses,0);
  assert.equal(s.energy,45);
  const firstGear=s.inventory.length;
  assert.ok(firstGear>=1);
  s=start(s,NOW+200000);
  s=act(s,"end_run",{run_id:"server-id",star:3,kills:120},NOW+385000).save;
  assert.equal(s.account.totalXp,266);
  assert.equal(s.stats.bosses,0);
  assert.equal(s.coins,before+380+230);
});
test("authoritative food snapshot preserves the last use, then consumes exactly once",()=>{
  let s=starter();s.bag.items.coin_cookie=1;
  s=act(s,"use_food",{food_id:"coin_cookie"}).save;
  assert.equal(s.buffs.active[0].value,.12);
  s.buffs.active[0].runs=1;
  s=act(s,"start_run",{stage_id:"world_1_1",balance_version:catalog.balance.gearRoll.version}).save;
  assert.equal(s.buffs.active.length,0);
  assert.equal(s.security.online.run.buffSnapshot.coin,.12);
  const r=act(s,"end_run",{run_id:"server-id",star:3,kills:120},NOW+185000).save;
  assert.equal(r.coins,500+380+Math.floor(230*.12));
});
test("existing gear is rebalanced once without changing ID, lock, slot or inventory ownership",()=>{
  const save=starter();
  save.inventory=[{id:"old-gear",slot:"Weapon",rarity:"Epic",sourceWorld:1,itemLevel:1,locked:true,stats:{damage:90},baseStats:{damage:90}}];
  const next=prepareSave(save,NOW,()=>.5),item=next.inventory[0];
  assert.equal(item.id,"old-gear");assert.equal(item.locked,true);assert.equal(item.slot,"Weapon");
  assert.ok(item.stats.damage<6);
  assert.equal(item.preBalance1223Stats.damage,90);
  assert.deepEqual(prepareSave(next,NOW,()=>.8).inventory[0],item);
});
test("Gacha outcomes can award coin, food, energy and guarantee unowned skin or essence",()=>{
  const roll=(x,save=starter())=>applyGameAction(save,"open_chest",{tier:"common",count:1},{now:NOW,random:()=>x,id:()=>crypto.randomUUID()});
  assert.equal(roll(.50).rewards[0].kind,"coins");
  assert.equal(roll(.75).rewards[0].kind,"food");
  assert.equal(roll(.93).rewards[0].kind,"energy");
  const s=starter();s.unlockedSkins=catalog.skins.map(x=>x.id);s.gacha.pity={common:9};
  assert.equal(roll(.5,s).rewards[0].kind,"essence");
});
test("Arsenal consumes actual world materials and prevents partial energy waste",()=>{
  const s=starter();s.energy=95;s.energyState.drinks.small=1;
  assert.throws(()=>act(s,"drink_energy",{kind:"small"}),/drink_unavailable/);
  s.account.level=12;s.coins=10000;s.bag.materials.gearScrap=100;
  for(const slot of catalog.balance.slotOrder)s.arsenal.slots[slot].level=10;
  s.bag.materials.stones.copper=3;s.bag.materials.stones.iron=0;
  assert.throws(()=>act(s,"upgrade_arsenal",{slot:"Weapon"}),/not_enough_materials/);
  s.bag.materials.stones.iron=1;
  const r=act(s,"upgrade_arsenal",{slot:"Weapon"}).save;
  assert.equal(r.bag.materials.stones.iron,0);assert.equal(r.bag.materials.stones.copper,1);
});
