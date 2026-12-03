/* Physical phone detection is independent of the current UI viewport. */
(() => {
  'use strict';
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta) return;
  const portraitMeta = meta.content;
  const touch = Number(navigator.maxTouchPoints || 0) > 0 || matchMedia('(pointer:coarse)').matches;
  const android = /Android/i.test(navigator.userAgent || '');
  const phone = (android || /iPhone|iPod/i.test(navigator.userAgent || '') || (touch && matchMedia('(pointer:coarse)').matches && Math.max(screen.width || 9999, screen.height || 9999) <= 1200)) &&
    Math.min(screen.width || 9999, screen.height || 9999) <= 820;
  let landscape = false, initialized = false, frame = 0, desktopScale = 1;
  function landscapeNow() {
    const type = screen.orientation?.type;
    if (type?.startsWith('landscape')) return true;
    if (type?.startsWith('portrait')) return false;
    return matchMedia('(orientation: landscape)').matches;
  }
  function apply() {
    frame = 0;
    const next = phone && landscapeNow();
    if (initialized && next === landscape) return;
    const changed = initialized;
    initialized = true; landscape = next;
    root.classList.toggle('cherrift-phone-device', phone);
    root.classList.toggle('cherrift-android-device', phone && android);
    root.classList.toggle('cherrift-phone-desktop', landscape);
    root.classList.toggle('android-lobby-device', phone && android && !landscape);
    if (phone) {
      const wide = Math.max(screen.width || 0, screen.height || 0);
      const short = Math.max(1, Math.min(screen.width || 0, screen.height || 0));
      const width = Math.max(1280, Math.ceil(800 * wide / short));
      desktopScale = Math.min(1, wide / width);
      const scale = desktopScale.toFixed(5);
      meta.content = landscape
        ? 'width=' + width + ', initial-scale=' + scale + ', minimum-scale=' + scale + ', maximum-scale=' + scale + ', user-scalable=no, viewport-fit=cover'
        : portraitMeta;
    }
    if (changed) window.dispatchEvent(new CustomEvent('cherrift:layoutchange', {detail:{desktop:landscape}}));
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(apply); }
  window.CHERRIFT_LAYOUT = Object.freeze({
    isPhone: phone,
    isAndroid: phone && android,
    get phoneDesktop() { return landscape; },
    isDesktop() { return landscape || (!phone && matchMedia('(min-width:821px)').matches); },
    renderScale() { return landscape ? desktopScale : 1; }
  });
  apply();
  if (phone) {
    window.addEventListener('resize', schedule, {passive:true});
    window.addEventListener('orientationchange', schedule, {passive:true});
    screen.orientation?.addEventListener?.('change', schedule);
  }
})();
