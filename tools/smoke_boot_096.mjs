import assert from "node:assert/strict";
import vm from "node:vm";
import {stripTypeScriptTypes} from "node:module";
import {applyGameAction,canonicalSkinId,prepareSave,serverPower,catalog} from "../supabase/functions/_shared/gameplay.mjs";
import { checkPcMenuCleanup } from "./pc_cleanup_checks.mjs";
import { expandSmokeCss, nestedSmokeStyles } from "./helpers/smoke_css.mjs";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requested =
  process.argv.find(argument => argument.startsWith("--case="))?.slice(7) ||
  "desktop";

const cases = {
  desktop: [1440, 900],
  "wide-desktop": [1920, 1080],
  "short-desktop": [1128, 584],
  "phone-portrait": [390, 844],
  "phone-landscape": [844, 390],
  "returning-session": [1280, 760],
  "gm-returning-session": [1280, 760],
  "gm-phone": [390, 844],
  "auth-timeout": [1280, 760],
  "cloud-timeout": [390, 844]
};

if (!cases[requested]) {
  throw new Error(`Unknown smoke case: ${requested}`);
}

const [width, height] = cases[requested];
const authTimeoutCase = requested === "auth-timeout";
const cloudTimeoutCase = requested === "cloud-timeout";
const gmReturning = ["gm-returning-session","gm-phone"].includes(requested);
let sanitizeServerSave;
if (gmReturning) {
  const c=vm.createContext({console,Date,crypto,TextEncoder,structuredClone,applyGameAction,canonicalSkinId,prepareSave,serverPower,catalog,
    createClient:()=>({}),Deno:{env:{get:()=>""},serve(){}},Request,Response,Headers});
  const source=stripTypeScriptTypes(await readFile(new URL("../supabase/functions/player-api/index.ts",import.meta.url),"utf8"),{mode:"transform"}).replace(/^import .*;\s*$/gm,"");
  vm.runInContext(source+"\nglobalThis.sanitize=sanitizeProgressSave;",c);sanitizeServerSave=c.sanitize;
}
const returning = requested === "returning-session" || gmReturning || cloudTimeoutCase;
const runtimeErrors = [];
const missingLocalRequests = [];
let activeWindow = null;
let nextStartResponse;
let startRequestCount = 0;
let authGetSessionCalls = 0;
let authGetSessionBeforeUi = 0;
let cloudBootstrapCalls = 0;
let delayedSubresourceRequested = false;
const activeMutationObservers = new Set();
const maxMutationObserverCallbacks = 5000;
let mutationObserverCallbacks = 0;
let phaseObserverCallbacks = 0;
let mutationObserverRunaway = false;

function log(message) {
  console.log(`[boot-smoke] ${requested} · ${message}`);
}

function printable(value) {
  if (value instanceof Error) return value.stack || value.message;
  if (typeof value === "string") return value;
  try { return JSON.stringify(value); }
  catch (_) { return String(value); }
}

function recordRuntimeError(kind, values) {
  const message = `${kind}: ${values.map(printable).join(" ")}`;
  runtimeErrors.push(message);
  console.error(`[boot-smoke] ${requested} · ${message}`);
}

function safeSnapshot() {
  const window = activeWindow;
  if (!window) return { window: "not-created" };

  let boot = null;
  let auth = null;

  try { boot = window.CHERRIFT_BOOT?.getState?.() || null; }
  catch (error) { boot = { snapshotError: printable(error) }; }

  try { auth = window.CHERRIFT_AUTH?.getState?.() || null; }
  catch (error) { auth = { snapshotError: printable(error) }; }

  return {
    documentReadyState: window.document?.readyState || "unknown",
    bodyClass: window.document?.body?.className || "",
    bootElement: window.document?.getElementById('bootV060')?.outerHTML?.slice(0,300) || null,
    boot,
    auth,
    globals: {
      UI: !!window.UI,
      save: !!window.UI?.save,
      game: !!window.UI?.game,
      prebeta: window.__CHERRIFT_PREBETA_READY__ === true,
      live: window.__CHERRIFT_LIVE_READY__ === true,
      cleanRuntime: !!window.__CHERRIFT_CLEAN_RUNTIME__,
      runtimeReady: window.__CHERRIFT_RUNTIME_READY__ === true
    },
    runtimeErrors: runtimeErrors.slice(-8)
  };
}

function diagnosticText(label) {
  let snapshot;
  try { snapshot = JSON.stringify(safeSnapshot(), null, 2); }
  catch (error) { snapshot = `snapshot_failed: ${printable(error)}`; }

  return [
    "",
    `[boot-smoke] DIAGNOSTICS · ${requested} · ${label}`,
    snapshot
  ].join("\n");
}

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".wav": "audio/wav"
};

function safeFile(urlPath) {
  const pathname = decodeURIComponent(
    new URL(urlPath, "http://localhost").pathname
  );
  const requestedPath = path.resolve(
    root,
    `.${pathname === "/" ? "/index.html" : pathname}`
  );

  return requestedPath === root ||
    requestedPath.startsWith(`${root}${path.sep}`)
    ? requestedPath
    : null;
}

const server = createServer(async (request, response) => {
  const pathname = decodeURIComponent(
    new URL(request.url || "/", "http://localhost").pathname
  );

  if (
    requested === "wide-desktop" &&
    pathname === "/__boot-smoke-delayed-subresource.html"
  ) {
    delayedSubresourceRequested = true;
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store"
    });
    // Intentionally leave this optional subresource unfinished. DOMContentLoaded
    // has already made the game interactive, while window.load must remain
    // pending. The boot controller must not wait for this response.
    return;
  }

  const file = safeFile(request.url || "/");

  if (!file) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const info = await stat(file);
    const target = info.isDirectory() ? path.join(file, "index.html") : file;

    response.writeHead(200, {
      "content-type":
        contentTypes[path.extname(target).toLowerCase()] ||
        "application/octet-stream",
      "cache-control": "no-store"
    });
    const data=await readFile(target);
    response.end(nestedSmokeStyles.has(path.basename(target))
      ? expandSmokeCss(data.toString("utf8")) : data);
  } catch (_) {
    missingLocalRequests.push(String(request.url || ""));
    response.writeHead(404);
    response.end("Not found");
  }
});

await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}/`;

function canvasContext() {
  const gradient = { addColorStop() {} };
  const values = {
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    createPattern: () => ({ setTransform() {} }),
    getImageData: (_x, _y, w = 1, h = 1) => ({
      data: new Uint8ClampedArray(Math.max(4, w * h * 4)),
      width: w,
      height: h
    }),
    createImageData: (w = 1, h = 1) => ({
      data: new Uint8ClampedArray(Math.max(4, w * h * 4)),
      width: w,
      height: h
    }),
    measureText: text => ({ width: String(text).length * 8 }),
    isPointInPath: () => false,
    isPointInStroke: () => false
  };

  return new Proxy(values, {
    get(target, property) {
      return property in target ? target[property] : () => {};
    },
    set(target, property, value) {
      target[property] = value;
      return true;
    }
  });
}

function cloneJson(value) {
  try { return structuredClone(value); }
  catch (_) {
    try { return JSON.parse(JSON.stringify(value)); }
    catch (_) { return value; }
  }
}

function fallbackStarterSave(window, userId = "") {
  let save;

  try {
    save = window.CherriftStorage?.defaults?.();
  } catch (_) {}

  if (!save || typeof save !== "object") {
    save = {
      coins: 500,
      keys: 0,
      chests: { common: 3, rare: 0, epic: 0 },
      energy: 50,
      selectedSkin: "cherry_default",
      unlockedSkins: ["cherry_default"],
      selectedStageId: "world_1_1",
      unlockedStages: ["world_1_1"],
      clearedStages: {},
      stageStars: {},
      stageStats: {},
      firstClearClaimed: {},
      inventory: [],
      equipped: {},
      account: {
        level: 1,
        xp: 0,
        totalXp: 0,
        skillPoints: 1,
        manualV052: true,
        tree: { power: 0, vitality: 0, haste: 0, fortune: 0 },
        skillTreeV082: { ranks: {} },
        skillTreeV082Migrated: true
      },
      profile: {
        name: "Returning Cherry",
        activeTitle: "",
        frameId: "frame0lvl"
      },
      ownedTitles: [],
      settings: {
        volume: 60,
        touchMode: true,
        fpsLimit: 60
      }
    };
  }

  const result = cloneJson(save);
  result.profile ||= {};
  result.profile.name ||= "Returning Cherry";
  if (gmReturning) {
    result.profile.activeTitle = "head_gm";
    result.ownedTitles = ["head_gm"];
    result.unlockedSkins = (window.CHERRIFT_DATA?.skins || [])
      .map(skin => skin.id).filter(id => !["gunner_cherry","ninja_cherry"].includes(id));
    result.prebeta = {...result.prebeta, gmAccessActive:false};
  }
  result.security = {
    ...(result.security || {}),
    accountOwnerId: String(userId || "")
  };

  return result;
}

function createFakeSupabase(window) {
  let session = returning
    ? {
        access_token: "smoke-access-token",
        refresh_token: "smoke-refresh-token",
        expires_in: 3600,
        token_type: "bearer",
        user: {
          id: "returning-user",
          email: "returning@example.invalid",
          user_metadata: { full_name: "Returning Cherry" },
          identities: [
            {
              provider: "discord",
              identity_data: {
                provider_id: "987654321",
                full_name: "Returning Cherry"
              }
            }
          ]
        }
      }
    : null;

  const authListeners = new Set();
  let updatedAt = "2026-08-20T00:00:00.000Z";
  let authoritativeSave = null;

  function emitAuth(event) {
    for (const listener of authListeners) {
      queueMicrotask(() => {
        try { listener(event, session); }
        catch (error) {
          recordRuntimeError("supabase-auth-listener", [error]);
        }
      });
    }
  }

  async function invoke(_functionName, options = {}) {
    const body = options?.body || {};
    const action = String(body.action || "");

    switch (action) {
      case "bootstrap_save": {
        cloudBootstrapCalls += 1;
        if (cloudTimeoutCase) return new Promise(() => {});
        const save = fallbackStarterSave(window, session?.user?.id || "");
        authoritativeSave = cloneJson(save);
        return {
          data: {
            gameplay_policy:"online-v1",
            save_data: save,
            created: false,
            updated_at: updatedAt
          },
          error: null
        };
      }

      case "save_progress":
        if (gmReturning) authoritativeSave=sanitizeServerSave(body.save_data,authoritativeSave,session.user);
        updatedAt = new Date().toISOString();
        return {
          data: {
            ok: true,
            conflict: false,
            ...(gmReturning ? {save_data:cloneJson(authoritativeSave)} : {}),
            updated_at: updatedAt
          },
          error: null
        };

      case "game_action": {
        if(!gmReturning)return {data:{ok:true},error:null};
        if(body.operation==="start_run") {
          startRequestCount++;
          const response=nextStartResponse;
          nextStartResponse=null;
          if(response) await response.promise;
        }
        const result=applyGameAction(authoritativeSave,body.operation,body.params);
        authoritativeSave=result.save;updatedAt=new Date().toISOString();
        return {data:{ok:true,save_data:cloneJson(authoritativeSave),rewards:result.rewards,updated_at:updatedAt},error:null};
      }
      case "reward_catalog":
        return { data: { resources: [] }, error: null };

      case "list_mail":
        return { data: { messages: [] }, error: null };

      case "mark_mail_read":
        return { data: { ok: true }, error: null };

      case "claim_mail":
      case "redeem":
        return {
          data: {
            result: {
              save_data: fallbackStarterSave(
                window,
                session?.user?.id || ""
              )
            }
          },
          error: null
        };

      default:
        return { data: { ok: true }, error: null };
    }
  }

  function queryResult(data = null) {
    return { data, error: null };
  }

  function makeQuery() {
    const query = {
      select() { return query; },
      insert() { return query; },
      upsert() { return query; },
      update() { return query; },
      delete() { return query; },
      eq() { return query; },
      neq() { return query; },
      in() { return query; },
      is() { return query; },
      order() { return query; },
      limit() { return query; },
      range() { return query; },
      maybeSingle() { return Promise.resolve(queryResult(null)); },
      single() { return Promise.resolve(queryResult(null)); },
      then(resolve, reject) {
        return Promise.resolve(queryResult([])).then(resolve, reject);
      }
    };
    return query;
  }

  const client = {
    auth: {
      async getSession() {
        authGetSessionCalls += 1;
        if (!window.UI?.save || !window.UI?.game) {
          authGetSessionBeforeUi += 1;
        }
        if (authTimeoutCase) return new Promise(() => {});
        return { data: { session }, error: null };
      },

      async getUser() {
        return { data: { user: session?.user || null }, error: null };
      },

      async signInWithOAuth(request) {
        return {
          data: {
            provider: request?.provider || "discord",
            url: "https://discord.test/oauth"
          },
          error: null
        };
      },

      onAuthStateChange(callback) {
        authListeners.add(callback);
        // Returning-session deliberately invokes synchronously. Auth v3 must
        // still deduplicate this event with its detached getSession probe.
        if (requested === "returning-session") callback("INITIAL_SESSION", session);
        else queueMicrotask(() => callback("INITIAL_SESSION", session));

        return {
          data: {
            subscription: {
              unsubscribe() {
                authListeners.delete(callback);
              }
            }
          }
        };
      },

      async signOut() {
        session = null;
        emitAuth("SIGNED_OUT");
        return { error: null };
      }
    },

    functions: { invoke },

    from() {
      return makeQuery();
    },

    async rpc() {
      return queryResult(null);
    },

    channel() {
      const channel = {
        on() { return channel; },
        subscribe(callback) {
          if (typeof callback === "function") {
            queueMicrotask(() => callback("SUBSCRIBED"));
          }
          return channel;
        },
        unsubscribe() {
          return Promise.resolve("ok");
        }
      };
      return channel;
    },

    removeChannel() {
      return Promise.resolve("ok");
    },

    storage: {
      from() {
        return {
          async upload() { return queryResult(null); },
          async download() { return queryResult(null); },
          getPublicUrl() {
            return { data: { publicUrl: "https://assets.test.invalid/file" } };
          }
        };
      }
    }
  };

  return client;
}

function installBrowserStubs(window) {
  window.__CHERRIFT_BOOT_SMOKE__ = true;

  if (requested === "wide-desktop") {
    window.document.addEventListener(
      "DOMContentLoaded",
      () => {
        const frame = window.document.createElement("iframe");
        frame.hidden = true;
        frame.title = "";
        frame.src = "__boot-smoke-delayed-subresource.html";
        window.document.body.appendChild(frame);
      },
      { once: true }
    );
  }

  if (authTimeoutCase || cloudTimeoutCase) {
    window.CHERRIFT_TIMEOUTS = {
      // The auth-timeout case intentionally outlives the whole Guest login
      // assertion. Passing proves that getSession() is detached from startup,
      // rather than merely hidden behind another short timeout.
      authBootstrapMs:authTimeoutCase ? 30000 : 120,
      authSessionMs:100,
      authLockMs:100,
      cloudBootstrapMs:180,
      functionInvokeMs:150,
      oauthStartMs:120,
      authSignOutMs:120
    };
  }

  // IMPORTANT: do not globally shorten browser timers.
  // The previous 20 ms clamp accelerated polling/refresh loops until JSDOM
  // starved its own event loop.
  const touchDevice = requested.startsWith("phone") || requested === "gm-phone";

  Object.defineProperties(window, {
    innerWidth: { configurable: true, value: width },
    innerHeight: { configurable: true, value: height },
    devicePixelRatio: { configurable: true, value: 1 },
    visualViewport: {
      configurable: true,
      value: {
        width,
        height,
        addEventListener() {},
        removeEventListener() {}
      }
    }
  });

  Object.defineProperty(window.navigator, "maxTouchPoints", {
    configurable: true,
    value: touchDevice ? 5 : 0
  });

  window.matchMedia = query => {
    const max = query.match(/max-width\s*:\s*(\d+)px/i);
    const min = query.match(/min-width\s*:\s*(\d+)px/i);
    const portrait = query.includes("orientation:portrait");
    const landscape = query.includes("orientation:landscape");
    const coarse = query.includes("pointer:coarse");
    const fine = query.includes("pointer:fine");

    const matches =
      (!max || width <= Number(max[1])) &&
      (!min || width >= Number(min[1])) &&
      (!portrait || height >= width) &&
      (!landscape || width > height) &&
      (!coarse || touchDevice) &&
      (!fine || !touchDevice) &&
      !query.includes("prefers-reduced-motion");

    return {
      matches,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => true
    };
  };

  // Preloaded portraits are inserted into the DOM. Keep a real img and mock loading only.
  const NativeImage = window.Image;
  class FakeImage extends window.HTMLImageElement {
    constructor(width=192,height=192) {
      const img = new NativeImage(width,height);
      Object.setPrototypeOf(img, FakeImage.prototype);
      Object.defineProperties(img,{
        naturalWidth:{value:192,writable:true},
        naturalHeight:{value:192,writable:true},
        complete:{value:false,writable:true}
      });
      img.decoding = "async";
      img._src = "";
      return img;
    }

    set src(value) {
      this._src = String(value);
      this.setAttribute("src",this._src);

      const strip = this._src.match(
        /_(idle2|walk_attack_ranged|attack_ranged|attack_melee|idle|walk|ranged|skill|attack|melee|dash)_(?:down|up|left|right)\.png/i
      );

      if (strip) {
        const frames =
          strip[1] === "idle"
            ? 4
            : strip[1] === "skill" &&
                this._src.includes("succubus_cherry")
              ? 8
              : 6;

        this.width = this.naturalWidth = 192 * frames;
        this.height = this.naturalHeight = 192;
      }

      if (this._src.includes("assets/effects/warrior_cherry/")) {
        this.width = this.naturalWidth = 1448;
        this.height = this.naturalHeight = 1086;
      }

      queueMicrotask(() => {
        this.complete = true;
        const event = new window.Event("load");
        this.dispatchEvent(event);
      });
    }

    get src() {
      return this._src;
    }

    decode() {
      return Promise.resolve();
    }
  }

  window.Image = FakeImage;

  window.Audio = class {
    constructor(source = "") {
      this.src = source;
      this.volume = 1;
      this.currentTime = 0;
    }
    load() {}
    play() { return Promise.resolve(); }
    pause() {}
    cloneNode() { return new window.Audio(this.src); }
  };

  window.HTMLCanvasElement.prototype.getContext = function() {
    const context = canvasContext();
    context.canvas = this;
    return context;
  };

  window.HTMLCanvasElement.prototype.toDataURL =
    () => "data:image/png;base64,";

  window.HTMLCanvasElement.prototype.getBoundingClientRect =
    () => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      width,
      height,
      toJSON() { return this; }
    });

  window.Element.prototype.scrollIntoView ||= () => {};
  window.Element.prototype.scrollBy ||= () => {};
  window.scrollTo = () => {};
  window.confirm = () => true;
  window.Element.prototype.animate ||= () => ({
    cancel() {},
    finished: Promise.resolve()
  });
  window.HTMLElement.prototype.requestFullscreen ||=
    () => Promise.resolve();
  window.document.exitFullscreen ||= () => Promise.resolve();
  window.navigator.vibrate ||= () => true;
  window.requestIdleCallback ||= callback =>
    window.setTimeout(
      () => callback({
        didTimeout: false,
        timeRemaining: () => 20
      }),
      1
    );
  window.cancelIdleCallback ||=
    handle => window.clearTimeout(handle);

  window.ResizeObserver ||= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: { writeText: async () => {} }
  });

  // Keep production MutationObserver behavior enabled. A previous smoke stub
  // hid a real runtime feedback loop that starved rendering and left the live
  // loading facade at 3%. Track and bound callbacks so future observer storms
  // fail deterministically instead of hanging the CI worker.
  const NativeMutationObserver = window.MutationObserver;
  window.MutationObserver = class BootSmokeMutationObserver {
    constructor(callback) {
      this.origin = new Error().stack?.split("\n").slice(2, 5).join("\n");
      this.callbacks = 0;
      this.lastMutations = [];
      this.inner = new NativeMutationObserver(records => {
        this.callbacks += 1;
        this.lastMutations = records.slice(0, 4).map(record => ({
          type: record.type,
          target: record.target.id || record.target.nodeName,
          className: typeof record.target.className === "string" ? record.target.className : "",
          parent: record.target.parentElement?.id || record.target.parentElement?.className,
          attribute: record.attributeName
        }));
        mutationObserverCallbacks += 1;
        phaseObserverCallbacks += 1;

        if (phaseObserverCallbacks > maxMutationObserverCallbacks) {
          if (!mutationObserverRunaway) {
            mutationObserverRunaway = true;
            console.error("[boot-smoke] observer diagnostics", JSON.stringify(
              [...activeMutationObservers].sort((a,b)=>b.callbacks-a.callbacks)
                .slice(0, 8).map(({origin,callbacks,lastMutations})=>({origin,callbacks,lastMutations})), null, 2));
            for (const observer of activeMutationObservers) {
              observer.disconnect();
            }
            recordRuntimeError("mutation-observer-runaway", [
              `more than ${maxMutationObserverCallbacks} callbacks in one boot/route phase`
            ]);
          }
          return;
        }

        callback(records, this);
      });
      activeMutationObservers.add(this);
    }

    observe(...args) { return this.inner.observe(...args); }
    disconnect() { return this.inner.disconnect(); }
    takeRecords() { return this.inner.takeRecords(); }
  };

  window.addEventListener("error", event => {
    recordRuntimeError("window-error", [
      event.message || event.error || "unknown error"
    ]);
  });

  window.addEventListener("unhandledrejection", event => {
    recordRuntimeError("unhandled-rejection", [
      event.reason || "unknown rejection"
    ]);
  });

  const fakeClient = createFakeSupabase(window);
  const fakeFactory = () => fakeClient;

  // Auth already supports this hook.
  window.__CHERRIFT_SUPABASE_FACTORY__ = fakeFactory;

  // Live Services captures window.supabase.createClient when its script loads,
  // so keep the vendor namespace but force createClient to use the same fake
  // client. This prevents any real Supabase connection during smoke tests.
  let supabaseNamespace = { createClient: fakeFactory };

  Object.defineProperty(window, "supabase", {
    configurable: true,
    enumerable: true,
    get() {
      return supabaseNamespace;
    },
    set(value) {
      if (value && (typeof value === "object" || typeof value === "function")) {
        supabaseNamespace = value;
      } else {
        supabaseNamespace = {};
      }

      try {
        supabaseNamespace.createClient = fakeFactory;
      } catch (_) {
        supabaseNamespace = {
          ...supabaseNamespace,
          createClient: fakeFactory
        };
      }
    }
  });
}

function fatalErrors() {
  return runtimeErrors.filter(message =>
    !/Could not load link/i.test(message) &&
    !/Not implemented: HTMLCanvasElement/i.test(message)
  );
}

async function waitFor(check, message, timeout = 30000) {
  const startedAt = Date.now();

  while (true) {
    const fatal = fatalErrors();

    if (fatal.length) {
      const diagnostics = diagnosticText(
        `${message} · runtime error`
      );
      console.error(diagnostics);
      throw new Error(
        `Runtime error while waiting for ${message}:\n${fatal[0]}`
      );
    }

    try {
      const value = check();
      if (value) return value;
    } catch (error) {
      const diagnostics = diagnosticText(
        `${message} · check threw`
      );
      console.error(diagnostics);
      throw error;
    }

    // A busy event loop may resume after the deadline with readiness already
    // satisfied. Check the actual state before deciding the wait timed out.
    if (Date.now() - startedAt >= timeout) break;
    await new Promise(resolve => setTimeout(resolve, 25));
  }

  const diagnostics = diagnosticText(`${message} · timeout`);
  console.error(diagnostics);
  throw new Error(`Timed out after ${timeout} ms: ${message}`);
}

function click(window, element, label) {
  assert.ok(element, `${label}: control exists`);
  element.dispatchEvent(
    new window.MouseEvent("click", {
      bubbles: true,
      cancelable: true
    })
  );
}

const virtualConsole = new VirtualConsole();

virtualConsole.on("jsdomError", error => {
  const message = String(error?.message || error);

  if (
    /Not implemented: HTMLCanvasElement/i.test(message) ||
    /Could not load link/i.test(message)
  ) {
    return;
  }

  recordRuntimeError("jsdom", [error]);
});

virtualConsole.on("error", (...values) => {
  recordRuntimeError("console-error", values);
});

async function closeServerBounded(timeout = 1500) {
  server.closeIdleConnections?.();
  server.closeAllConnections?.();

  await Promise.race([
    new Promise(resolve => {
      try {
        server.close(() => resolve("closed"));
      } catch (_) {
        resolve("already-closed");
      }
    }),
    new Promise(resolve => setTimeout(() => resolve("timeout"), timeout))
  ]);
}

let dom;

try {
  log("opening app");

  dom = await JSDOM.fromURL(
    requested === "desktop"
      ? `${baseUrl}?test=${encodeURIComponent(requested)}`
      : `${baseUrl}?smoke=${encodeURIComponent(requested)}`,
    {
      runScripts: "dangerously",
      resources: "usable",
      pretendToBeVisual: true,
      virtualConsole,
      beforeParse(window) {
        activeWindow = window;
        installBrowserStubs(window);
      }
    }
  );

  const { window } = dom;
  const { document } = window;
  activeWindow = window;

  log("waiting for boot controller");
  await waitFor(
    () => window.CHERRIFT_BOOT?.getState,
    "boot controller",
    15000
  );

  if (returning) {
    log("waiting for returning Discord session");

    await waitFor(
      () => {
        const boot = window.CHERRIFT_BOOT?.getState?.();
        const auth = window.CHERRIFT_AUTH?.getState?.();

        return (
          boot?.phase === "start" &&
          boot?.stable === true &&
          auth?.mode === "discord" &&
          auth?.signedIn === true &&
          !!window.UI?.save
        );
      },
      "returning Discord session",
      30000
    );
  } else {
    log("waiting for auth choice");

    await waitFor(
      () => {
        const boot = window.CHERRIFT_BOOT?.getState?.();
        const auth = window.CHERRIFT_AUTH?.getState?.();

        return (
          boot?.phase === "auth" &&
          auth?.mode === "gate"
        );
      },
      "auth choice",
      20000
    );

    if (authTimeoutCase) {
      // startAuthGate intentionally schedules session discovery on the next
      // timer turn so the local Guest UI is usable first. Depending on runner
      // timing, the gate can therefore become observable one turn before
      // getSession starts. Wait for that intended background transition instead
      // of sampling it synchronously and producing a flaky failure.
      await waitFor(
        () => authGetSessionCalls > 0,
        "auth-timeout background session probe",
        5000
      );
    }

    log("choosing Guest");
    click(
      window,
      document.getElementById("bootGuestV096"),
      `${requested} Guest login`
    );

    log("waiting for Guest save/runtime");
    await waitFor(
      () => {
        const boot = window.CHERRIFT_BOOT?.getState?.();
        const auth = window.CHERRIFT_AUTH?.getState?.();

        return (
          boot?.phase === "start" &&
          boot?.stable === true &&
          auth?.mode === "guest" &&
          !!window.UI?.save
        );
      },
      "Guest startup",
      30000
    );
  }

  const state = window.CHERRIFT_BOOT.getState();
  const auth = window.CHERRIFT_AUTH?.getState?.();

  if (requested === "desktop") {
    assert.equal(
      window.__CHERRIFT_STARTUP_TRACE__?.active,
      false,
      "desktop: startup diagnostics stay disabled on a normal page URL"
    );
  }

  assert.equal(
    authGetSessionBeforeUi,
    0,
    `${requested}: Supabase session discovery never runs before UI/save/game initialization`
  );

  if (cloudTimeoutCase) {
    assert.equal(auth?.mode, "discord", "cloud-timeout: Discord identity remains active");
    assert.equal(auth?.cloudReady, false, "cloud-timeout: unavailable cloud is not reported ready");
    assert.equal(auth?.offlineAccount, true, "cloud-timeout: account-bound fallback is active");
    assert.equal(
      window.UI?.save?.security?.accountOwnerId,
      "returning-user",
      "cloud-timeout: fallback remains bound to the authenticated account"
    );
  }

  if (returning) {
    assert.equal(
      cloudBootstrapCalls,
      1,
      `${requested}: INITIAL_SESSION and getSession share one cloud bootstrap`
    );
  }

  if (requested === "returning-session") {
    window.UI.save.coins = 4321;
    window.CherriftStorage.save(window.UI.save);
    const backup = JSON.parse(
      window.localStorage.getItem("cherrift-discord-backup-v2:returning-user") || "null"
    );
    assert.equal(backup?.saveData?.coins, 4321, "returning-session: account backup is synchronous");

    await window.CHERRIFT_AUTH.applySessionForTesting({
      user:{
        id:"brand-new-discord-user",
        user_metadata:{ full_name:"Brand New Cherry" },
        identities:[{
          provider:"discord",
          identity_data:{ provider_id:"1122334455" }
        }]
      }
    });

    assert.equal(window.CHERRIFT_AUTH.getState().account?.id, "brand-new-discord-user", "returning-session: account switch changes UUID");
    assert.equal(window.UI.save.security?.accountOwnerId, "brand-new-discord-user", "returning-session: save owner follows switched UUID");
    assert.equal(window.UI.save.coins, 500, "returning-session: previous account currency is not inherited");
  }

  log(
    `ready · mode=${auth?.mode || "unknown"} · ` +
    `waitingFor=${state.waitingFor || "none"}`
  );

  assert.equal(
    state.phase,
    "start",
    `${requested}: click-to-start phase`
  );
  assert.equal(
    state.stable,
    true,
    `${requested}: startup stable`
  );
  assert.equal(
    state.saveReady,
    true,
    `${requested}: save ready`
  );
  assert.equal(
    state.prebeta,
    true,
    `${requested}: pre-beta ready`
  );
  assert.equal(
    state.runtime,
    true,
    `${requested}: runtime ready`
  );

  if (requested === "wide-desktop") {
    await waitFor(
      () => delayedSubresourceRequested,
      "wide-desktop delayed optional subresource request",
      5000
    );
    assert.notEqual(
      document.readyState,
      "complete",
      "wide-desktop: lobby becomes ready before the global load event"
    );

    const wallet = document.getElementById("desktopCurrencyV0943");
    assert.ok(wallet, "wide-desktop: canonical desktop wallet exists");
    assert.equal(
      wallet.querySelectorAll(":scope > span[title]").length,
      4,
      "wide-desktop: canonical desktop wallet has four compact currencies"
    );

    window.UI.save.coins = 987654;
    window.dispatchEvent(
      new window.CustomEvent("cherrift:savechange", {
        detail: { source: "wide-desktop-smoke" }
      })
    );
    await waitFor(
      () => wallet.querySelector(':scope > span[title="Coin"] b')?.textContent === "987654",
      "wide-desktop live wallet refresh",
      5000
    );

    const prebetaCss = await readFile(
      path.join(root, "assets/cherrift_prebeta.css"),
      "utf8"
    );
    const compactBreakpoint = prebetaCss.indexOf(
      "@media(min-width:821px) and (max-width:1500px)"
    );
    assert.ok(compactBreakpoint > 0, "wide-desktop: compact breakpoint exists");
    const wideDesktopCss = prebetaCss.slice(0, compactBreakpoint);
    assert.match(
      wideDesktopCss,
      /#desktopCurrencyV0943 img\{[^}]*width:18px!important[^}]*height:18px!important/,
      "wide-desktop: currency images are bounded outside the 1500px breakpoint"
    );
    assert.match(
      wideDesktopCss,
      /#resourceBarV082\{display:none!important\}/,
      "wide-desktop: duplicate legacy resource bar is hidden"
    );
  }

  assert.ok(
    window.UI?.save,
    `${requested}: UI.save exists`
  );
  assert.ok(
    window.UI?.game,
    `${requested}: UI.game exists`
  );
  assert.ok(
    window.__CHERRIFT_CLEAN_RUNTIME__ ||
      window.__CHERRIFT_RUNTIME_READY__,
    `${requested}: Clean Runtime active`
  );

  const gunner = window.CHERRIFT_CONFIG.player.skins.gunner_cherry;
  assert.equal(gunner?.attackType, "ranged", `${requested}: Gunner registers before game startup`);
  assert.equal(gunner?.attackMovementMode, "mobile", `${requested}: Gunner can fire while moving`);
  assert.equal(window.CHERRIFT_DATA.skins.filter(skin => skin.id === "gunner_cherry").length, 1);
  assert.equal(window.CHERRIFT_SKILL_ICONS.forSkin("gunner_cherry"),
    "assets/player/skins/gunner_cherry/gunner_cherry_skill_icon.png");
  await window.UI.game.assetReady;
  const gunnerKeys = Object.entries(gunner.states).flatMap(([state, definition]) =>
    Object.keys(definition.dirs).map(direction => `player_gunner_cherry_${state}_${direction}`));
  const gameAssets = window.UI.game.assets;
  assert(gunnerKeys.every(key => !gameAssets.get(key)), "Gunner combat sprites wait until needed");
  const gunnerSkin = window.CHERRIFT_DATA.skins.find(skin => skin.id === "gunner_cherry");
  await gameAssets.prepareSkin(gunnerSkin);
  assert(gunnerKeys.every(key => gameAssets.get(key)), "Gunner combat sprites are ready for a run");
  assert(!gameAssets.get("player_ninja_cherry_idle_down"), "Preparing Gunner leaves Ninja assets deferred");
  // Exercise both meadow worlds through the fully installed production stack.
  for(const world of [1,2]) {
  const api=world===1?window.CHERRIFT_WORLD1:window.CHERRIFT_WORLD2;
  const meadowProbe=Object.create(window.CherriftGame.prototype);
  Object.assign(meadowProbe,{stage:{id:`world_${world}_1`,world},save:{settings:{effectQuality:'high'}},
    __meadowSeed:'production-smoke',w:width,h:height,zoom:1.14,camera:{x:0,y:0},
    player:{x:0,y:0,r:18},enemies:[],pickups:[],bullets:[],effects:[],
    canvas:document.createElement('canvas'),ctx:canvasContext()});
  meadowProbe.drawPlayer=()=>{};
  meadowProbe.generateMap();
  assert(meadowProbe.obstacles.every(o=>o.meadow),`${requested}: actual generateMap uses new meadow assets`);
  assert.equal(meadowProbe.hitObstacle(),false,`${requested}: spawn is open`);
  const meadowRock=meadowProbe.__cherriftCleanSolidObjects.find(o=>o.objectKey==='rock1');
  meadowProbe.player.x=meadowRock.x;meadowProbe.player.y=meadowRock.y;
  assert.equal(meadowProbe.hitObstacle(),true,`${requested}: actual collision uses new footprints`);
  await api.selectArt(meadowProbe);
  meadowProbe.drawWorld(meadowProbe.ctx);
  assert.equal(meadowProbe.__meadowArt.tier,'high',`${requested}: actual renderer has decoded tier assets`);
  assert.equal(window.CHERRIFT_RUNTIME.worldMaps[world].objects,api.spec.objects);
  assert.equal(window.CHERRIFT_RUNTIME.worldMaps[world].ground,api.spec.ground);
  meadowProbe.mode='playing';meadowProbe.player.invuln=10;meadowProbe.player.hp=100;
  meadowProbe.player.x=meadowRock.x+120;
  const passingMob={x:meadowRock.x-5,y:meadowRock.y,r:20,hp:34,maxHp:34,speed:100,hit:0,phase:0,enemyType:'pink_slime',spec:{ranged:false}};
  meadowProbe.enemies=[passingMob];const beforeMobX=passingMob.x;
  meadowProbe.updateEnemies(.1);
  assert(passingMob.x>beforeMobX,`${requested}: actual enemy AI crosses player-blocking props`);
  }
  const gunnerProbe = Object.create(window.CherriftGame.prototype);
  gunnerProbe.player = {skin:"gunner_cherry",x:0,y:0,speed:200,attackCastTimer:.2};
  gunnerProbe.activeSkinConfig = () => gunner;
  gunnerProbe.hitObstacle = () => false;
  gunnerProbe.movePlayer({x:1,y:0},.1);
  assert.equal(gunnerProbe.player.x,20,`${requested}: actual movement stack preserves full firing speed`);
  assert.ok(document.querySelector('link[href*="cherrift_presentation.css"]'),`${requested}: presentation CSS is in the initial document`);
  assert.ok(window.CHERRIFT_PRESENTATION,`${requested}: presentation lifecycle is initialized`);
  const profileImages=Array.from(document.querySelectorAll("#railProfileIconV060 img,#railProfileIconV082 img"));
  const patchCopy=document.querySelector("#menu .patch-card > p");
  const patchTextNode=patchCopy?.firstChild;
  const patchText=patchCopy?.textContent;
  const walletNodes = [...document.querySelectorAll("#resourceBarV082 span")];
  const drawerNodes = [...document.querySelectorAll("#mobileMenuV082 button")];
  for(let refresh=0;refresh<3;refresh++) window.UI.refreshMenu();
  assert.deepEqual([...document.querySelectorAll("#resourceBarV082 span")], walletNodes, "wallet nodes remain stable");
  assert.deepEqual([...document.querySelectorAll("#mobileMenuV082 button")], drawerNodes, "drawer nodes remain stable");
  assert.equal(document.querySelectorAll("#gearRarityFiltersV0931, #upgradePreviewV060, #upgradeTabsV061, #v052Tree").length, 0, "retired panels stay absent");
  await Promise.resolve();
  await new Promise(resolve=>setTimeout(resolve,80));
  const currentProfileImages=Array.from(document.querySelectorAll("#railProfileIconV060 img,#railProfileIconV082 img"));
  assert.equal(currentProfileImages.length,profileImages.length,`${requested}: profile layers stay stable`);
  profileImages.forEach((image,index)=>assert.equal(currentProfileImages[index],image,`${requested}: refresh preserves avatar/frame image identity`));
  assert.ok(patchTextNode,`${requested}: update card has a description`);
  assert.equal(patchCopy.textContent,patchText,`${requested}: update card copy does not alternate between legacy versions`);
  assert.equal(patchCopy.firstChild,patchTextNode,`${requested}: menu refresh does not rewrite the update card description`);

  assert.deepEqual(
    missingLocalRequests,
    [],
    `${requested}: active startup makes no missing local file request`
  );

  assert.equal(
    document.body.classList.contains("v060-booting"),
    true,
    `${requested}: lobby remains covered before Start`
  );

  log("releasing lobby");
  assert.equal(window.__CHERRIFT_ONLINE_INSTALLED__,true,`${requested}: online authority hooks install before gameplay can start`);
  click(
    window,
    document.getElementById("bootStartV096"),
    `${requested} click-to-start`
  );

  await waitFor(
    () => !document.body.classList.contains("v060-booting"),
    "lobby release",
    10000
  );

  // Start consumes every opening gesture. Menu interactions must wait until
  // the fading boot overlay is removed, just as they do in the browser.
  await waitFor(
    () => !document.getElementById("bootV060"),
    "boot overlay dismissal before menu interactions",
    30000
  );
  assert.equal(window.CHERRIFT_BOOT.getState().released,true,`${requested}: Start completed before menu actions`);

  if (gmReturning) {
    assert.equal(window.CHERRIFT_AUTH.getState().onlinePolicy,true);
    assert.equal(window.CHERRIFT_PREBETA.hasActiveGmAccess(window.UI.save),true);
    assert.ok(window.UI.save.unlockedSkins.includes("gunner_cherry"),"GM preview includes Gunner");
    const raw=fallbackStarterSave(window,window.CHERRIFT_AUTH.getState().account.id);
    const context=window.CHERRIFT_AUTH.captureAccount();
    for(let i=0;i<3;i++) {
      assert.equal(window.CHERRIFT_AUTH.acceptServerSave(cloneJson(raw),`gm-revision-${i}`,context),true);
      window.UI.refreshMenu();
      window.CherriftStorage.save(window.UI.save);
      assert.equal(await window.CHERRIFT_AUTH.flushCloudSave(),true,"GM autosave accepts the authoritative server response");
      await new Promise(resolve=>setTimeout(resolve,100));
      assert.equal(document.body.classList.contains("obtained-open-v098"),false,
        "GM hydration and repeated autosaves never announce the preview skin as loot");
    }
    const recoveryKey="cherrift-discord-backup-v2:"+context.userId+":recovery";
    assert.equal(JSON.parse(window.localStorage.getItem(recoveryKey)||"[]").length,0,
      "GM preview hydration does not accumulate recovery snapshots");
    const gunner=window.CHERRIFT_DATA.skins.find(skin=>skin.id==="gunner_cherry");
    assert.equal(window.CHERRIFT_OBTAINED.show([{kind:"skin",key:"skin:gunner_cherry",skinId:gunner.id,label:gunner.name,amount:1,rarity:gunner.rarity}],{source:"gacha"}),true);
    assert.equal(document.body.classList.contains("obtained-open-v098"),true,"explicit acquisitions still open");
    click(window,document.getElementById("obtainedClaimV098"),"claim explicit reward");
    window.CherriftStorage.save(window.UI.save);
    await new Promise(resolve=>setTimeout(resolve,150));
    assert.equal(document.body.classList.contains("obtained-open-v098"),false,"Claim stays closed");
    window.UI.open("skins");
    const ninjaCard=document.querySelector('[data-v093-skin="ninja_cherry"]');
    assert(ninjaCard,"Ninja is available in the actual selector");click(window,ninjaCard,"choose Ninja");
    click(window,document.querySelector('[data-v093-equip]'),"equip Ninja");
    assert.equal(window.UI.save.selectedSkin,"ninja_cherry");
    assert.equal(await window.CHERRIFT_AUTH.flushCloudSave(),true);
    assert.equal(window.UI.save.selectedSkin,"ninja_cherry","server acknowledgement retains GM preview selection");
    assert.equal(window.UI.game.save,window.UI.save,"menu and gameplay share acknowledged save");
    assert.equal(window.UI.game.activeSkinData().id,"ninja_cherry");
    const backup=JSON.parse(window.localStorage.getItem("cherrift-discord-backup-v2:"+context.userId));
    assert.equal(backup.saveData.selectedSkin,"ninja_cherry","reload backup retains equipped skin");
    assert(!backup.saveData.prebeta.gmAccessBackup.unlockedSkins.includes("ninja_cherry"),"GM selection never grants permanent ownership");
    window.UI.save.selectedStageId="world_6_5";window.CherriftStorage.save(window.UI.save);
    await window.CHERRIFT_AUTH.flushCloudSave();
    window.UI.open("worlds");
    click(window,document.querySelector("#worldSelectorV0942 [data-world-start]"),"open World 6 chapters");
    const playButton=await waitFor(()=>document.querySelector("#chapterSelectorV0942 .rg-play"),"Rift Gallery play control",5000);
    const delayedStart=Promise.withResolvers();
    nextStartResponse=delayedStart;
    const previousStarts=startRequestCount;
    click(window,playButton,"start World 6 from chapter selector");
    assert(document.body.classList.contains("cr-run-starting"),"loading opens with the chapter gesture");
    const pendingStart=window.UI.game.__cherriftRunStart;
    assert(pendingStart,"chapter gesture owns the run start");
    const duplicateStart=window.UI.game.start();
    assert.equal(window.UI.game.__cherriftRunStart,pendingStart,"repeated starts retain the same loading transaction");
    await waitFor(()=>startRequestCount>previousStarts,"online start reaches server",5000);
    assert(document.body.classList.contains("cr-run-starting"),"loading remains visible during authorization");
    delayedStart.resolve();
    await Promise.all([pendingStart,duplicateStart]);
    assert.equal(startRequestCount,previousStarts+1,"one online start for repeated gestures");
    assert(!document.body.classList.contains("cr-run-starting"),"loading releases after gameplay is ready");
    assert(document.getElementById("stageLoading").classList.contains("hidden"));
    assert.equal(window.UI.game.mode,"playing","actual GM run starts on World 6");
    assert.equal(window.UI.game.stage.world,6,"World 6 is never remapped to World 3");
    assert.equal(window.UI.game.player.skin,"ninja_cherry","actual spawned actor is Ninja");
    assert.equal(window.UI.game.__reworkArt.world,6);window.UI.game.drawWorld(window.UI.game.ctx);
    await waitFor(()=>!window.UI.game.__v062StartPromise && document.body.classList.contains("is-playing"),"first run fully presented",5000);
    // End through the native path so the next run exercises server acknowledgement again.
    window.UI.quit();await window.CHERRIFT_AUTH.flushCloudSave();
    await waitFor(()=>window.UI.save.security?.online?.run?.ended,"first server run closed",5000);
    window.UI.save.selectedSkin="fairy_cherry";
    window.UI.save.selectedStageId="training_test";window.CherriftStorage.save(window.UI.save);
    await window.CHERRIFT_AUTH.flushCloudSave();await window.UI.game.start();
    assert.equal(window.UI.game.mode,"playing");assert(window.UI.game.stage.training);
    assert.equal(window.UI.game.__reworkArt.world,0);
    const trainingMap=window.UI.game.__reworkMap;
    assert(trainingMap.flowerCount>10000,"training retains a dense flower field outside the lane");
    for(const flowers of trainingMap.chunks.values())for(const flower of flowers) {
      const top=flower.y-flower.drawH*flower.anchor;
      const bottom=top+flower.drawH;
      assert(top>450||bottom< -450,"training keeps complete flower sprites outside the full-width dummy lane");
    }
    assert(window.UI.game.enemies.some(e=>e.isTrainingDummyV094));
    await waitFor(()=>!window.UI.game.__v062StartPromise && document.body.classList.contains("is-playing"),"training fully presented",5000);
    const trainingGame=window.UI.game;
    assert.equal(trainingGame.player.skin,"fairy_cherry","Training Test spawns the equipped Fairy Cherry");
    trainingGame.drawWorld(trainingGame.ctx);
    await waitFor(
      () => trainingGame.time >= 1 && document.getElementById("timer")?.textContent !== "00:00",
      "Training Test keeps rendering and the HUD clock advances",
      8000
    );
    window.UI.quit();
    await waitFor(()=>window.UI.save.security?.online?.run?.ended,"training server run closed",5000);
    await window.CHERRIFT_AUTH.flushCloudSave();

  }

  if (requested === "desktop" || requested === "phone-portrait") {
    if (requested === "desktop") {
      const settleMenu=()=>new Promise(resolve=>setTimeout(resolve,180));
      const assertStable=async(selector,refresh,label)=>{
        await settleMenu();
        const before=Array.from(document.querySelectorAll(selector));
        assert.ok(before.length,`${label}: visible elements exist`);
        for(let index=0;index<3;index++)refresh();
        await settleMenu();
        const after=Array.from(document.querySelectorAll(selector));
        assert.equal(after.length,before.length,`${label}: layer count stays stable`);
        before.forEach((node,index)=>assert.equal(after[index],node,`${label}: unchanged state preserves DOM identity`));
      };
      window.UI.open("arsenalV070");
      await assertStable("#arsenalGridV070 .arsenal-card-v070,#arsenalGridV070 img",()=>{
        window.CHERRIFT_V070.render();window.UI.refreshMenu();
      },"Arsenal");
      const weaponState=window.UI.save.arsenal.slots.Weapon;
      const previousLevel=weaponState.level;
      weaponState.level=previousLevel+1;
      window.CHERRIFT_V070.render();
      assert.match(document.querySelector('[data-v070-slot-card="Weapon"] h2').textContent,new RegExp(`Lv\\.${previousLevel+1}\\b`),"Arsenal still reflects a changed level");
      weaponState.level=previousLevel;window.CHERRIFT_V070.render();
      window.UI.open("gear");window.UI.renderGear();
      await assertStable("#gear [data-v0560-slot],#gear .gear-arsenal-level-v0932",()=>{
        window.UI.renderGear();window.UI.refreshMenu();
      },"Gear slots and level badges");
      window.UI.open("playerUpgrade");
      await assertStable("#skillTreeTrackV082 .skill-node-action-v100,#skillTreeTrackV082 img",()=>{
        window.CHERRIFT_V082.renderSkillTree();window.UI.refreshMenu();
      },"Upgrade icons");
      const firstBranch=document.querySelector("[data-v096-skill-branch]")?.dataset.v096SkillBranch;
      for(const branch of document.querySelectorAll("[data-v096-skill-branch]")){
        const branchId=branch.dataset.v096SkillBranch;
        document.querySelector(`[data-v096-skill-branch="${branchId}"]`).click();
        await assertStable("#skillTreeTrackV082 .skill-node-action-v100,#skillTreeTrackV082 img",()=>window.CHERRIFT_V082.renderSkillTree(),`Upgrade branch ${branchId}`);
      }
      document.querySelector(`[data-v096-skill-branch="${firstBranch}"]`)?.click();
      window.CHERRIFT_ACCOUNT_MAIL.openProfile();
      await assertStable("#profileBugfixV0941 .profile-avatar-bf img",()=>{
        window.CHERRIFT_ACCOUNT_MAIL.renderProfile();window.UI.refreshMenu();
      },"Profile portrait and frame");
      window.UI.open("menu");
    }
    const coinsBeforePreview=window.UI.save.coins;
    assert.equal(await window.UI.game.start(),false,`${requested}: Guest preview cannot start reward-bearing gameplay`);
    assert.notEqual(window.UI.game.mode,"playing",`${requested}: online-only gameplay gate remains active`);
    assert.equal(window.UI.save.coins,coinsBeforePreview,`${requested}: preview gate never changes progression`);
    window.UI.open("settings");
    const settingsRoot=document.getElementById("settings");
    for(const tab of ["general","audio","display","controls","account","general"]){
      const button=settingsRoot.querySelector('[data-v060-settings="'+tab+'"]');
      assert.ok(button,"Settings tab "+tab+" exists");
      assert.equal(button.hidden,false,"Settings tab "+tab+" remains available in the lobby");
      button.click();
      assert.equal(settingsRoot.querySelector('[data-v060-settings-page].active')?.dataset.v060SettingsPage,tab,"Settings tab changes synchronously: "+tab);
    }
    // Theme is intentionally retired from both Settings layouts. The legacy
    // theme/save implementation may still mount hidden nodes during refresh.
    const retiredThemeTab=settingsRoot.querySelector('[data-v060-settings="theme"]');
    const retiredThemePage=settingsRoot.querySelector('[data-v060-settings-page="theme"]');
    if(retiredThemeTab){
      assert.ok(retiredThemeTab.hidden || window.getComputedStyle(retiredThemeTab).display==="none","Retired Theme tab is hidden");
      retiredThemeTab.click();
      assert.notEqual(settingsRoot.querySelector('[data-v060-settings-page].active')?.dataset.v060SettingsPage,"theme","Retired Theme cannot be selected");
    }
    if(retiredThemePage){
      assert.ok(retiredThemePage.hidden || window.getComputedStyle(retiredThemePage).display==="none","Retired Theme page is hidden");
      assert.equal(retiredThemePage.classList.contains("active"),false,"Retired Theme page never activates");
    }
    window.UI.open("menu");
    const canonicalNav = document.getElementById("globalMobileNavV052");
    const expectedNavLabels = ["Cherry", "Gear", "Home", "Gacha", "More"];
    const navLabels = () => Array.from(canonicalNav?.querySelectorAll(":scope > button > b") || [])
      .map(label => label.textContent.trim());
    const unstableNavLabels = [];
    let navDomRewrites = 0;
    const navStabilityObserver = new window.MutationObserver(records => {
      navDomRewrites += records.filter(record => record.type === "childList" || record.type === "characterData").length;
      const labels = navLabels();
      if (labels.join("|") !== expectedNavLabels.join("|")) unstableNavLabels.push(labels);
    });

    assert.equal(
      canonicalNav?.dataset.cherriftCanonicalNav,
      "1",
      `${requested}: canonical mobile navigation is present`
    );
    assert.deepEqual(
      navLabels(),
      expectedNavLabels,
      `${requested}: canonical navigation starts with stable labels`
    );
    navStabilityObserver.observe(canonicalNav, { childList:true, characterData:true, subtree:true });

    window.UI.open("gachaV082");
    await waitFor(
      () => !document.getElementById("gachaChestOnlyV12")?.classList.contains("hidden"),
      `${requested} equipment chest route`,
      5000
    );
    assert.equal(
      document.querySelectorAll("#gachaChestOnlyV12 [data-gco-open]").length,
      2,
      `${requested}: Gacha exposes exactly 1x and 10x chest actions`
    );

    window.UI.openWorldSelect();
    await waitFor(
      () => !document.getElementById("worldSelectorV0942")?.classList.contains("hidden"),
      `${requested} world carousel route`,
      5000
    );
    assert.equal(
      document.getElementById("worldsV094"),
      null,
      `${requested}: retired World grid is never created`
    );
    assert.ok(
      document.querySelector("#worldSelectorV0942 .selector-card-v0942"),
      `${requested}: World carousel renders one focused world card`
    );

    window.UI.open("skins");
    await waitFor(
      () => !!document.querySelector("#skins .skin-showcase-v093 .skin-art-v093"),
      `${requested} Cherry selector art`,
      5000
    );
    if (requested === "phone-portrait") {
      const skinSelector = document.querySelector("#skins .skin-selector-v093");
      assert.equal(
        window.getComputedStyle(skinSelector).display,
        "grid",
        "phone-portrait: Cherry selector keeps a sized grid instead of a collapsing flex stack"
      );
      const sharedUiCss = await readFile(
        path.join(root, "assets/cherrift_ui.css"),
        "utf8"
      );

      assert.match(
        sharedUiCss,
        /#skins \.skin-selector-v093\{[^}]*grid-template-rows:minmax\(220px,1fr\) 104px 76px!important/,
        "phone-portrait: Cherry selector reserves a visible splash row"
      );

      assert.match(
        sharedUiCss,
        /#skins \.skin-showcase-v093\{[^}]*grid-row:1!important/,
        "phone-portrait: Cherry splash card occupies the sized selector row"
      );
    }

    window.UI.open("playerUpgrade");
    await waitFor(
      () => document.querySelectorAll("#skillBranchTabsV096 > button").length === 4 &&
        document.querySelectorAll("#playerUpgrade .skill-list-v096 .skill-node-v082").length > 0,
      `${requested} four-tab Player Upgrade list`,
      10000  // ← Dupla timeout mobilhoz
    );
    assert.equal(
      document.querySelector("#playerUpgrade .skill-core-v082"),
      null,
      `${requested}: removed Cherry core is not rendered`
    );
    if (requested === "phone-portrait") {
      const runtimeCss = await readFile(
        path.join(root, "assets/cherrift_runtime.css"),
        "utf8"
      );
      assert.doesNotMatch(
        runtimeCss,
        /#playerUpgrade \.skill-tree-track-v082\{[^}]*min-width:900px!important/,
        "phone-portrait: Skill Tree canvas is not fixed at 900px"
      );
    }

    await Promise.resolve();
    await Promise.resolve();
    navStabilityObserver.disconnect();
    assert.deepEqual(
      unstableNavLabels,
      [],
      `${requested}: navigation labels never enter a legacy order during route changes`
    );
    assert.equal(
      navDomRewrites,
      0,
      `${requested}: route changes do not rebuild canonical navigation DOM`
    );
  }

  assert.equal(
    document.body.classList.contains("v062-startup-failed"),
    false,
    `${requested}: no startup failure`
  );

  const remainingErrors = fatalErrors();
  if (remainingErrors.length) {
    console.error(diagnosticText("post-start runtime errors"));
  }

  assert.deepEqual(
    remainingErrors,
    [],
    `${requested}: no runtime errors`
  );

  assert.equal(
    mutationObserverRunaway,
    false,
    `${requested}: MutationObservers remain bounded during startup`
  );

  if (["desktop","wide-desktop","short-desktop"].includes(requested)) {
    log("checking PC menu cleanup and deferred refreshes");
    await checkPcMenuCleanup(window,requested === "desktop",route=>{
      phaseObserverCallbacks=0;
      log(`PC route ${route}`);
    });
  }
  log("PASS");
  if (process.env.CHERRIFT_SMOKE_OBSERVER_DIAGNOSTICS === "1") {
    console.log(JSON.stringify([...activeMutationObservers].sort((a,b)=>b.callbacks-a.callbacks)
      .map(({origin,callbacks,lastMutations})=>({origin,callbacks,lastMutations})), null, 2));
  }
  console.log(
    `PASS ${requested} ${width}x${height} · deterministic Clean Runtime boot · ` +
    `observer callbacks=${mutationObserverCallbacks}`
  );
} catch (error) {
  console.error(diagnosticText("case failed"));
  throw error;
} finally {
  activeWindow = dom?.window || activeWindow;

  for (const observer of activeMutationObservers) {
    try { observer.disconnect(); }
    catch (_) {}
  }


  // A MutationObserver callback may already have queued one final UI microtask.
  // Drain it before JSDOM invalidates window.document, then disconnect again in
  // case that last patch pass reattached an observer.
  await Promise.resolve();
  await Promise.resolve();
  for (const observer of activeMutationObservers) {
    try { observer.disconnect(); }
    catch (_) {}
  }
  activeMutationObservers.clear();

  if (dom) {
    try { dom.window.close(); }
    catch (error) {
      console.warn(
        `[boot-smoke] ${requested} · JSDOM close warning: ${printable(error)}`
      );
    }
  }

  await closeServerBounded(1500);
  activeWindow = null;
}

