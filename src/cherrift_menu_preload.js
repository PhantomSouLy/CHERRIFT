/* Warm the first desktop screens without putting artwork on the login path. */
(() => {
  "use strict";

  // Landscape phones can render the desktop layout and still need on-demand artwork.
  if (window.CHERRIFT_LAYOUT?.isPhone) return;

  const attempted = new Set();
  let queued = false;
  let loading = false;
  let sessionReady = false;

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
    paths.push(`${skins}/room.webp`, `${skins}/landscape.webp`);
    paths.push(...(window.CHERRIFT_WORLD_UI?.previewArtwork?.() || []));
    return paths;
  }

  async function warmNext() {
    queued = false;
    if (loading || !canWarm()) return;
    const source = assets().find(path => path && !attempted.has(path));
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
      if (image.naturalWidth) await image.decode?.();
    } catch {
      // Optional artwork still loads normally when its screen opens.
    } finally {
      loading = false;
      schedule();
    }
  }

  function schedule() {
    if (queued || loading || !canWarm()) return;
    queued = true;
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(warmNext, {timeout:800});
    else window.setTimeout(warmNext, 250);
  }

  window.addEventListener("cherrift:authgate", event => {
    sessionReady = ["guest", "discord"].includes(event.detail?.mode);
    schedule();
  });
  for (const event of ["cherrift:savechange", "cherrift:layoutchange", "pageshow"]) {
    window.addEventListener(event, schedule);
  }
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("change", event => {
    if (["effectQualityV085", "preloadArtworkV060"].includes(event.target.id)) schedule();
  });
})();
