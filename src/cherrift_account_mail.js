(() => {
  "use strict";

  if (window.__CHERRIFT_BUGFIX_V0941__) return;
  window.__CHERRIFT_BUGFIX_V0941__ = true;

  const VERSION = "0.9.9.1-account-mail-profile";
  const DISPLAY_NAME_COOLDOWN_MS = 24 * 60 * 60 * 1000;
  const id = value => document.getElementById(value);
  const q = (selector, root = document) => root?.querySelector?.(selector) || null;
  const qa = (selector, root = document) => Array.from(root?.querySelectorAll?.(selector) || []);
  const esc = value => String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
  const num = value => Math.max(0, Math.floor(Number(value) || 0));

  const state = {
    previousOpen: null,
    mailView: "list",
    selectedMailId: "",
    selectedMailIds: new Set(),
    titleOwnedOnly: false,
    selectedTitleId: null,
    settingsRedeemBusy: false,
    stageArtToken: 0
  };

  const COPY = {
    hu: {
      mail: "Posta",
      inbox: "Postafiók",
      unread: "olvasatlan",
      claimAll: "Összes átvétele",
      selectAll: "Mind kijelölése",
      clearSelection: "Kijelölés törlése",
      delete: "Törlés",
      noMail: "Nincs megjeleníthető levél.",
      claim: "Átvétel",
      claimed: "Átvéve",
      deleteConfirm: "Biztosan törlöd ezt a levelet?",
      deleteAllConfirm: "Biztosan törlöd a kijelölt leveleket?",
      deleteBlocked: "Előbb vedd át a levél jutalmát.",
      deleted: "Levél törölve",
      reward: "Jutalom",
      redeemCode: "Kódbeváltás",
      redeemHint: "Írd be a beváltókódot.",
      confirm: "Beváltás",
      cancel: "Mégse",
      invalidCode: "Adj meg egy érvényes kódot.",
      redeemSuccess: "A kupon jutalma megérkezett.",
      account: "Fiók",
      profile: "Profil",
      discord: "Felhasználónév",
      level: "Szint",
      cherrySkin: "Cherry skin",
      statDetails: "Részletes statisztika",
      achievements: "Eredmények",
      kills: "Legyőzött ellenfelek",
      stageClears: "Pályateljesítések",
      totalXp: "Összes XP",
      gear: "Felszerelés",
      gacha: "Gacha",
      arsenalAvg: "Arsenal átlagszint",
      power: "Erő",
      titles: "Cím",
      selectTitle: "Cím kiválasztása",
      noTitle: "[Nincs cím]",
      owned: "Megszerezve",
      showOwned: "Csak a megszerzettek",
      equip: "Aktiválás",
      equipped: "Aktív",
      locked: "Nincs megszerezve",
      editName: "Névváltás",
      save: "Mentés",
      nameRule: "3–24 karakter használható.",
      nameCooldown: "A megjelenített nevedet 24 óránként módosíthatod.",
      nameCooldownRemaining: "Újra módosítható",
      currentSkin: "Jelenlegi skin",
      gearEquipments: "Felszerelések",
      titleStats: "Bónuszok",
      titleStatsEmpty: "A címekhez még nem tartozik bónusz.",
      totalTitleStats: "A címek összesített bónuszai",
      activeTitleStats: "Az aktív cím bónuszai",
      ownedTitleBonuses: "Megszerzett címek bónuszai"
    },
    en: {
      mail: "Mail",
      inbox: "Inbox",
      unread: "unread",
      claimAll: "Claim All",
      selectAll: "Select All",
      clearSelection: "Clear Selection",
      delete: "Delete",
      noMail: "There are no messages to show.",
      claim: "Claim",
      claimed: "Claimed",
      deleteConfirm: "Delete this mail?",
      deleteAllConfirm: "Delete the selected mails?",
      deleteBlocked: "Claim this mail's reward first.",
      deleted: "Mail deleted",
      reward: "Reward",
      redeemCode: "Redeem Code",
      redeemHint: "Enter your redeem code.",
      confirm: "Confirm",
      cancel: "Cancel",
      invalidCode: "Enter a valid code.",
      redeemSuccess: "The redeem reward has been added.",
      account: "Account",
      profile: "Profile",
      discord: "Username",
      level: "Level",
      cherrySkin: "Cherry Skin",
      statDetails: "Stat Details",
      achievements: "Achievements",
      kills: "Kills",
      stageClears: "Stage Clears",
      totalXp: "Total XP",
      gear: "Gear",
      gacha: "Gacha",
      arsenalAvg: "Arsenal AVG",
      power: "Power",
      titles: "Title",
      selectTitle: "Select Title",
      noTitle: "[No Title]",
      owned: "Owned",
      showOwned: "Show owned",
      equip: "Equip",
      equipped: "Active",
      locked: "Not owned",
      editName: "Edit Display Name",
      save: "Save",
      nameRule: "Use 3–24 characters.",
      nameCooldown: "The Display Name can be changed once every 24 hours.",
      nameCooldownRemaining: "Available again",
      currentSkin: "Current Skin",
      gearEquipments: "Gear Equipments",
      titleStats: "Stats",
      titleStatsEmpty: "No title stat bonuses are available yet.",
      totalTitleStats: "Total Title stats",
      activeTitleStats: "Active Title stats",
      ownedTitleBonuses: "Title stat details"
    }
  };

  function language() {
    return window.CHERRIFT_I18N?.language === "en" ||
      window.CHERRIFT_LOCALIZATION?.language?.() === "en" ||
      window.UI?.save?.settings?.language === "en" ? "en" : "hu";
  }
  function t(key) { return COPY[language()][key] || COPY.en[key] || key; }
  function localize(value) {
    const raw = String(value ?? "");
    if (!raw) return "";
    for (const api of [window.CHERRIFT_LOCALIZATION, window.CHERRIFT_I18N]) {
      try {
        const translated = api?.t?.(raw);
        if (translated && translated !== raw) return translated;
      } catch (_) {}
    }
    return raw;
  }
  function saveLocal() {
    if (!window.UI?.save) return;
    try { window.CherriftStorage?.save?.(UI.save); }
    catch (error) { console.warn("[CHERRIFT Account/Mail] save failed", error); }
    UI.refreshMenu?.();
    window.dispatchEvent(new CustomEvent("cherrift:savechange", { detail: { source: "account-mail" } }));
  }
  function toast(message) { window.UI?.toast?.(message); }
  function openRoute(panel) {
    if (window.CHERRIFT_STABILITY?.open) return window.CHERRIFT_STABILITY.open(panel);
    return state.previousOpen?.(panel);
  }
  async function captureAcquisition(source, callback) {
    if (window.CHERRIFT_OBTAINED?.capture) return CHERRIFT_OBTAINED.capture(source, callback);
    return callback();
  }

  function ensureCss() {
    let style = id("cherriftBugfixV0941Css");
    if (!style) {
      style = document.createElement("style");
      style.id = "cherriftBugfixV0941Css";
      document.head.appendChild(style);
    }
    style.textContent = `
      #economyV11Floating,#economyV11DesktopBtn,.economy-nav-v11,#redeemLiveV1{display:none!important;pointer-events:none!important}
      [data-resource="keys"],[data-resource-id^="key."],[data-currency="keys"],.resource-key,.currency-key{display:none!important;pointer-events:none!important}
      [data-tier="legendary"],[data-chest="legendary"],[data-v082-chest="legendary"],[data-v084-bag-item="chest:legendary"],.legendary-chest{display:none!important;pointer-events:none!important}

      .bf-panel{overflow-y:auto!important;overflow-x:hidden!important;min-height:100dvh;padding-bottom:130px;color:var(--theme-text,#fff);overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y}
      .bf-shell{width:min(980px,100%);margin:0 auto;padding:18px 18px 140px}
      .bf-head{display:flex;align-items:center;gap:16px;margin-bottom:18px}
      .bf-head h2{margin:0;font:700 clamp(42px,8vw,64px)/1 Georgia,serif}
      .bf-back{width:72px;height:72px;border:1px solid var(--theme-outline-soft,#ffffff26);border-radius:22px;color:var(--theme-text,#fff);background:var(--theme-surface-2,#ffffff08);font-size:28px}
      .bf-card{border:1px solid var(--theme-outline-soft,#ffffff22);border-radius:25px;background:var(--theme-surface,linear-gradient(145deg,#2a102fdd,#100715ed));box-shadow:0 20px 70px var(--theme-shadow,#0005)}
      .bf-button{min-height:52px;padding:0 18px;border:0;border-radius:15px;color:#fff;background:var(--theme-button,linear-gradient(115deg,#d52f7d,#ec70aa));font-weight:1000}
      .bf-button:disabled{opacity:.42}
      .bf-button.secondary{border:1px solid var(--theme-outline-soft,#ffffff25);color:var(--theme-text,#fff);background:var(--theme-surface-2,#ffffff08)}
      .bf-button.danger{border:1px solid #c95e7355;background:linear-gradient(115deg,#9d4058,#c95e73)}

      /* Mail: list is the default view; only the list scrolls, actions stay fixed below it. */
      .mail-shell-bf{display:grid;grid-template-rows:auto minmax(0,1fr);min-height:0}
      .mail-card-bf{display:grid;grid-template-rows:auto minmax(260px,1fr) auto;min-height:min(650px,68dvh);overflow:hidden}
      .mail-toolbar-bf{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:17px 20px;border-bottom:1px solid var(--theme-outline-soft,#ffffff18)}
      .mail-toolbar-bf h3{margin:0;color:var(--theme-text,#fff);font:700 30px Georgia,serif}
      .mail-toolbar-bf small{color:var(--theme-muted,#c7aebd);font-weight:800}
      .mail-list-bf{display:grid;align-content:start;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
      .mail-row-bf{width:100%;min-height:82px;display:grid;grid-template-columns:32px minmax(0,1fr);align-items:center;gap:10px;padding:0 18px;border-bottom:1px solid var(--theme-outline-soft,#ffffff12);color:var(--theme-text,#fff);background:transparent}
      .mail-row-bf.unread{background:linear-gradient(90deg,color-mix(in srgb,var(--theme-primary,#dc3c86) 10%,transparent),transparent)}
      .mail-select-bf{width:19px;height:19px;margin:0;accent-color:var(--theme-primary,#ec5ba4)}
      .mail-row-open-bf{width:100%;min-height:81px;display:grid;grid-template-columns:10px minmax(0,1fr) auto;align-items:center;gap:13px;padding:11px 0;border:0;color:inherit;background:transparent;text-align:left}
      .mail-dot-bf{width:8px;height:8px;border-radius:50%;background:transparent}
      .mail-row-bf.unread .mail-dot-bf{background:var(--theme-primary,#f05aa5);box-shadow:0 0 12px color-mix(in srgb,var(--theme-primary,#f05aa5) 60%,transparent)}
      .mail-row-bf b,.mail-row-bf small{display:block}.mail-row-bf small{margin-top:4px;color:var(--theme-muted,#c7aebd)}
      .mail-reward-mark-bf{color:var(--theme-primary,#ff9acb);font-size:20px}
      .mail-empty-bf{padding:50px 20px;text-align:center;color:var(--theme-muted,#c7aebd)}
      .mail-list-actions-bf{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;padding:12px;border-top:1px solid var(--theme-outline-soft,#ffffff18);background:color-mix(in srgb,var(--theme-surface,#130919) 96%,transparent)}
      .mail-list-actions-bf .bf-button{min-height:46px;padding:0 8px}

      .bf-modal{position:fixed;inset:0;z-index:100100;display:grid;place-items:center;padding:17px;background:#07030cbf;backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px)}
      .bf-modal.hidden{display:none!important}
      .bf-modal-card{position:relative;width:min(620px,100%);max-height:90dvh;overflow:auto;padding:24px;border:1px solid var(--theme-outline,#ffffff28);border-radius:27px;color:var(--theme-text,#fff);background:var(--theme-surface,linear-gradient(150deg,#32123bea,#100716));box-shadow:0 28px 90px var(--theme-shadow-strong,#0009)}
      .bf-modal-card h3{margin:0 44px 8px 0;font:700 34px Georgia,serif}
      .bf-x{position:absolute;right:15px;top:15px;z-index:4;width:42px;height:42px;border:1px solid var(--theme-outline-soft,#ffffff22);border-radius:13px;color:var(--theme-text,#fff);background:var(--theme-surface-2,#ffffff08);font-size:20px}
      .mail-detail-card-bf{width:min(700px,96vw);display:grid;grid-template-rows:auto minmax(0,1fr) auto;max-height:88dvh;overflow:hidden}
      .mail-detail-head-bf{padding:0 52px 16px 0;border-bottom:1px solid var(--theme-outline-soft,#ffffff18)}
      .mail-detail-head-bf small{color:var(--theme-muted,#c9aebe);font-weight:800}.mail-detail-head-bf h3{margin:7px 0 0}
      .mail-detail-scroll-bf{min-height:0;overflow-y:auto;padding-right:4px;-webkit-overflow-scrolling:touch}
      .mail-body-bf{min-height:130px;padding:22px 2px;color:var(--theme-text,#fff);white-space:pre-wrap;line-height:1.65}
      .mail-reward-bf{display:grid;gap:7px;padding:15px;border:1px solid color-mix(in srgb,var(--theme-primary,#ff9bc8) 42%,transparent);border-radius:17px;background:color-mix(in srgb,var(--theme-primary,#e24487) 8%,transparent)}
      .mail-reward-bf b{color:var(--theme-primary-strong,var(--theme-primary,#ff9bc8))}.mail-reward-bf p{margin:0}
      .mail-actions-bf{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding-top:16px;border-top:1px solid var(--theme-outline-soft,#ffffff18)}

      .bf-form{display:grid;gap:12px;margin-top:18px}.bf-form input{width:100%;min-height:55px;padding:0 15px;border:1px solid var(--theme-outline-soft,#ffffff28);border-radius:15px;color:var(--theme-text,#fff);background:var(--theme-surface-2,#09040dc7);font-size:17px;outline:none}
      .bf-form-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px}.bf-status{min-height:20px;margin:0;color:var(--theme-primary,#f2afd0)}
      .settings-account-bf{margin-top:14px;padding:18px}.settings-account-bf h3{margin:0 0 5px}.settings-account-bf p{color:var(--theme-muted,#cbb2c1)}.settings-account-bf .bf-button{width:100%}

      /* Profile */
      .profile-hero-bf{display:grid;grid-template-columns:138px minmax(0,1fr);gap:22px;padding:24px;border-left:5px solid var(--theme-primary,#ee5da7)}
      .profile-avatar-column-bf{display:grid;align-content:start;gap:10px;min-width:0}
      .profile-avatar-bf{position:relative;width:138px;height:138px;overflow:visible;border:0!important;outline:0!important;border-radius:0;background:transparent!important;box-shadow:none!important}
      .profile-avatar-image-bf{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block;object-fit:cover;border:0!important;outline:0!important;border-radius:22%;background:transparent!important;box-shadow:none!important}
      .profile-avatar-bf.has-frame .profile-avatar-image-bf{inset:11%!important;width:78%!important;height:78%!important;border-radius:24%}
      .profile-avatar-frame-bf{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important;object-fit:contain!important;z-index:2;pointer-events:none;border:0!important;outline:0!important;box-shadow:none!important;transform:none!important}
      .profile-title-edit-bf{width:100%;min-height:42px;display:flex;align-items:center;justify-content:center;gap:8px;padding:0 10px;border:1px solid var(--theme-outline-soft,#ffffff22);border-radius:12px;color:var(--theme-text,#fff);background:var(--theme-surface-2,#ffffff08);font-weight:950}
      .profile-title-edit-bf i{font-style:normal;font-size:16px;color:var(--theme-primary-soft,#ff9dcc)}
      .profile-info-bf{min-width:0;display:grid;align-content:start}
      .profile-title-row-bf{display:flex;align-items:center;min-height:31px;color:var(--theme-primary-soft,#ff8fc6);font-size:23px;font-weight:950}
      .profile-name-row-bf{min-width:0;display:grid;grid-template-columns:minmax(0,1fr) 40px;align-items:center;gap:8px;margin-top:2px}
      .profile-name-row-bf h3{min-width:0;margin:0;color:var(--theme-text,#fff);font:700 clamp(34px,6.2vw,54px)/1.05 Georgia,serif;overflow-wrap:anywhere}
      .profile-name-edit-bf{width:38px;height:38px;display:grid;place-items:center;border:1px solid var(--theme-outline-soft,#ffffff22);border-radius:11px;color:var(--theme-primary-soft,#ff9dcc);background:var(--theme-surface-2,#ffffff08);font-size:18px}
      .profile-discord-bf{margin-top:9px;color:var(--theme-muted,#c9afbd);font-size:14px;font-weight:700;overflow-wrap:anywhere}
      .profile-lines-bf{display:grid;gap:5px;margin-top:10px;color:var(--theme-muted,#d5bdca);font-size:15px;font-weight:750}
      .profile-actions-bf{grid-column:1/-1;display:grid;grid-template-columns:1fr;gap:9px;margin-top:4px}.profile-stat-button-bf{margin:0}
      .profile-stats-bf{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;margin:18px 0}.profile-stat-bf{min-height:125px;display:grid;place-items:center;padding:16px;text-align:center}.profile-stat-bf small{color:var(--theme-muted,#d3a7bd);font-weight:900;letter-spacing:1.2px;text-transform:uppercase}.profile-stat-bf b{display:block;margin-top:7px;font:700 45px Georgia,serif}

      /* Title picker: scrollable list, fixed bottom actions. */
      .title-picker-card-bf{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;width:min(660px,96vw);height:min(760px,88dvh);overflow:hidden}
      .title-toolbar-bf{display:flex;align-items:center;justify-content:flex-start;gap:12px;margin:12px 0}.title-toggle-bf{display:flex;align-items:center;gap:9px;color:var(--theme-muted,#dbc1ce);font-weight:850}.title-toggle-bf input{width:18px;height:18px;accent-color:var(--theme-primary,#ec4f9b)}
      .title-list-bf{display:grid;align-content:start;gap:9px;min-height:0;overflow-y:auto;padding:2px 4px 10px 0;-webkit-overflow-scrolling:touch}
      .title-row-bf{width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;padding:14px;border:1px solid var(--theme-outline-soft,#ffffff1d);border-radius:15px;color:var(--theme-text,#fff);background:var(--theme-surface-2,#ffffff06);text-align:left}
      .title-row-bf.locked{opacity:.48;filter:grayscale(.9)}.title-row-bf.selected{opacity:1;filter:none;border-color:var(--theme-primary-soft,#ff9dcc);box-shadow:0 0 0 2px color-mix(in srgb,var(--theme-primary,#ec4f9b) 20%,transparent),0 0 22px color-mix(in srgb,var(--theme-primary,#ec4f9b) 22%,transparent)}
      .title-row-bf strong,.title-row-bf small{display:block}.title-row-bf small{margin-top:4px;color:var(--theme-muted,#c6abb9)}.title-row-state-bf{font-size:10px;font-weight:1000;text-transform:uppercase;color:var(--theme-muted,#c6abb9)}
      .title-picker-actions-bf{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding-top:14px;border-top:1px solid var(--theme-outline-soft,#ffffff18);background:var(--theme-surface,#130919)}
      .rarity-common{color:#f5ebf1}.rarity-uncommon{color:#86ed9d}.rarity-rare{color:#77c8ff}.rarity-epic{color:#d591ff}.rarity-epic-plus{color:#dc76ff}.rarity-legendary{color:#ffd36e}.rarity-legendary-plus{color:#ffbd4d}

      /* Title stats: fixed summaries on top, only the breakdown list scrolls. */
      .title-stats-card-bf{display:grid;grid-template-rows:auto auto auto minmax(0,1fr);width:min(700px,96vw);height:min(780px,89dvh);overflow:hidden}
      .title-stats-summary-bf,.title-stats-total-bf{display:grid;gap:8px;padding:14px;border:1px solid var(--theme-outline-soft,#ffffff20);border-radius:16px;background:var(--theme-surface-2,#ffffff07)}
      .title-stats-summary-bf{margin-top:10px;border-color:color-mix(in srgb,var(--theme-primary,#ec4f9b) 42%,transparent)}
      .title-stats-total-bf{margin-top:10px;background:color-mix(in srgb,var(--theme-primary,#ec4f9b) 8%,var(--theme-surface-2,#ffffff07))}
      .title-stats-summary-bf>small,.title-stats-total-bf>small{color:var(--theme-muted,#cbb0bf);font-size:10px;font-weight:1000;text-transform:uppercase;letter-spacing:1px}
      .title-stat-chips-bf{display:flex;flex-wrap:wrap;gap:7px}.title-stat-chips-bf span{display:flex;align-items:center;gap:7px;padding:7px 9px;border-radius:10px;background:#0002}.title-stat-chips-bf em{color:var(--theme-primary-soft,#ff9dcc);font-style:normal;font-weight:950}
      .title-stats-breakdown-bf{min-height:0;overflow-y:auto;margin-top:12px;padding-right:4px;-webkit-overflow-scrolling:touch}.title-stats-breakdown-bf h4{margin:0 0 9px;color:var(--theme-muted,#cbb0bf)}
      .title-stats-list-bf{display:grid;gap:9px}.title-stats-row-bf{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;padding:13px;border-radius:14px;background:var(--theme-surface-2,#ffffff07)}.title-stats-row-bf.active{border:1px solid color-mix(in srgb,var(--theme-primary,#ec4f9b) 45%,transparent)}.title-stats-empty-bf{padding:26px 12px;color:var(--theme-muted,#cfb4c2);text-align:center}

      #arsenalV070:not(.hidden){position:fixed!important;inset:0!important;display:block!important;height:100dvh!important;max-height:none!important;overflow-y:auto!important;overflow-x:hidden!important;padding-bottom:160px!important;overscroll-behavior-y:contain!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-y!important}
      #arsenalV070:not(.hidden)>*{touch-action:pan-y}
      #gear [class*="pedestal"],#gear [class*="stage-base"],#gear [class*="ground-shadow"]{display:none!important}
      #gear #gearCherryCanvasV0560,#gear #gearCherryStableV060{transform:scale(1.12);transform-origin:center center;max-width:42vw!important;max-height:42vw!important}
      #gear .gear-stats-v0560,#gear [class*="stat-strip"]{font-size:1.12em}
      #gear [class*="stat"] small,#gear [class*="stat"] span{font-size:10px!important}
      #gear [class*="stat"] b,#gear [class*="stat"] strong{font-size:24px!important}
      .gear-stat-emphasis-bf small{font-size:10px!important}.gear-stat-emphasis-bf b{font-size:24px!important}
      .mobile-chapter-stars-v0932 small{display:none!important}.mobile-chapter-stars-v0932 span{font-size:34px!important;letter-spacing:7px!important}.mobile-chapter-stars-v0932{justify-content:center!important}
      #menu .mobile-stage-copy-v051{display:none!important}.world-badge-on-gate-bf{position:absolute!important;z-index:8!important;top:8px!important;left:50%!important;transform:translateX(-50%)!important;margin:0!important}
      #menu .mobile-character-display-v051 .mobile-stage-art{background-position:center!important;background-size:cover!important;background-repeat:no-repeat!important}

      @media(max-width:820px){
        .bf-shell{padding:12px 12px 120px}.bf-head{margin-bottom:14px}.bf-head h2{font-size:48px}.bf-back{width:64px;height:64px}
        .mail-card-bf{min-height:calc(min(70dvh,660px))}.mail-toolbar-bf{padding:14px}.mail-toolbar-bf h3{font-size:27px}.mail-row-bf{grid-template-columns:28px minmax(0,1fr);padding:0 12px}.mail-list-actions-bf{gap:6px;padding:9px}.mail-list-actions-bf .bf-button{min-height:42px;padding:0 5px;font-size:10px}
        .mail-detail-card-bf{max-height:86dvh;padding:18px 14px}.mail-actions-bf{gap:7px}.mail-actions-bf .bf-button{min-height:44px;padding:0 9px}
        .profile-hero-bf{grid-template-columns:108px minmax(0,1fr);gap:14px;padding:16px}.profile-avatar-bf{width:108px;height:108px}.profile-title-edit-bf{min-height:38px;font-size:11px}.profile-title-row-bf{font-size:18px}.profile-name-row-bf{grid-template-columns:minmax(0,1fr) 36px}.profile-name-row-bf h3{font-size:clamp(28px,7.4vw,38px)}.profile-name-edit-bf{width:34px;height:34px}.profile-discord-bf{font-size:12px}.profile-lines-bf{font-size:13px}.profile-stat-bf{min-height:105px}.profile-stat-bf b{font-size:37px}
        .title-picker-card-bf,.title-stats-card-bf{width:96vw;max-height:86dvh;height:86dvh;padding:18px 14px}.title-row-bf{padding:12px}.title-picker-actions-bf .bf-button{min-height:46px}.title-stats-row-bf{grid-template-columns:1fr;gap:5px}
        .bf-form-actions{grid-template-columns:1fr}
      }
      @media(min-width:821px){.profile-stats-bf{grid-template-columns:repeat(4,minmax(0,1fr))}.profile-stat-bf{min-height:140px}.bf-shell{padding-bottom:70px}}
    `;
  }

  function hideAppPanels(target) {
    qa("#app > section").forEach(section => {
      if (section === target) section.classList.remove("hidden");
      else if (!["hud", "stageHud"].includes(section.id)) section.classList.add("hidden");
    });
    document.body.classList.remove("is-playing", "obtained-open-v098");
    document.body.style.overflow = "";
  }

  // ---------------------------------------------------------------------
  // Mail
  // ---------------------------------------------------------------------
  function mailboxState(mailId) {
    const save = window.UI?.save;
    if (!save) return { read: false, claimed: false, deleted: false };
    save.mailbox = save.mailbox && typeof save.mailbox === "object" ? save.mailbox : {};
    save.mailbox.states = save.mailbox.states && typeof save.mailbox.states === "object" ? save.mailbox.states : {};
    save.mailbox.states[mailId] = save.mailbox.states[mailId] && typeof save.mailbox.states[mailId] === "object"
      ? save.mailbox.states[mailId]
      : { read: false, claimed: false, deleted: false };
    return save.mailbox.states[mailId];
  }

  function localMails() {
    const catalog = Array.isArray(window.CHERRIFT_V063?.mailCatalog) ? window.CHERRIFT_V063.mailCatalog : [];
    const hiddenLegacy = new Set(["mailwelcometitle", "mailgifttitle", "welcome_mail", "gift_mail"]);
    return catalog.filter(entry => {
      if (!entry || entry.__gmLive === true) return false;
      const markers = [entry.id, entry.titleKey, entry.title].map(value => String(value || "").trim().toLowerCase());
      return !markers.some(value => hiddenLegacy.has(value));
    }).map((entry, index) => {
      const mailId = String(entry.id || `local:${index}`);
      const status = mailboxState(mailId);
      return {
        id: mailId,
        type: "local",
        title: localize(entry.titleKey || entry.title || "System Mail"),
        body: localize(entry.bodyKey || entry.body || ""),
        sender: entry.sender || "CHERRIFT System",
        date: entry.created_at || entry.date || entry.version || "",
        attachments: entry.attachments || null,
        read: status.read === true,
        claimed: status.claimed === true,
        deleted: status.deleted === true
      };
    });
  }

  function liveMails() {
    return (window.CHERRIFT_LIVE_SERVICES?.messages || []).map(message => {
      const mailId = String(message.id);
      const status = mailboxState(mailId);
      return {
        id: mailId,
        type: "live",
        title: language() === "en" ? message.title_en || message.title_hu : message.title_hu || message.title_en,
        body: language() === "en" ? message.body_en || message.body_hu : message.body_hu || message.body_en,
        sender: message.sender || "CHERRIFT System",
        date: message.created_at || "",
        attachments: message.attachments || null,
        read: message.read === true || status.read === true,
        claimed: message.claimed === true || status.claimed === true,
        deleted: status.deleted === true
      };
    });
  }

  function allMails() { return [...liveMails(), ...localMails()].filter(mail => !mail.deleted); }

  function rewardParts(reward) {
    if (!reward || typeof reward !== "object") return [];
    const parts = [];
    const catalog = new Map((window.CHERRIFT_LIVE_SERVICES?.catalog || []).map(row => [row.id, row]));
    const aliases = { "key.common": "chest.common", "key.rare": "chest.rare", "key.epic": "chest.epic", "key.legendary": "chest.legendary" };
    const resources = { ...(reward.resources || {}) };
    if (reward.coins) resources["currency.coins"] = num(resources["currency.coins"]) + num(reward.coins);
    if (reward.keys) resources["chest.common"] = num(resources["chest.common"]) + num(reward.keys);
    for (const [rawId, amount] of Object.entries(resources)) {
      const resourceId = aliases[rawId] || rawId;
      if (resourceId === "chest.legendary") continue;
      const row = catalog.get(resourceId);
      const fallback = {
        "currency.coins": ["🪙", "Coin"],
        "currency.blossom_gems": ["💎", "Blossom Gem"],
        "currency.sakura_essence": ["🌸", "Sakura Essence"],
        "chest.common": ["📦", "Common Chest"],
        "chest.rare": ["🧰", "Rare Chest"],
        "chest.epic": ["🎁", "Epic Chest"]
      }[resourceId] || ["•", resourceId];
      parts.push(`${row?.metadata?.icon || fallback[0]} ${num(amount)} ${language() === "en" ? row?.label_en || fallback[1] : row?.label_hu || fallback[1]}`);
    }
    if (Array.isArray(reward.skins)) for (const skin of reward.skins) parts.push(`🐰 ${skin}`);
    return parts;
  }

  function ensureMailPanel() {
    let panel = id("mailBugfixV0941");
    if (panel) return panel;
    panel = document.createElement("section");
    panel.id = "mailBugfixV0941";
    panel.className = "panel bf-panel hidden";
    panel.innerHTML = `<div class="bf-shell mail-shell-bf"><header class="bf-head"><button type="button" class="bf-back" data-mail-home>←</button><h2>${t("mail")}</h2></header><div id="mailBugfixBody" class="bf-card mail-card-bf"></div></div>`;
    id("app")?.appendChild(panel);
    panel.addEventListener("click", async event => {
      if (event.target.closest("[data-mail-home]")) return openRoute("menu");
      const row = event.target.closest("[data-mail-id]");
      if (row) return showMailDetail(row.dataset.mailId);
      if (event.target.closest("[data-mail-claim-all]")) return claimAllMail(event.target.closest("[data-mail-claim-all]"));
      if (event.target.closest("[data-mail-select-all]")) return toggleAllMailSelection();
      if (event.target.closest("[data-mail-delete-selected]")) return deleteSelectedMails(event.target.closest("[data-mail-delete-selected]"));
    });
    panel.addEventListener("change", event => {
      const checkbox = event.target.closest?.("[data-mail-select]");
      if (!checkbox) return;
      checkbox.checked ? state.selectedMailIds.add(checkbox.dataset.mailSelect) : state.selectedMailIds.delete(checkbox.dataset.mailSelect);
      updateMailSelection(allMails());
    });
    return panel;
  }

  function showMailList(options = {}) {
    state.mailView = "list";
    state.selectedMailId = "";
    const body = id("mailBugfixBody");
    if (!body) return;
    const mails = allMails();
    const unread = mails.filter(mail => !mail.read).length;
    const claimable = mails.filter(mail => rewardParts(mail.attachments).length && !mail.claimed).length;
    if (!options.preserveSelection) state.selectedMailIds.clear();
    const liveIds = new Set(mails.map(mail => mail.id));
    for (const mailId of [...state.selectedMailIds]) if (!liveIds.has(mailId)) state.selectedMailIds.delete(mailId);
    const selected = mails.filter(mail => state.selectedMailIds.has(mail.id));
    const allSelected = mails.length > 0 && mails.every(mail => state.selectedMailIds.has(mail.id));
    const canDeleteSelected = selected.length > 0 && selected.every(mailCanDelete);

    body.innerHTML = `
      <header class="mail-toolbar-bf"><h3>${t("inbox")}</h3><small>${unread} ${t("unread")}</small></header>
      <div class="mail-list-bf">${mails.length ? mails.map(mail => `
        <article class="mail-row-bf ${mail.read ? "" : "unread"}">
          <input class="mail-select-bf" type="checkbox" data-mail-select="${esc(mail.id)}" aria-label="${language()==='en'?'Select':'Kijelölés:'} ${esc(mail.title)}" ${state.selectedMailIds.has(mail.id) ? "checked" : ""}>
          <button type="button" class="mail-row-open-bf" data-mail-id="${esc(mail.id)}">
            <span class="mail-dot-bf"></span>
            <span><b>${esc(mail.title)}</b><small>${esc(mail.sender)}${mail.date ? ` · ${esc(formatDate(mail.date))}` : ""}</small></span>
            <span class="mail-reward-mark-bf">${rewardParts(mail.attachments).length ? (mail.claimed ? "✓" : "✦") : "›"}</span>
          </button>
        </article>`).join("") : `<div class="mail-empty-bf">${t("noMail")}</div>`}</div>
      <footer class="mail-list-actions-bf">
        <button type="button" class="bf-button" data-mail-claim-all ${claimable ? "" : "disabled"}>${t("claimAll")}</button>
        <button type="button" class="bf-button secondary" data-mail-select-all ${mails.length ? "" : "disabled"}>${allSelected ? t("clearSelection") : t("selectAll")}</button>
        <button type="button" class="bf-button danger" data-mail-delete-selected ${canDeleteSelected ? "" : "disabled"}>${t("delete")}${selected.length ? ` (${selected.length})` : ""}</button>
      </footer>`;
  }

  function ensureMailDetailModal() {
    let modal = id("mailDetailModalV096");
    if (modal) return modal;
    modal = document.createElement("section");
    modal.id = "mailDetailModalV096";
    modal.className = "bf-modal hidden";
    modal.innerHTML = `<div class="bf-modal-card mail-detail-card-bf"><button type="button" class="bf-x" data-mail-detail-close aria-label="Close">×</button><div id="mailDetailModalBody" style="display:contents"></div></div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", event => {
      if (event.target === modal || event.target.closest("[data-mail-detail-close]")) {
        modal.classList.add("hidden");
        state.mailView = "list";
        state.selectedMailId = "";
        return;
      }
      if (event.target.closest("[data-mail-claim]")) claimSelectedMail(event.target.closest("[data-mail-claim]"));
      if (event.target.closest("[data-mail-delete]")) deleteSelectedMail(event.target.closest("[data-mail-delete]"));
    });
    return modal;
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toLocaleDateString(language() === "hu" ? "hu-HU" : "en-US") : String(value || "");
  }

  async function showMailDetail(mailId) {
    let mail = allMails().find(item => item.id === mailId);
    if (!mail) {id('mailDetailModalV096')?.classList.add('hidden');return showMailList();}
    const context=mail.type==='live'?window.CHERRIFT_AUTH?.captureAccount?.():null;
    state.mailView = "detail";
    state.selectedMailId = mailId;
    if (mail.type === "live" && !mail.read) {
      try { await window.CHERRIFT_LIVE_SERVICES?.markRead?.(mail.id); } catch (_) {}
      if(context&&!window.CHERRIFT_AUTH?.isCurrentAccount?.(context))return;
      if(state.selectedMailId!==mailId||id('mailBugfixV0941')?.classList.contains('hidden'))return;
      mail=allMails().find(item=>item.id===mailId);
      if(!mail){id('mailDetailModalV096')?.classList.add('hidden');return showMailList();}
    } else if (mail.type === "local" && !mail.read) {
      mailboxState(mail.id).read = true;
      saveLocal();
    }
    showMailList({ preserveSelection: true });
    state.mailView = "detail";
    state.selectedMailId = mailId;
    const rewards = rewardParts(mail.attachments);
    const canDelete = !rewards.length || mail.claimed;
    const modal = ensureMailDetailModal();
    const body = id("mailDetailModalBody");
    body.innerHTML = `
      <header class="mail-detail-head-bf"><small>${esc(mail.sender)}${mail.date ? ` · ${esc(formatDate(mail.date))}` : ""}</small><h3>${esc(mail.title)}</h3></header>
      <div class="mail-detail-scroll-bf"><div class="mail-body-bf">${esc(mail.body)}</div>${rewards.length ? `<section class="mail-reward-bf"><b>${t("reward")}</b><p>${esc(rewards.join(" · "))}</p></section>` : ""}</div>
      <footer class="mail-actions-bf">${rewards.length ? `<button type="button" class="bf-button" data-mail-claim ${mail.claimed ? "disabled" : ""}>${mail.claimed ? t("claimed") : t("claim")}</button>` : `<button type="button" class="bf-button" disabled>${t("claim")}</button>`}<button type="button" class="bf-button danger" data-mail-delete ${canDelete ? "" : "disabled"}>${t("delete")}</button></footer>`;
    modal.classList.remove("hidden");
  }

  async function claimOne(mail,{refresh=true,context=null}={}) {
    if(context&&!window.CHERRIFT_AUTH?.isCurrentAccount?.(context))throw new Error('stale_account_response');
    if (!mail || mail.claimed || !rewardParts(mail.attachments).length) return false;
    if (window.CHERRIFT_ONLINE && (!window.CHERRIFT_ONLINE.online() || mail.type !== "live")) {
      throw new Error(UI.save?.settings?.language === "en" ? "Only online server mail can grant rewards." : "Jutalmat csak online, szerverről érkező levélből vehetsz át.");
    }
    if (mail.type === "live") {
      await window.CHERRIFT_LIVE_SERVICES?.claimMail?.(mail.id,{refresh});
      return true;
    }
    window.CHERRIFT_ECONOMY_V11?.applyReward?.(UI.save, mail.attachments);
    const status = mailboxState(mail.id);
    status.read = true;
    status.claimed = true;
    saveLocal();
    return true;
  }

  async function claimSelectedMail(button) {
    const mail = allMails().find(item => item.id === state.selectedMailId);
    if (!mail || button.disabled) return;
    button.disabled = true;
    const context=mail.type==="live"?window.CHERRIFT_AUTH?.captureAccount?.():null;
    const current=()=>!context||window.CHERRIFT_AUTH?.isCurrentAccount?.(context);
    try {
      await captureAcquisition("mail", () => claimOne(mail,{context}));
      if(!current())return;
      toast(t("claimed"));
      // Do not reopen a dismissed reader or replace a newer selection.
      if (state.selectedMailId === mail.id && !id("mailBugfixV0941")?.classList.contains("hidden")) {
        await showMailDetail(mail.id);
      } else if (state.mailView === "list" && !id("mailBugfixV0941")?.classList.contains("hidden")) {
        showMailList({preserveSelection:true});
      }
    } catch (error) {
      if(!current())return;
      toast(String(error.message || error));
      button.disabled = false;
    }
  }

  async function claimAllMail(button) {
    if (button.disabled) return;
    button.disabled = true;
    const mails = allMails().filter(mail => !mail.claimed && rewardParts(mail.attachments).length);
    const context=mails.some(mail=>mail.type==="live")?window.CHERRIFT_AUTH?.captureAccount?.():null;
    const current=()=>!context||window.CHERRIFT_AUTH?.isCurrentAccount?.(context);
    let claimed=0,liveAttempted=false;
    try {
      await captureAcquisition("mail",async()=>{
        for(const mail of mails){
          if(!current())break;
          try{
            if(mail.type==="live")liveAttempted=true;
            if(await claimOne(mail,{refresh:false,context}))claimed++;
          }catch(error){if(current())console.warn("[CHERRIFT Mail] claim-all item failed",error);}
        }
        // Individual claims remain sequential server transactions. Only the
        // redundant list fetches are replaced by one final reconciliation.
        if(current()&&liveAttempted)await window.CHERRIFT_LIVE_SERVICES?.refreshMail?.({silent:true});
      });
    } catch (error) {
      if (current()) {
        button.disabled = false;
        toast(String(error.message || error));
      }
      return;
    }
    if(!current())return;
    toast(`${claimed} ${t("claimed")}`);
    showMailList({preserveSelection:true});
  }

  function confirmAction(message) {
    try { return typeof window.confirm !== "function" || window.confirm(message); }
    catch (_) { return true; }
  }
  function mailCanDelete(mail) { return !!mail && (!rewardParts(mail.attachments).length || mail.claimed === true); }
  function markMailDeleted(mail) {
    const status = mailboxState(mail.id);
    status.read = true;
    status.deleted = true;
  }
  function deleteSelectedMail(button) {
    const mail = allMails().find(item => item.id === state.selectedMailId);
    if (!mail || button?.disabled) return;
    if (!mailCanDelete(mail)) return toast(t("deleteBlocked"));
    if (!confirmAction(t("deleteConfirm"))) return;
    markMailDeleted(mail);
    saveLocal();
    toast(t("deleted"));
    id("mailDetailModalV096")?.classList.add("hidden");
    showMailList({ preserveSelection: true });
  }
  // Selection changes only affect the checkboxes and two footer actions.
  // Keep the list, keyboard focus and the user's scroll position intact.
  function updateMailSelection(mails) {
    const body = id("mailBugfixBody");
    if (!body) return;
    const selected = mails.filter(mail => state.selectedMailIds.has(mail.id));
    const select = body.querySelector("[data-mail-select-all]");
    const remove = body.querySelector("[data-mail-delete-selected]");
    const label = t(selected.length && selected.length === mails.length ? "clearSelection" : "selectAll");
    if (select.textContent !== label) select.textContent = label;
    remove.disabled = !selected.length || !selected.every(mailCanDelete);
    remove.textContent = t("delete") + (selected.length ? " (" + selected.length + ")" : "");
  }
  function toggleAllMailSelection() {
    const mails = allMails();
    const allSelected = mails.length > 0 && mails.every(mail => state.selectedMailIds.has(mail.id));
    state.selectedMailIds.clear();
    if (!allSelected) for (const mail of mails) state.selectedMailIds.add(mail.id);
    for (const box of id("mailBugfixBody").querySelectorAll("[data-mail-select]")) {
      box.checked = state.selectedMailIds.has(box.dataset.mailSelect);
    }
    updateMailSelection(mails);
  }
  function deleteSelectedMails(button) {
    if (button?.disabled) return;
    const selected = allMails().filter(mail => state.selectedMailIds.has(mail.id));
    if (!selected.length || selected.some(mail => !mailCanDelete(mail))) return toast(t("deleteBlocked"));
    if (!confirmAction(t("deleteAllConfirm"))) return;
    for (const mail of selected) markMailDeleted(mail);
    state.selectedMailIds.clear();
    saveLocal();
    toast(`${selected.length} ${t("deleted")}`);
    showMailList({ preserveSelection: true });
  }
  async function openMail() {
    const panel = ensureMailPanel();
    hideAppPanels(panel);
    window.CHERRIFT_STABILITY?.syncNav?.("more");
    showMailList();
    panel.scrollTop = 0;
    window.CHERRIFT_LIVE_SERVICES?.refreshMail?.({ silent:true,maxAge:10000 });
  }

  // ---------------------------------------------------------------------
  // Settings / Redeem
  // ---------------------------------------------------------------------
  function closeAccountForm(modal) {
    if (modal.open) window.CHERRIFT_UI.close(modal);
    modal.classList.add("hidden");
  }
  function showAccountForm(modal) {
    if(window.CHERRIFT_MENU_UI)window.CHERRIFT_MENU_UI.openForm(modal);
    else modal.classList.remove("hidden");
  }
  function ensureRedeemModal() {
    let modal = id("redeemBugfixModalV0941");
    if (modal) return modal;
    modal = document.createElement(window.CHERRIFT_UI ? "dialog" : "section");
    modal.id = "redeemBugfixModalV0941";
    modal.className = "bf-modal hidden";
    modal.innerHTML = `<div class="bf-modal-card"><button type="button" class="bf-x" data-redeem-close>×</button><h3>${t("redeemCode")}</h3><p>${t("redeemHint")}</p><form class="bf-form" id="redeemBugfixForm"><input id="redeemBugfixInput" maxlength="64" autocomplete="off" autocapitalize="characters" placeholder="SUMMER2026"><p id="redeemBugfixStatus" class="bf-status"></p><div class="bf-form-actions"><button type="button" class="bf-button secondary" data-redeem-close>${t("cancel")}</button><button type="submit" class="bf-button" id="redeemBugfixConfirm">${t("confirm")}</button></div></form></div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", event => { if (event.target === modal || event.target.closest("[data-redeem-close]")) closeAccountForm(modal); });
    q("form", modal).addEventListener("submit", async event => {
      event.preventDefault();
      if (state.settingsRedeemBusy) return;
      const input = id("redeemBugfixInput");
      const status = id("redeemBugfixStatus");
      const button = id("redeemBugfixConfirm");
      const code = input.value.trim();
      status.setAttribute("role","status");
      if (code.length < 8) { status.dataset.cuState="error"; status.textContent = t("invalidCode"); return; }
      state.settingsRedeemBusy = true;
      if(window.CHERRIFT_UI)window.CHERRIFT_UI.busy(button,true);
      else button.disabled=true;
      status.dataset.cuState="loading";
      status.textContent = "…";
      try {
        await captureAcquisition("redeem", () => window.CHERRIFT_LIVE_SERVICES?.redeem?.(code));
        input.value = "";
        status.dataset.cuState="success";
        status.textContent = t("redeemSuccess");
        toast(t("redeemSuccess"));
      } catch (error) {
        status.dataset.cuState="error";
        status.textContent = String(error.message || error);
      } finally {
        state.settingsRedeemBusy = false;
        if(window.CHERRIFT_UI)window.CHERRIFT_UI.busy(button,false);
        else button.disabled=false;
      }
    });
    return modal;
  }

  function patchSettings() {
    const settings = id("settings");
    if (!settings || settings.classList.contains("hidden")) return;
    const existing=id("settingsAccountBugfixV0941");
    if (existing?.dataset.lang===language())return;
    existing?.remove();
    const tabs = q(".settings-tabs-v060", settings);
    const content = q(".settings-content-v060", settings);
    let accountPage = q('[data-v060-settings-page="account"]',settings) || qa(".settings-page-v060", settings).find(page => {
      const marker = `${page.id} ${page.dataset.settingsPage || ""} ${q("h3", page)?.textContent || ""}`.toLowerCase();
      return marker.includes("account") || marker.includes("fiók");
    });
    let accountTab = tabs ? qa("button", tabs).find(button => {
      const marker = `${button.dataset.settingsTab || ""} ${button.textContent}`.toLowerCase();
      return marker.includes("account") || marker.includes("fiók");
    }) : null;
    if (!accountPage && tabs && content) {
      accountPage = document.createElement("section");
      accountPage.id = "settingsAccountPageBugfixV0941";
      accountPage.className = "settings-page-v060";
      accountPage.dataset.settingsPage = "account-bugfix";
      accountPage.innerHTML = `<header><small>CHERRIFT ACCOUNT</small><h3>${t("account")}</h3></header>`;
      content.appendChild(accountPage);
      accountTab = document.createElement("button");
      accountTab.type = "button";
      accountTab.dataset.settingsTab = "account-bugfix";
      accountTab.innerHTML = `<i>◉</i><b>${t("account")}</b>`;
      tabs.appendChild(accountTab);
      accountTab.addEventListener("click", () => {
        qa("button", tabs).forEach(button => button.classList.remove("active"));
        qa(".settings-page-v060", content).forEach(page => page.classList.remove("active"));
        accountTab.classList.add("active");
        accountPage.classList.add("active");
      });
    }
    const host = accountPage || content || settings;
    const card = document.createElement("section");
    card.id = "settingsAccountBugfixV0941";
    card.dataset.lang=language();
    card.dataset.i18nIgnore="true";
    card.className = "bf-card settings-account-bf";
    card.innerHTML = `<h3>${t("account")}</h3><p>${esc(t("nameCooldown"))}</p><div class="bf-form-actions"><button type="button" class="bf-button secondary" data-settings-display-name>${t("editName")}</button><button type="button" class="bf-button" data-settings-redeem>${t("redeemCode")}</button></div>`;
    q("[data-settings-display-name]", card).onclick = () => openNameModal();
    q("[data-settings-redeem]", card).onclick = () => showAccountForm(ensureRedeemModal());
    host.appendChild(card);
  }

  // ---------------------------------------------------------------------
  // Profile / Titles
  // ---------------------------------------------------------------------
  function authAccount() {
    try { return window.CHERRIFT_AUTH?.getState?.().account || {}; }
    catch (_) { return {}; }
  }
  function selectedSkin() {
    const skinId = UI.save?.selectedSkin || "base_cherry";
    return (window.CHERRIFT_DATA?.skins || []).find(skin => skin.id === skinId) || { id: skinId, name: skinId, icon: "" };
  }
  function displayName() {
    const save = UI.save;
    save.profile = save.profile && typeof save.profile === "object" ? save.profile : {};
    const account = authAccount();
    return save.profile.displayName || account.displayName || account.name || account.username || "Cherry Player";
  }
  function displayNameChangedAt() {
    return Math.max(0, Number(UI.save?.profile?.displayNameChangedAt || UI.save?.profile?.displayNameUpdatedAt || 0) || 0);
  }
  function nameCooldownRemaining() {
    const changedAt = displayNameChangedAt();
    return changedAt ? Math.max(0, DISPLAY_NAME_COOLDOWN_MS - (Date.now() - changedAt)) : 0;
  }
  function formatRemaining(ms) {
    const totalMinutes = Math.ceil(ms / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}h ${minutes}m`;
  }
  function profileFrameAsset() {
    const frameId = UI.save?.profile?.frameId || UI.save?.selectedFrame || "frame0lvl";
    const sources = [window.CHERRIFT_BALANCE?.frames, window.CHERRIFT_DATA?.frames, window.CHERRIFT_PREBETA?.frames].filter(Array.isArray);
    for (const source of sources) {
      const frame = source.find(entry => entry?.id === frameId) || source[0];
      if (frame?.asset || frame?.src) return frame.asset || frame.src;
    }
    return "";
  }
  function activeTitle() {
    return UI.save?.profile?.activeTitle || UI.save?.activeTitle || UI.save?.selectedTitle || "";
  }
  function prettyTitle(value) {
    const raw = String(value || "").trim();
    if (!raw) return language() === "hu" ? "Nincs cím" : "No Title";
    const localized = localize(raw);
    const source = localized && localized !== raw ? localized : raw;
    return source.replace(/[_-]+/g, " ").replace(/\b\p{L}/gu, letter => letter.toUpperCase());
  }
  function activeTitleName() {
    const current = activeTitle();
    const match = titleCatalog().find(title => title.id === current || title.name === current);
    return prettyTitle(match?.name || current);
  }
  function titleSources() {
    if (Array.isArray(window.CHERRIFT_TITLES)) return [window.CHERRIFT_TITLES];
    return [window.CHERRIFT_DATA?.titles, window.CHERRIFT_V082?.titles, window.CHERRIFT_V082?.titleCatalog, window.CHERRIFT_V084?.titles, window.UI?.titleCatalog];
  }
  function titleCatalog() {
    const found = new Map();
    const add = (entry, key = "") => {
      if (typeof entry === "string") entry = { id: entry, name: entry };
      if (!entry || typeof entry !== "object") return;
      const titleId = String(entry.id || entry.key || key || entry.name || entry.title || "").trim();
      if (!titleId) return;
      found.set(titleId, {
        id: titleId,
        name: prettyTitle(localize(entry.nameKey || entry.name || entry.title || titleId)),
        rarity: String(entry.rarity || "Common"),
        bonus: localize(entry.bonusKey || entry.bonus || entry.description || ""),
        stats: entry.stats || entry.statBonuses || entry.bonuses || null,
        owned: entry.owned === true || entry.unlocked === true
      });
    };
    for (const source of titleSources()) {
      if (Array.isArray(source)) source.forEach(entry => add(entry));
      else if (source && typeof source === "object") Object.entries(source).forEach(([key, entry]) => add(entry, key));
    }
    for (const titleId of ownedTitleIds()) if (![...found.values()].some(item => item.id === titleId || item.name === titleId)) add(titleId);
    // ownedTitleIds already includes the equipped title. Preserve its catalog rarity and stats.
    return [...found.values()];
  }
  function ownedTitleIds() {
    const values = [UI.save?.unlockedTitles, UI.save?.ownedTitles, UI.save?.titles, UI.save?.profile?.ownedTitles];
    const set = new Set();
    for (const value of values) if (Array.isArray(value)) value.forEach(title => set.add(String(typeof title === "string" ? title : title?.id || title?.name || "")));
    if (activeTitle()) set.add(String(activeTitle()));
    return set;
  }
  function titleOwned(title) {
    const owned = ownedTitleIds();
    return title?.owned === true || owned.has(title?.id) || owned.has(title?.name);
  }
  function lifetimeStat(...paths) {
    for (const path of paths) {
      let value = UI.save;
      for (const key of path.split(".")) value = value?.[key];
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return Math.floor(parsed);
    }
    return 0;
  }
  function achievementCount() {
    const value = UI.save?.achievements;
    if (Array.isArray(value)) return value.length;
    if (value && typeof value === "object") return Object.values(value).filter(Boolean).length;
    return lifetimeStat("stats.achievements");
  }
  function stageClearCount() {
    const stages = UI.save?.stageStats;
    if (stages && typeof stages === "object") return Object.values(stages).reduce((sum, value) => sum + num(value?.clears), 0);
    return lifetimeStat("stageClears", "stats.stageClears");
  }
  function gearCount() { return (UI.save?.inventory?.length || 0) + Object.values(UI.save?.equipped || {}).filter(Boolean).length; }
  function gachaCount() { return lifetimeStat("economy.totalChestOpens", "gacha.totalOpens", "stats.gacha"); }
  function powerValue() { return lifetimeStat("power", "stats.power") || num(UI.game?.player?.power) || num(q("#gear [data-stat='power']")?.textContent); }
  function arsenalAverage() {
    const levels = Object.values(UI.save?.arsenal?.slots || UI.save?.arsenal?.levels || {}).map(value => Number(value?.level || value)).filter(Number.isFinite);
    return levels.length ? (levels.reduce((sum, value) => sum + value, 0) / levels.length).toFixed(1) : "0.0";
  }

  function ensureProfilePanel() {
    let panel = id("profileBugfixV0941");
    if (panel) return panel;
    panel = document.createElement("section");
    panel.id = "profileBugfixV0941";
    panel.className = "panel bf-panel hidden";
    id("app")?.appendChild(panel);
    panel.addEventListener("click", event => {
      if (event.target.closest("[data-profile-back]")) return openRoute("menu");
      if (event.target.closest("[data-profile-title-edit]")) return openTitleModal();
      if (event.target.closest("[data-profile-name-edit]")) return openNameModal();
      if (event.target.closest("[data-profile-stats]")) return openRoute("statSummaryV082");
    });
    return panel;
  }

  function renderProfile() {
    const panel = ensureProfilePanel();
    if (!panel || !UI.save) return;
    const account = authAccount();
    const skin = selectedSkin();
    const avatar = account.avatar || account.avatarUrl || account.avatar_url || skin.icon || skin.splash || "";
    const frame = profileFrameAsset();
    const discordName = account.discordUsername || account.username || account.user_metadata?.user_name || account.name || account.discord_id || account.discordId || "—";
    const level = lifetimeStat("account.level", "playerLevel", "level", "profile.level") || 1;
    const stats = [
      [t("achievements"), achievementCount()],
      [t("kills"), lifetimeStat("totalKills", "stats.kills", "lifetimeStats.kills")],
      [t("stageClears"), stageClearCount()],
      [t("totalXp"), lifetimeStat("totalXp", "xp", "stats.totalXp")],
      [t("gear"), gearCount()],
      [t("gacha"), gachaCount()],
      [t("arsenalAvg"), arsenalAverage()],
      [t("power"), powerValue()]
    ];
    const signature = JSON.stringify([language(),avatar,frame,discordName,level,stats,activeTitleName(),displayName(),skin.name,skin.id,
      UI.save.account?.xp,UI.save.account?.xpNext,UI.save.fixAchievementsClaimed,!!account.id]);
    if (panel.dataset.renderSignature === signature && panel.firstElementChild) return;
    panel.dataset.renderSignature = signature;
    const equipped = activeTitle();
    const rarity = titleCatalog().find(t=>t.id===equipped || t.name===equipped)?.rarity || "Common";
    const previousAvatar = q(".profile-avatar-bf", panel);
    const avatarSignature = JSON.stringify([avatar,frame]);
    const keepAvatar = previousAvatar?.dataset.artSignature === avatarSignature;
    panel.innerHTML = `
      <div class="bf-shell">
        <header class="bf-head"><button type="button" class="bf-back" data-profile-back>←</button><h2>${t("profile")}</h2></header>
        <section class="bf-card profile-hero-bf">
          <div class="profile-avatar-column-bf">
            <div class="profile-avatar-bf ${frame ? "has-frame" : ""}">${avatar ? `<img class="profile-avatar-image-bf" src="${esc(avatar)}" alt="">` : ""}${frame ? `<img class="profile-avatar-frame-bf" src="${esc(frame)}" alt="">` : ""}</div>
            <button type="button" class="profile-title-edit-bf" data-profile-title-edit><span>Title</span><i>✎</i></button>
          </div>
          <div class="profile-info-bf">
            <div class="profile-title-row-bf" data-rarity="${esc(rarity.toLowerCase().replaceAll("+","-plus"))}"><span>${esc(activeTitleName())}</span></div>
            <div class="profile-name-row-bf"><h3>${esc(displayName())}</h3><button type="button" class="profile-name-edit-bf" data-profile-name-edit aria-label="${esc(t("editName"))}">✎</button></div>
            <div class="profile-discord-bf">${t("discord")}: ${esc(discordName)}</div>
            <div class="profile-lines-bf"><span>${t("level")}: ${level}</span><span>${t("cherrySkin")}: ${esc(skin.name || skin.id)}</span></div>
          </div>
          <div class="profile-actions-bf"><button type="button" class="bf-button profile-stat-button-bf" data-profile-stats>${t("statDetails")}</button></div>
        </section>
        <div class="profile-stats-bf">${stats.map(([label, value]) => `<article class="bf-card profile-stat-bf"><div><small>${esc(label)}</small><b>${esc(value)}</b></div></article>`).join("")}</div>
      </div>`;
    const nextAvatar = q(".profile-avatar-bf", panel);
    if (keepAvatar && nextAvatar) nextAvatar.replaceWith(previousAvatar);
    else if (nextAvatar) nextAvatar.dataset.artSignature = avatarSignature;
    window.CHERRIFT_MENU_UI?.profile(panel);
    // Install the final portrait/frame immediately, before the first paint.
    window.CHERRIFT_PREBETA?.refreshProfile?.();
  }

  function openProfile() {
    const panel = ensureProfilePanel();
    hideAppPanels(panel);
    window.CHERRIFT_STABILITY?.syncNav?.("more");
    renderProfile();
    panel.scrollTop = 0;
  }

  function ensureNameModal() {
    let modal = id("profileNameModalV0941");
    if (modal) return modal;
    modal = document.createElement(window.CHERRIFT_UI ? "dialog" : "section");
    modal.id = "profileNameModalV0941";
    modal.className = "bf-modal hidden";
    modal.innerHTML = `<div class="bf-modal-card"><button type="button" class="bf-x" data-name-close>×</button><h3>${t("editName")}</h3><p>${t("nameRule")} ${t("nameCooldown")}</p><form class="bf-form"><input id="profileDisplayNameInput" maxlength="24"><p class="bf-status" id="profileNameStatus"></p><div class="bf-form-actions"><button type="button" class="bf-button secondary" data-name-close>${t("cancel")}</button><button type="submit" class="bf-button" id="profileNameSave">${t("save")}</button></div></form></div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", event => { if (event.target === modal || event.target.closest("[data-name-close]")) closeAccountForm(modal); });
    q("form", modal).addEventListener("submit", event => {
      event.preventDefault();
      const input = id("profileDisplayNameInput");
      const status = id("profileNameStatus");
      const remaining = nameCooldownRemaining();
      if (remaining > 0) { status.textContent = `${t("nameCooldownRemaining")}: ${formatRemaining(remaining)}`; return; }
      const value = input.value.trim().replace(/\s+/g, " ");
      if (value.length < 3 || value.length > 24 || !/^[\p{L}\p{N} _.'-]+$/u.test(value)) { status.textContent = t("nameRule"); return; }
      if (value === displayName()) { closeAccountForm(modal); return; }
      UI.save.profile = UI.save.profile && typeof UI.save.profile === "object" ? UI.save.profile : {};
      UI.save.profile.displayName = value;
      UI.save.profile.displayNameChangedAt = Date.now();
      saveLocal();
      closeAccountForm(modal);
      renderProfile();
    });
    return modal;
  }
  function openNameModal() {
    const modal = ensureNameModal();
    const input = id("profileDisplayNameInput");
    const status = id("profileNameStatus");
    const saveButton = id("profileNameSave");
    const remaining = nameCooldownRemaining();
    input.value = displayName();
    input.disabled = remaining > 0;
    saveButton.disabled = remaining > 0;
    status.textContent = remaining > 0 ? `${t("nameCooldownRemaining")}: ${formatRemaining(remaining)}` : "";
    showAccountForm(modal);
    if (!input.disabled) input.focus();
  }

  function titleStatEntries(title) {
    const source = title?.stats || title?.statBonuses || title?.bonuses;
    if (!source) return [];
    if (Array.isArray(source)) return source.map((entry, index) => ({
      key: String(entry?.key || entry?.stat || entry?.id || index),
      label: String(entry?.label || entry?.name || entry?.stat || entry?.key || index),
      value: entry?.value ?? entry?.amount ?? 0,
      unit: String(entry?.unit || "")
    })).filter(entry => entry.label && (Number(entry.value) || String(entry.value).trim()));
    if (typeof source === "object") {
      const labels = { maxHp: "HP", damage: "ATK", allStats: language() === "hu" ? "Minden stat" : "All stats", coinGain: language() === "hu" ? "Bónusz Coin" : "Bonus Coin", chestLuck: language() === "hu" ? "Láda szerencse" : "Chest luck" };
      return Object.entries(source).map(([key, raw]) => {
        const percentage = key === "coinGain" || key === "chestLuck";
        return { key, label: labels[key] || key, value: percentage ? Number(raw || 0) * 100 : raw, unit: percentage ? "%" : "" };
      }).filter(entry => Number(entry.value) || String(entry.value).trim());
    }
    return [];
  }
  function formatTitleStat(entry) {
    const numeric = Number(entry.value);
    if (Number.isFinite(numeric)) return `${numeric >= 0 ? "+" : ""}${numeric}${entry.unit}`;
    return String(entry.value || "");
  }
  function statChips(stats) {
    return stats.length ? stats.map(stat => `<span><b>${esc(stat.label)}</b><em>${esc(formatTitleStat(stat))}</em></span>`).join("") : `<span>—</span>`;
  }

  function ensureTitleStatsModal() {
    let modal = id("profileTitleStatsModalV0945");
    if (modal) return modal;
    modal = document.createElement("section");
    modal.id = "profileTitleStatsModalV0945";
    modal.className = "bf-modal hidden";
    modal.innerHTML = `<div class="bf-modal-card title-stats-card-bf"><button type="button" class="bf-x" data-title-stats-close>×</button><h3>${t("titleStats")}</h3><div id="profileTitleStatsBody" style="display:contents"></div></div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", event => { if (event.target === modal || event.target.closest("[data-title-stats-close]")) modal.classList.add("hidden"); });
    return modal;
  }

  function openTitleStatsModal() {
    const modal = ensureTitleStatsModal();
    const root = id("profileTitleStatsBody");
    const ownedEntries = titleCatalog().filter(titleOwned).map(title => ({ title, stats: titleStatEntries(title) })).filter(entry => entry.stats.length);
    const activeId = activeTitle();
    const activeEntry = ownedEntries.find(entry => entry.title.id === activeId || entry.title.name === activeId) || null;
    const totals = new Map();
    for (const entry of ownedEntries) for (const stat of entry.stats) {
      const numeric = Number(stat.value);
      if (!Number.isFinite(numeric)) continue;
      const key = `${stat.key}:${stat.unit}`;
      const current = totals.get(key) || { ...stat, value: 0 };
      current.value += numeric;
      totals.set(key, current);
    }
    const totalValues = [...totals.values()];
    root.innerHTML = `
      <section class="title-stats-summary-bf"><small>${esc(t("activeTitleStats"))}</small><strong>${esc(activeEntry?.title?.name || activeTitleName())}</strong><div class="title-stat-chips-bf">${statChips(activeEntry?.stats || [])}</div></section>
      <section class="title-stats-total-bf"><small>${esc(t("totalTitleStats"))}</small><div class="title-stat-chips-bf">${statChips(totalValues)}</div></section>
      <section class="title-stats-breakdown-bf"><h4>${esc(t("ownedTitleBonuses"))}</h4>${ownedEntries.length ? `<div class="title-stats-list-bf">${ownedEntries.map(entry => `<article class="title-stats-row-bf ${(entry.title.id === activeId || entry.title.name === activeId) ? "active" : ""}"><strong>${esc(entry.title.name)}</strong><span>${entry.stats.map(stat => `${esc(stat.label)} ${esc(formatTitleStat(stat))}`).join(" · ")}</span></article>`).join("")}</div>` : `<p class="title-stats-empty-bf">${esc(t("titleStatsEmpty"))}</p>`}</section>`;
    modal.classList.remove("hidden");
  }

  function ensureTitleModal() {
    let modal = id("profileTitleModalV0941");
    if (modal) return modal;
    modal = document.createElement("section");
    modal.id = "profileTitleModalV0941";
    modal.className = "bf-modal hidden";
    modal.innerHTML = `<div class="bf-modal-card title-picker-card-bf"><button type="button" class="bf-x" data-title-close>×</button><h3>${t("selectTitle")}</h3><div class="title-toolbar-bf"><label class="title-toggle-bf"><input type="checkbox" id="profileTitleOwnedOnly"><span>${t("showOwned")}</span></label></div><div id="profileTitleList" class="title-list-bf"></div><footer class="title-picker-actions-bf"><button type="button" class="bf-button" id="profileTitleEquipSelected" data-title-equip-selected>${t("equip")}</button><button type="button" class="bf-button secondary" data-title-stats-selected>${t("titleStats")}</button></footer></div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", event => {
      if (event.target === modal || event.target.closest("[data-title-close]")) { modal.classList.add("hidden"); return; }
      const row = event.target.closest("[data-title-select]");
      if (row) { state.selectedTitleId = row.dataset.titleSelect; renderTitleList(); return; }
      if (event.target.closest("[data-title-equip-selected]")) { equipSelectedTitle(); return; }
      if (event.target.closest("[data-title-stats-selected]")) { openTitleStatsModal(); return; }
    });
    id("profileTitleOwnedOnly").addEventListener("change", event => {
      state.titleOwnedOnly = event.target.checked;
      renderTitleList();
    });
    return modal;
  }

  function renderTitleList() {
    const root = id("profileTitleList");
    if (!root) return;
    const current = activeTitle();
    const titles = titleCatalog().filter(title => !state.titleOwnedOnly || titleOwned(title));
    if (state.selectedTitleId === null) state.selectedTitleId = current;
    if (state.titleOwnedOnly && state.selectedTitleId && !titles.some(title => title.id === state.selectedTitleId)) state.selectedTitleId = current && titles.some(title => title.id === current) ? current : (titles[0]?.id || "");
    const noTitleVisible = !state.titleOwnedOnly || !current;
    root.innerHTML = `${noTitleVisible ? `<button type="button" class="title-row-bf ${state.selectedTitleId === "" ? "selected" : ""}" data-title-select="" aria-pressed="${state.selectedTitleId === ""}"><span><strong>${esc(t("noTitle"))}</strong><small>${language() === "hu" ? "Aktív cím eltávolítása" : "Remove the active title"}</small></span><span class="title-row-state-bf">${!current ? t("equipped") : ""}</span></button>` : ""}${titles.map(title => {
      const owned = titleOwned(title);
      const equipped = title.id === current || title.name === current;
      const selected = title.id === state.selectedTitleId;
      return `<button type="button" class="title-row-bf ${owned ? "" : "locked"} ${selected ? "selected" : ""}" data-title-select="${esc(title.id)}" aria-pressed="${selected}"><span><strong class="rarity-${esc(title.rarity.toLowerCase().replaceAll("+", "-plus"))}">${esc(title.name)}</strong>${title.bonus ? `<small>${esc(title.bonus)}</small>` : ""}</span><span class="title-row-state-bf">${equipped ? t("equipped") : owned ? t("owned") : t("locked")}</span></button>`;
    }).join("")}`;
    const selectedTitle = titles.find(title => title.id === state.selectedTitleId);
    const equip = id("profileTitleEquipSelected");
    if (equip) {
      const isCurrent = state.selectedTitleId === current || selectedTitle?.name === current;
      const canEquip = state.selectedTitleId === "" ? !!current : !!selectedTitle && titleOwned(selectedTitle) && !isCurrent;
      equip.disabled = !canEquip;
      equip.textContent = isCurrent ? t("equipped") : t("equip");
    }
  }

  function openTitleModal() {
    const modal = ensureTitleModal();
    const current = activeTitle();
    const currentEntry = titleCatalog().find(title => title.id === current || title.name === current);
    state.selectedTitleId = currentEntry?.id || "";
    id("profileTitleOwnedOnly").checked = state.titleOwnedOnly;
    renderTitleList();
    modal.classList.remove("hidden");
  }

  function equipSelectedTitle() {
    const titleId = state.selectedTitleId ?? "";
    if (!titleId) {
      if (!activeTitle()) return;
      UI.save.profile = UI.save.profile && typeof UI.save.profile === "object" ? UI.save.profile : {};
      UI.save.profile.activeTitle = "";
      UI.save.activeTitle = "";
      UI.save.selectedTitle = "";
    } else {
      const title = titleCatalog().find(item => item.id === titleId);
      if (!title || !titleOwned(title)) return;
      UI.save.profile = UI.save.profile && typeof UI.save.profile === "object" ? UI.save.profile : {};
      UI.save.profile.activeTitle = title.id;
      UI.save.activeTitle = title.id;
      UI.save.selectedTitle = title.id;
    }
    window.CHERRIFT_PREBETA?.syncGmAccess?.(UI.save);
    saveLocal();
    renderTitleList();
    renderProfile();
  }

  // ---------------------------------------------------------------------
  // Existing UI patches retained from the canonical maintenance module.
  // ---------------------------------------------------------------------
  function replaceExactText(root, from, to) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) if (node.nodeValue.trim().toLowerCase() === from.toLowerCase()) node.nodeValue = node.nodeValue.replace(node.nodeValue.trim(), to);
  }
  function patchGear() {
    const gear = id("gear");
    if (!gear || gear.classList.contains("hidden")) return;
    replaceExactText(gear, "Current Loadout", t("currentSkin"));
    replaceExactText(gear, "Inventory", t("gearEquipments"));
    const tabs = qa("button", gear)
      .filter(button => ["loadout", "inventory", "gear equipments"].includes(button.textContent.trim().toLowerCase()))
      .map(button => button.parentElement)
      .find(Boolean);
    const statLabels = qa("*", gear).filter(element => ["power", "hp", "atk"].includes(element.textContent.trim().toLowerCase()) && element.children.length === 0);
    const statContainer = statLabels[0]?.parentElement?.parentElement || statLabels[0]?.parentElement;
    if (tabs && statContainer && tabs.parentElement === statContainer.parentElement && tabs.compareDocumentPosition(statContainer) & Node.DOCUMENT_POSITION_PRECEDING) statContainer.before(tabs);
    statLabels.forEach(label => label.parentElement?.classList.add("gear-stat-emphasis-bf"));
  }
  function patchArsenal() {
    const panel = id("arsenalV070");
    if (!panel || panel.classList.contains("hidden")) return;
    panel.style.overflowY = "auto";
    panel.style.height = "100dvh";
    panel.style.maxHeight = "none";
    document.body.style.overflow = "hidden";
    if (!panel.__bugfixScrollV0941) {
      panel.__bugfixScrollV0941 = true;
      panel.addEventListener("touchmove", event => event.stopPropagation(), { passive: true, capture: true });
      panel.addEventListener("wheel", event => event.stopPropagation(), { passive: true, capture: true });
    }
  }
  function selectedStage() {
    const stages = window.CHERRIFT_V040?.stages || window.CHERRIFT_DATA?.stages || [];
    return stages.find(stage => stage.id === UI.save?.selectedStageId) || stages.find(stage => stage.id === UI.save?.stageId) || stages[0] || null;
  }
  function stageArtCandidates(stage) {
    if (!stage) return [];
    const world = num(stage.world) || 1;
    const index = num(stage.index || stage.stage) || 1;
    const artIndex = index <= 2 ? 1 : index <= 4 ? 2 : world === 4 ? 2 : 3;
    return [...new Set([stage.splash, stage.splashArt, stage.art, stage.image, stage.preview, stage.thumbnail, (world === 2 ? window.CHERRIFT_WORLD2.splash : world === 1 ? window.CHERRIFT_WORLD1_ASSETS.splashArts[0] : `assets/map/world${world}/world${world}_splashart_${artIndex}.png`), "assets/map/world1/meadow/splash.webp"].filter(Boolean))];
  }
  function applyFirstWorkingBackground(element, candidates) {
    const token = ++state.stageArtToken;
    const tryIndex = index => {
      if (token !== state.stageArtToken || !element || index >= candidates.length) return;
      const image = new Image();
      image.onload = () => {
        if (token !== state.stageArtToken) return;
        element.style.backgroundImage = `linear-gradient(180deg,rgba(6,3,12,.04),rgba(8,3,14,.56)),url("${candidates[index]}")`;
      };
      image.onerror = () => tryIndex(index + 1);
      image.src = candidates[index];
    };
    tryIndex(0);
  }
  function patchHome() {
    const menu = id("menu");
    if (!menu || menu.classList.contains("hidden")) return;
    const stage = selectedStage();
    const art = q(".mobile-character-display-v051 .mobile-stage-art", menu) || id("mobileStageArt");
    if (art && stage) applyFirstWorkingBackground(art, stageArtCandidates(stage));
    const worldBadge = q(".mobile-world-label-v051,.stage-chip", menu);
    const gate = q(".mobile-character-display-v051,.mobile-character-stage-v051", menu);
    if (worldBadge && gate && !gate.contains(worldBadge)) {
      worldBadge.classList.add("world-badge-on-gate-bf");
      gate.appendChild(worldBadge);
    }
    const actionOrder = ["daily", "weekly", "login"];
    const actions = qa("button", menu).filter(button => actionOrder.some(word => button.textContent.trim().toLowerCase().includes(word)));
    actions.forEach(button => {
      const label = button.textContent.trim().toLowerCase();
      button.style.order = actionOrder.findIndex(word => label.includes(word));
    });
  }
  function removeLegacyKeyUi() {
    const roots = qa(".resource-bar-v082,.mobile-currencies-v0932,#resourceBarV082,.global-resource-bar");
    for (const root of roots) {
      qa("img", root).forEach(image => {
        const source = `${image.getAttribute("src") || ""} ${image.getAttribute("alt") || ""}`.toLowerCase();
        if (!/(^|[\/_-])keys?([\/_.-]|$)/.test(source)) return;
        const item = image.closest("button,b,li,[data-resource],.resource-item,.currency-item") || image.parentElement;
        if (item) item.style.display = "none";
      });
      qa("[data-resource='keys'],[data-resource-id^='key.'],[data-currency='keys']", root).forEach(element => element.style.display = "none");
    }
  }
  function removeBadUi() {
    removeLegacyKeyUi();
    id("economyV11Floating")?.remove();
    id("economyV11DesktopBtn")?.remove();
    id("redeemLiveV1")?.remove();
    qa(".economy-nav-v11").forEach(element => element.remove());
    qa('[data-tier="legendary"],[data-chest="legendary"],[data-v082-chest="legendary"],[data-v084-bag-item="chest:legendary"],.legendary-chest').forEach(element => element.remove());
  }
  function hideCustomPanels() {
    id("mailBugfixV0941")?.classList.add("hidden");
    id("profileBugfixV0941")?.classList.add("hidden");
    qa("#mailDetailModalV096,#redeemBugfixModalV0941,#profileNameModalV0941,#profileTitleModalV0941,#profileTitleStatsModalV0945").forEach(closeAccountForm);
    document.body.style.overflow = "";
  }
  function patchVisibleRoute() {
    removeBadUi();
    patchSettings();
    patchGear();
    patchArsenal();
    patchHome();
  }

  function patchOpenRoute() {
    if (UI.__accountMailProfileRouteV0991) return;
    const previousOpen = UI.open?.bind(UI);
    if (!previousOpen) return;
    state.previousOpen = previousOpen;
    UI.open = function accountMailProfileOpen(panel, ...args) {
      if (panel === "mailV063" || panel === "mail") { openMail(); return; }
      if (panel === "profileV082" || panel === "profile") { openProfile(); return; }
      hideCustomPanels();
      const result=previousOpen(panel,...args);
      if(panel==="settings")patchSettings();
      return result;
    };
    UI.__accountMailProfileRouteV0991 = true;
  }

  function bindGlobalEvents() {
    document.addEventListener("click", event => {
      const target = event.target.closest?.("button,a,[role='button']");
      if (!target) return;
      const route = target.dataset?.v082Route || target.dataset?.open || target.dataset?.v063Open || "";
      const title = String(target.getAttribute?.("title") || "").trim().toLowerCase();
      if (route === "mailV063" || route === "mail" || title === "mail") {
        event.preventDefault();
        event.stopImmediatePropagation();
        const drawer = id("mobileMenuV082");
        drawer?.classList.add("hidden");
        drawer?.setAttribute("aria-hidden", "true");
        document.body.classList.remove("mobile-menu-open-v082", "more-open", "drawer-open");
        openMail();
        return;
      }
      if (route === "profileV082" || route === "profile") {
        event.preventDefault();
        event.stopImmediatePropagation();
        openProfile();
      }
    }, true);
    window.CHERRIFT_LIVE_SERVICES?.onChange?.(event => {
      if (event.type === "mail" && !id("mailBugfixV0941")?.classList.contains("hidden")) {
        if (state.mailView === "detail" && state.selectedMailId) showMailDetail(state.selectedMailId);
        else showMailList({ preserveSelection: true });
      }
    });
    window.addEventListener("cherrift:languagechange", () => {
      patchSettings();
      if (!id("profileBugfixV0941")?.classList.contains("hidden")) renderProfile();
      if (!id("mailBugfixV0941")?.classList.contains("hidden")) showMailList({ preserveSelection: true });
    });
    window.addEventListener("cherrift:savechange", () => {
      if (!id("profileBugfixV0941")?.classList.contains("hidden")) renderProfile();
    });
  }

  function start() {
    if (!window.UI || !window.CherriftStorage || !id("app")) return setTimeout(start, 120);
    ensureCss();
    state.previousOpen = UI.open?.bind(UI) || null;
    ensureMailPanel();
    ensureProfilePanel();
    ensureRedeemModal();
    patchOpenRoute();
    bindGlobalEvents();
    patchVisibleRoute();
    console.info(`[CHERRIFT] Account/Mail ${VERSION} loaded.`);
  }

  window.CHERRIFT_ACCOUNT_MAIL = Object.freeze({
    version: VERSION,
    openMail,
    openProfile,
    profileTitles: () => titleCatalog().filter(titleOwned),
    patchVisibleRoute,
    renderProfile,
    showMailList,
    hide: hideCustomPanels
  });
  window.CHERRIFT_BUGFIX_V0941 = window.CHERRIFT_ACCOUNT_MAIL;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
