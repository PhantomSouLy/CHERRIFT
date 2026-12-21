/* Warm the first desktop screens without putting artwork on the login path. */
(() => {
  "use strict";

  // Landscape phones can render the desktop layout and still need on-demand artwork.
  if (window.CHERRIFT_LAYOUT?.isPhone) return;

  const attempted = new Set();
  // The local preview disables HTTP caching. Hand off decoded images once
  // instead of downloading the first skin and landscape a second time.
  const ready = new Map();
  window.CHERRIFT_MENU_PRELOAD = Object.freeze({
    take(source) {
      const image = ready.get(source);
      ready.delete(source);
      return image;
    }
  });
  let queued = false;
  let loading = false;
  let profilePaths = [];
  let sessionReady = false;
  function detectSession() {
    // A cached or local session can finish before this script is loaded.
    const auth = window.CHERRIFT_AUTH?.getState?.();
    if (auth && !auth.gateVisible && !auth.busy && ["guest", "discord"].includes(auth.mode)) {
      sessionReady = true;
    }
  }

  function canWarm() {
    const connection = navigator.connection;
    return sessionReady && window.CHERRIFT_LAYOUT?.isDesktop?.() && !document.hidden &&
      !document.body?.classList.contains("is-playing") &&
      !document.body?.classList.contains("is-loading-stage") &&
      window.UI?.save && UI.save.settings?.preloadArtwork !== false &&
      !connection?.saveData && !["slow-2g", "2g"].includes(connection?.effectiveType);
  }

  function assets() {
    const savedQuality = UI.save.settings?.effectQuality;
    const quality = ["low", "medium", "high"].includes(savedQuality) ? savedQuality : "high";
    const shared = `assets/ui/sakura-elegance/${quality}`;
    const gear = `assets/ui/gear-selector-pc/${quality}`;
    const skins = `assets/ui/skin-selector-pc/${quality}`;
    const paths = [
      `${shared}/panels/panel-tall.webp`,
      `${shared}/panels/panel-card.webp`,
      `${shared}/buttons/pill-inactive.webp`,
      `${gear}/room.webp`,
      `${gear}/landscape.webp`
    ];
    const roster = window.CHERRIFT_DATA?.skins || [];
    const skin = roster.find(entry => entry.id === UI.save.selectedSkin) || roster[0];
    const art = skin && window.CHERRIFT_SKIN_UI?.assetsForSkin?.(skin);
    paths.unshift(art?.cutout || art?.splash || skin?.splash || skin?.icon);
    const landscape = skin && window.CHERRIFT_DESKTOP_SKINS?.landscapeUrl?.(skin);
    paths.splice(1, 0, landscape || `${skins}/landscape.webp`, `${skins}/room.webp`);
    if (quality !== "low") paths.splice(2, 0, ...profilePaths);
    paths.push(...(window.CHERRIFT_WORLD_UI?.previewArtwork?.() || []));
    return paths;
  }

  async function warmNext() {
    queued = false;
    if (loading || !canWarm()) return;
    if (document.body.classList.contains("crystal-profile")) profilePaths = [];
    const paths = assets();
    const source = paths.find(path => path && !attempted.has(path));
    if (!source) return;

    attempted.add(source);
    loading = true;
    const image = new Image();
    image.fetchPriority = "low";
    image.decoding = "async";
    try {
      await new Promise(resolve => {
        image.onload = image.onerror = resolve;
        image.src = source;
      });
      if (image.naturalWidth) {
        await image.decode?.();
        if (canWarm() && UI.save.settings?.effectQuality !== "low" && (paths.indexOf(source) < 2 || profilePaths.includes(source))) {
          image.onload = image.onerror = null;
          ready.set(source, image);
          if (ready.size > 4) ready.delete(ready.keys().next().value);
        }
      }
    } catch {
      // Optional artwork still loads normally when its screen opens.
    } finally {
      loading = false;
      schedule();
    }
  }

  function schedule() {
    if (!canWarm() || UI.save.settings?.effectQuality === "low") ready.clear();
    if (queued || loading || !canWarm()) return;
    queued = true;
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(warmNext, {timeout:1200});
    else window.setTimeout(warmNext, 250);
  }

  window.addEventListener("cherrift:authgate", event => {
    sessionReady = ["guest", "discord"].includes(event.detail?.mode);
    profilePaths = [];
    if (!sessionReady) ready.clear();
    schedule();
  });
  for (const event of ["cherrift:savechange", "cherrift:layoutchange", "pageshow"]) {
    window.addEventListener(event, schedule);
  }
  // A visit to another menu should not download an entire profile.
  function prepareProfile(event) {
    const trigger = event.target.closest?.('[data-crystal-route="profileV082"],[data-qm-route="profileV082"]');
    if (!trigger || trigger.contains(event.relatedTarget)) return;
    if (!sessionReady) detectSession();
    if (!canWarm() || UI.save.settings?.effectQuality === "low") return;
    // CSS-only banner and frame are intentionally fetched on demand in
    // Preview, where no-store prevents reusing a speculative CSS request.
    const art = window.CHERRIFT_DESKTOP_PROFILE?.previewArtwork?.() || [];
    profilePaths = window.CHERRIFT_PREVIEW ? art.slice(0,2) : art;
    schedule();
  }
  document.addEventListener("pointerover", prepareProfile, {passive:true,capture:true});
  document.addEventListener("focusin", prepareProfile, true);
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("change", event => {
    if (["effectQualityV085", "preloadArtworkV060"].includes(event.target.id)) schedule();
  });
})();
