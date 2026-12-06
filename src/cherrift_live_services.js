(() => {
  "use strict";
  if (window.__CHERRIFT_LIVE_SERVICES_V12__) return;
  window.__CHERRIFT_LIVE_SERVICES_V12__ = true;

  const VERSION = "1.3.0-swift-bloom-network";
  const CONFIG = window.CHERRIFT_SUPABASE_CONFIG || {};
  const listeners = new Set();
  const networkStats={mailRequests:0,mailCoalesced:0,mailCacheHits:0,mailStaleDiscarded:0,catalogRequests:0,authRefreshSkipped:0};
  const MAIL_POLL_MS=60000;
  let mailEpoch=0,mailFlight=null,lastMailSuccess=0,lastMailContext=null,optionalTimer=0;
  function sessionContext(){
    const context=window.CHERRIFT_AUTH?.captureAccount?.();
    return context?.userId&&String(state.session?.user?.id||'')===context.userId&&window.CHERRIFT_AUTH.isCurrentAccount(context)?context:null;
  }
  const sessionIsCurrent=context=>!!context&&String(state.session?.user?.id||'')===context.userId&&window.CHERRIFT_AUTH?.isCurrentAccount?.(context);
  const sameContext=(a,b)=>a?.userId===b?.userId&&a?.generation===b?.generation;
  function invalidateMail(){mailEpoch++;lastMailSuccess=0;lastMailContext=null;mailFlight=null;}
  function clearMailTimer(){window.clearTimeout(state.refreshTimer);state.refreshTimer=0;}
  function scheduleMail(){
    clearMailTimer();
    if(!sessionContext()||document.hidden||window.navigator?.onLine===false)return;
    state.refreshTimer=window.setTimeout(()=>refreshMail({silent:true,automatic:true}),MAIL_POLL_MS);
  }

  const state = {
    client: null,
    session: null,
    messages: [],
    catalog: [],
    ready: false,
    starting: false,
    refreshTimer: 0,
    busy: new Set()
  };

  const isObject = value =>
    !!value && typeof value === "object" && !Array.isArray(value);

  const clone = value => {
    try { return structuredClone(value); }
    catch (_) {
      try { return JSON.parse(JSON.stringify(value)); }
      catch (_) { return value; }
    }
  };

  const sleep = ms =>
    new Promise(resolve => window.setTimeout(resolve, ms));

  function emit(type, detail = {}) {
    const payload = { type, ...detail, state: snapshot() };
    for (const listener of listeners) {
      try { listener(payload); }
      catch (error) {
        console.warn("[CHERRIFT Live Services] listener failed", error);
      }
    }
    window.dispatchEvent(
      new CustomEvent(`cherrift:live:${type}`, { detail: payload })
    );
  }

  function snapshot() {
    return {
      ready: state.ready,
      session: state.session,
      messages: sessionContext()?state.messages.map(message => ({ ...message })):[],
      catalog: sessionContext()?state.catalog.map(row => ({ ...row })):[]
    };
  }

  async function invoke(action, payload = {}) {
    if (!state.client) throw new Error("client_unavailable");
    const context = window.CHERRIFT_AUTH?.captureAccount?.();
    if (context && String(state.session?.user?.id || "") !== context.userId) throw new Error("stale_account_response");

    const { data, error } = await state.client.functions.invoke(
      "player-api",
      {
        body: { action, ...payload }
      }
    );
    if (context && !sessionIsCurrent(context)) throw new Error("stale_account_response");

    if (error) {
      let detail = data?.error || error.message || "edge_function_error";

      if (error.context instanceof Response) {
        try {
          detail =
            (await error.context.clone().json())?.error ||
            detail;
        } catch (_) {}
      }

      throw new Error(detail);
    }

    if (data?.error) throw new Error(data.error);
    const update = data?.save_data ? data : data?.result;
    if (update?.save_data && update?.updated_at) {
      window.CHERRIFT_AUTH?.acceptServerSave?.(update.save_data, update.updated_at, context);
    }
    return data || {};
  }

  function applyServerSave(nextSave) {
    if (!isObject(nextSave) || !window.UI?.save) return;
    const context = window.CHERRIFT_AUTH?.captureAccount?.();
    if (!context?.userId || String(nextSave.security?.accountOwnerId || "") !== context.userId) return;

    const current = UI.save;
    for (const key of Object.keys(current)) delete current[key];
    Object.assign(current, clone(nextSave));

    window.CHERRIFT_ECONOMY_V11?.normalize?.(current);
    if (UI.game) UI.game.save = current;

    try {
      window.CherriftStorage?.save?.(current);
    } catch (error) {
      console.warn("[CHERRIFT Live Services] local save failed", error);
    }

    UI.refreshMenu?.();
    window.dispatchEvent(
      new CustomEvent("cherrift:savechange", {
        detail: { source: "server" }
      })
    );
  }

  let catalogFlight = null;
  function refreshCatalog() {
    const context=window.CHERRIFT_AUTH?.captureAccount?.();
    const userId=String(state.session?.user?.id||"");
    const key=context&&userId===context.userId?JSON.stringify([userId,context.generation]):null;
    if(key&&catalogFlight?.key===key)return catalogFlight.promise;
    const promise=refreshCatalogNow();
    if(key){
      const flight={key,promise};
      catalogFlight=flight;
      const clear=()=>{if(catalogFlight===flight)catalogFlight=null;};
      promise.then(clear,clear);
    }
    return promise;
  }

  async function refreshCatalogNow() {
    if (!state.session?.user) {
      state.catalog = [];
      emit("catalog");
      return [];
    }

    const context=sessionContext();
    if(!context)return [];
    try {
      networkStats.catalogRequests++;
      const data = await invoke("reward_catalog");
      if(!sessionIsCurrent(context))return [];
      state.catalog = Array.isArray(data.resources)
        ? data.resources.filter(
            row =>
              row?.active !== false &&
              !String(row?.id || "").startsWith("key.") &&
              row?.id !== "chest.legendary"
          )
        : [];
      emit("catalog");
    } catch (error) {
      if(!sessionIsCurrent(context))return [];
      console.warn(
        "[CHERRIFT Live Services] catalog refresh failed",
        error
      );
    }

    return state.catalog;
  }

  function refreshMail({silent=false,automatic=false,maxAge=0}={}) {
    clearMailTimer();
    const context=sessionContext();
    if(!context){
      if(!state.session?.user&&state.messages.length){state.messages=[];emit("mail");}
      return Promise.resolve([]);
    }
    if(automatic&&(document.hidden||window.navigator?.onLine===false))return Promise.resolve(state.messages);
    if(mailFlight&&sameContext(mailFlight.context,context)&&mailFlight.epoch===mailEpoch){
      networkStats.mailCoalesced++;
      return mailFlight.promise;
    }
    if(lastMailSuccess&&sameContext(lastMailContext,context)&&maxAge>0&&Date.now()-lastMailSuccess<maxAge){
      networkStats.mailCacheHits++;scheduleMail();return Promise.resolve(state.messages);
    }
    const flight={context,epoch:mailEpoch,promise:null};
    mailFlight=flight;
    flight.promise=Promise.resolve().then(async()=>{
      if(!sessionIsCurrent(context)||flight.epoch!==mailEpoch)return [];
      try{
        networkStats.mailRequests++;
        const data=await invoke("list_mail");
        if(!sessionIsCurrent(context)||flight.epoch!==mailEpoch){networkStats.mailStaleDiscarded++;return [];}
        const next=Array.isArray(data.messages)?data.messages:[];
        // Preserve optimistic reads while mark_mail_read is pending.
        for(const message of next)if(state.busy.has("read:"+message.id))message.read=true;
        const changed=JSON.stringify(next)!==JSON.stringify(state.messages);
        state.messages=next;lastMailSuccess=Date.now();lastMailContext=context;
        if(changed)emit("mail");
        return state.messages;
      }catch(error){
        if(!sessionIsCurrent(context)||flight.epoch!==mailEpoch){networkStats.mailStaleDiscarded++;return [];}
        if(!silent)console.warn("[CHERRIFT Live Services] mail refresh failed",error);
        emit("error",{error,action:"list_mail"});
        return state.messages;
      }finally{
        if(mailFlight===flight){mailFlight=null;if(sessionIsCurrent(context))scheduleMail();}
      }
    });
    return flight.promise;
  }

  async function markRead(mailId) {
    const context=sessionContext(),busy=state.busy,key="read:"+mailId;
    const message=state.messages.find(item=>item.id===mailId);
    if(!context||!message||message.read||busy.has(key))return message||null;
    busy.add(key);invalidateMail();message.read=true;emit("mail");
    try{
      await invoke("mark_mail_read",{mail_id:mailId});
      if(!sessionIsCurrent(context))return null;
      const current=state.messages.find(item=>item.id===mailId);
      if(current)current.read=true;
      return current||message;
    }catch(error){
      if(sessionIsCurrent(context)){
        const current=state.messages.find(item=>item.id===mailId);
        if(current&&!current.claimed)current.read=false;
        emit("mail");
      }
      throw error;
    }finally{
      busy.delete(key);
      if(sessionIsCurrent(context)){invalidateMail();scheduleMail();}
    }
  }

  async function claimMail(mailId,{refresh=true}={}) {
    const context=sessionContext(),busy=state.busy,key="claim:"+mailId;
    if(!context)throw new Error("stale_account_response");
    if(!mailId||busy.has(key))throw new Error("mail_busy");
    busy.add(key);invalidateMail();
    try{
      const data=await invoke("claim_mail",{mail_id:mailId});
      if(!sessionIsCurrent(context))throw new Error("stale_account_response");
      // invoke already accepts a revision-bearing authoritative save.
      if(!data.result?.updated_at)applyServerSave(data.result?.save_data);
      invalidateMail();
      const message=state.messages.find(item=>item.id===mailId);
      if(message){message.read=true;message.claimed=true;}
      emit("mail",{claimedId:mailId});
      if(refresh)await refreshMail({silent:true});
      if(!sessionIsCurrent(context))throw new Error("stale_account_response");
      return data.result||data;
    }finally{
      busy.delete(key);
      if(sessionIsCurrent(context)&&!mailFlight)scheduleMail();
    }
  }

  async function redeem(code) {
    const cleanCode = String(code || "").trim();
    if (cleanCode.length < 8) {
      throw new Error("invalid_redeem_code");
    }

    const data = await invoke("redeem", {
      code: cleanCode
    });

    if(!data.result?.updated_at)applyServerSave(data.result?.save_data);
    emit("redeem", { result: data.result || data });
    return data.result || data;
  }

  function onChange(listener) {
    if (typeof listener !== "function") return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  async function waitForPrimaryStartup(maxMs = 30000) {
    const startedAt = performance.now();

    while (performance.now() - startedAt < maxMs) {
      let auth = null;

      try {
        auth = window.CHERRIFT_AUTH?.getState?.() || null;
      } catch (_) {}

      // Live Services is optional startup work. It must not create another
      // auth client or compete for the Supabase auth lock while the main app
      // is still resolving the authoritative save.
      if (
        window.UI?.save &&
        auth &&
        auth.mode !== "checking"
      ) {
        return true;
      }

      await sleep(75);
    }

    return false;
  }

  function finishReady() {
    if (state.ready) return;
    state.ready = true;
    window.__CHERRIFT_LIVE_READY__ = true;
    emit("ready");
  }

  async function refreshOptionalServices() {
    try {
      const context=sessionContext();
      if(!context)return;
      await Promise.all([refreshCatalog(),refreshMail({silent:true,automatic:true,maxAge:10000})]);
    } catch (error) {
      console.warn(
        "[CHERRIFT Live Services] optional refresh failed",
        error
      );
    }
  }

  function scheduleOptionalServices(){
    window.clearTimeout(optionalTimer);
    optionalTimer=window.setTimeout(()=>{optionalTimer=0;refreshOptionalServices();},0);
  }

  function updateSession(session){
    const changed=String(state.session?.user?.id||'')!==String(session?.user?.id||'');
    state.session=session;
    if(changed){
      catalogFlight=null;invalidateMail();clearMailTimer();
      state.messages=[];state.catalog=[];state.busy=new Set();
      emit('mail');emit('catalog');
    }
    emit('session');
    return changed;
  }

  async function start() {
    if (state.ready || state.starting) return;
    state.starting = true;

    try {
      const primaryReady = await waitForPrimaryStartup();

      if (!primaryReady) {
        console.warn(
          "[CHERRIFT Live Services] Main startup did not settle within 30s; " +
          "Live Services stays non-blocking."
        );
        finishReady();
        return;
      }

      const sharedAuthClient = window.CHERRIFT_AUTH?.getClient?.() || null;
      const factory = window.supabase?.createClient;

      if (
        !sharedAuthClient &&
        (
          typeof factory !== "function" ||
          !CONFIG.url ||
          !CONFIG.publishableKey
        )
      ) {
        finishReady();
        return;
      }

      // The factory is wrapped by cherrift_network_guard.js and returns
      // the SAME project/auth-storage client already owned by CHERRIFT Auth.
      // This removes the second GoTrueClient that previously raced for the
      // same browser lock/storage key.
      state.client = sharedAuthClient || factory(
        CONFIG.url,
        CONFIG.publishableKey,
        {
          auth: {
            storageKey:
              CONFIG.authStorageKey ||
              "cherrift-supabase-auth-v063",
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false,
            flowType: "pkce"
          }
        }
      );

      const sessionResult =
        await state.client.auth.getSession();

      if (sessionResult?.error) {
        throw sessionResult.error;
      }

      state.session =
        sessionResult?.data?.session || null;

      state.client.auth.onAuthStateChange(
        (_event, session) => {
          // Auth callback must stay synchronous; optional requests run outside
          // the auth lock, and token rotation for the same account is not a refresh trigger.
          if(updateSession(session))scheduleOptionalServices();
          else networkStats.authRefreshSkipped++;
        }
      );

      // Mark Live ready BEFORE optional Mail/catalog network calls.
      finishReady();

      scheduleOptionalServices();
      document.addEventListener("visibilitychange",()=>{
        if(document.hidden)clearMailTimer();
        else refreshMail({silent:true,automatic:true,maxAge:MAIL_POLL_MS});
      });
      window.addEventListener("online",scheduleOptionalServices);
      window.addEventListener("offline",clearMailTimer);
      // Auth hydration can finish after the shared client's auth callback.
      window.addEventListener("cherrift:savechange",event=>{
        if(["auth","discord-session","cloud-reconnect"].includes(event.detail?.source)){
          if(sessionContext()&&!lastMailSuccess&&!mailFlight)scheduleOptionalServices();
        }
      });

      console.info(
        `[CHERRIFT] Live Services ${VERSION} loaded on the shared Supabase client.`
      );
    } catch (error) {
      console.warn(
        "[CHERRIFT Live Services] Startup failed; continuing without optional live services.",
        error
      );
      finishReady();
    } finally {
      state.starting = false;
    }
  }

  window.CHERRIFT_LIVE_SERVICES = Object.freeze({
    version: VERSION,
    snapshot,
    networkStats:()=>({...networkStats}),
    onChange,
    invoke,
    refreshCatalog,
    refreshMail,
    markRead,
    claimMail,
    redeem,
    applyServerSave,
    get session() { return state.session; },
    get messages() { return sessionContext()?state.messages:[]; },
    get catalog() { return sessionContext()?state.catalog:[]; }
  });

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      start,
      { once: true }
    );
  } else {
    start();
  }
})();
