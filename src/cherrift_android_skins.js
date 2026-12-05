(() => {
  "use strict";

  if (!window.CHERRIFT_LAYOUT?.isAndroid && !document.documentElement.classList.contains("android-lobby-device")) return;

  const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const rarityOrder = ["uncommon", "common", "rare", "epic", "legendary", "mythical", "unique", "extreme"];
  const rarity = skin => String(skin.rarity || "Common").trim();
  const rarityKey = skin => rarity(skin).toLowerCase();
  const coverSkins = ["cherry_default", "sport_cherry", "school_uniform_cherry",
    "fairy_cherry", "warrior_cherry", "ninja_cherry"];
  const galleryAssets = ["stage", "banner", "portrait", "details-button", "rarity", "back", "expand"];
  const scrollAssets = ["scroll-arrow-up", "scroll-arrow-down", "scroll-track", "scroll-thumb"];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let focusOnRender = false;

  function applyQuality(panel) {
    const saved = window.UI?.save?.settings?.effectQuality;
    const quality = ["low", "medium", "high"].includes(saved) ? saved : "high";
    if (panel.dataset.albumQuality === quality) return quality;
    panel.dataset.albumQuality = quality;
    const setArt = (name, path) => panel.style.setProperty(`--${name}`, `url("${new URL(path, document.baseURI).href}")`);
    for (const asset of galleryAssets) {
      setArt(`gallery-${asset}`, `assets/ui/cherry-gallery/${quality}/${asset}.webp`);
    }
    for (const asset of scrollAssets) {
      setArt(`gallery-${asset}`, `assets/ui/amethyst/${quality}/${asset}.webp`);
    }
    setArt("gallery-equip", `assets/ui/android-lobby/${quality}/play.webp`);
    return quality;
  }

  function animatePortrait(portrait, previous, quality) {
    if (!portrait?.animate || reducedMotion.matches) return;
    if (previous?.complete && previous.naturalWidth && previous.src !== portrait.src) {
      previous.classList.add("android-skin-art-previous");
      previous.removeAttribute("srcset");
      previous.alt = "";
      previous.setAttribute("aria-hidden", "true");
      portrait.before(previous);
      portrait.style.opacity = "0";
    }
    const duration = quality === "low" ? 160 : 290;
    const reveal = () => {
      if (!portrait.isConnected) return;
      portrait.style.removeProperty("opacity");
      const transition = portrait.animate(
        [{opacity: 0, translate: "0 6px"}, {opacity: 1, translate: "0 0"}],
        {duration, easing: "ease-out"}
      );
      if (previous?.isConnected) transition.finished.then(() => previous.remove(), () => previous.remove());
    };
    if (portrait.decode) portrait.decode().then(reveal, reveal);
    else reveal();
  }

  function bindParallax(hero, quality) {
    if (quality === "low") return;
    const depth = quality === "high" ? 8 : 4;
    hero.addEventListener("pointermove", event => {
      if (reducedMotion.matches || event.target.closest("button")) return;
      const rect = hero.getBoundingClientRect();
      hero.style.setProperty("--gallery-x", `${((event.clientX - rect.left) / rect.width - .5) * depth}px`);
      hero.style.setProperty("--gallery-y", `${((event.clientY - rect.top) / rect.height - .5) * depth}px`);
    }, {passive: true});

    const reset = () => {
      hero.style.removeProperty("--gallery-x");
      hero.style.removeProperty("--gallery-y");
    };
    for (const event of ["pointerleave", "pointercancel", "pointerup"]) {
      hero.addEventListener(event, reset, {passive: true});
    }
  }

  function syncScrollbar(list) {
    const viewport = list.querySelector(".android-skin-list-scroll");
    const rail = list.querySelector(".android-skin-scrollbar");
    const grip = rail.querySelector("input");
    rail.classList.toggle("android-skin-scrollbar-idle", viewport.scrollHeight <= viewport.clientHeight);
    const max = viewport.scrollHeight - viewport.clientHeight;
    const top = Math.round(viewport.scrollTop);
    if (grip.max !== String(max)) grip.max = max;
    if (grip.value !== String(top)) grip.value = top;
    grip.disabled = max <= 0;
    rail.querySelector('[data-album-scroll="-1"]').disabled = top <= 0;
    rail.querySelector('[data-album-scroll="1"]').disabled = top >= max;
  }

  function render(panel, model) {
    const {skin, entries, equippedId, unlocked, seen, name, translated, t, meta, config, skillIcon} = model;
    const language = window.UI?.save?.settings?.language || document.documentElement.lang;
    const copy = (hu, en) => language === "en" ? en : hu;
    const wasOpen = panel.classList.contains("android-skin-album");
    const scrollTop = wasOpen ? panel.scrollTop : 0;
    const covers = coverSkins.map(id => entries.find(entry => entry.id === id)).filter(Boolean);
    const album = [...covers, ...entries.filter(entry => !covers.includes(entry))];
    const page = Math.floor(Math.max(0, album.indexOf(skin)) / 6) * 6;
    const start = Math.min(page, Math.max(0, album.length - 6));
    const selectedName = name(skin);
    const assetsFor = entry => window.CHERRIFT_SKIN_UI?.assetsForSkin?.(entry);
    const art = assetsFor(skin)?.splash || skin.splash;
    const isBase = skin.id === "cherry_default";
    const cutout = isBase ? "assets/ui/skins/base-cherry-panorama-pc.webp" : "";
    const element = window.CHERRIFT_SKIN_UI?.skinElement?.(skin);
    const weapon = translated(skin, "weapon", skin.weapon || copy("Fegyver", "Weapon"));
    const skill = translated(skin, "skill", skin.skill || "Skill");
    const equipped = equippedId === skin.id;
    const canEquip = unlocked(skin.id) && !equipped;
    const closeLabel = esc(t("common.close"));
    const rarityOptions = new Map(entries.map(entry => [rarityKey(entry), rarity(entry)]));
    const rank = key => rarityOrder.includes(key) ? rarityOrder.indexOf(key) : rarityOrder.length;

    function tile(entry, compact = false) {
      const assets = assetsFor(entry);
      const image = compact
        ? assets?.icon || entry.icon || entry.thumbnail
        : assets?.thumbnail || entry.thumbnail || assets?.icon || entry.icon;
      const owned = unlocked(entry.id);
      const isEquipped = equippedId === entry.id;
      const isNew = owned && !isEquipped && !seen.has(entry.id);
      const active = skin.id === entry.id;
      const label = [name(entry), rarity(entry), isEquipped ? t("common.equipped") : owned ? "" : t("common.locked")]
        .filter(Boolean).join(" · ");
      return `<button type="button" class="android-skin-card${active ? " active" : ""}"
        data-v093-skin="${esc(entry.id)}" data-rarity="${esc(rarityKey(entry))}"
        aria-label="${esc(label)}" aria-pressed="${active}">
        ${image ? `<img src="${esc(image)}" alt="" loading="lazy" decoding="async" draggable="false">` : ""}
        <span class="android-skin-card-name">${esc(name(entry))}</span>
        ${compact ? `<small>${esc(rarity(entry))}</small>` : ""}
        ${isEquipped ? '<i class="android-skin-card-state" aria-hidden="true">✓</i>'
          : !owned ? '<i class="android-skin-card-state" aria-hidden="true">🔒</i>'
            : isNew ? `<i class="android-skin-card-state android-skin-new">${esc(t("common.new"))}</i>` : ""}
      </button>`;
    }

    function dialog(kind, title, content) {
      return `<dialog class="android-skin-dialog android-skin-dialog-${kind}" data-android-skin-dialog="${kind}"
        aria-labelledby="androidSkinTitle-${kind}">
        <header><h2 id="androidSkinTitle-${kind}">${esc(title)}</h2>
          <form method="dialog"><button type="submit" aria-label="${closeLabel}">×</button></form>
        </header>
        ${content}
      </dialog>`;
    }

    const rarityLabel = copy("Ritkaság", "Rarity");
    const list = dialog("list", "Skin List", `
      <label class="android-skin-filter"><span>${esc(rarityLabel)}</span>
        <select data-android-skin-filter>
          <option value="">${esc(copy("Összes", "All"))}</option>
          ${[...rarityOptions].sort(([a], [b]) => rank(a) - rank(b)).map(([key, label]) =>
            `<option value="${esc(key)}">${esc(label)}</option>`).join("")}
        </select>
      </label>
      <div class="android-skin-list-body">
        <div class="android-skin-list-scroll">
          <div class="android-skin-grid">${entries.map(entry => tile(entry, true)).join("")}</div>
        </div>
        <div class="android-skin-scrollbar android-skin-scrollbar-idle">
          <button type="button" class="android-skin-scroll-up" data-album-scroll="-1" aria-label="${esc(copy("Görgetés fel", "Scroll up"))}"></button>
          <input type="range" min="0" max="0" step="1" value="0" data-album-grip
            aria-label="${esc(copy("Skinlista görgetése", "Scroll skin list"))}">
          <button type="button" class="android-skin-scroll-down" data-album-scroll="1" aria-label="${esc(copy("Görgetés le", "Scroll down"))}"></button>
        </div>
      </div>`);

    const weaponDescription = translated(skin, "weaponDesc", skin.weaponDescription ||
      (config.attackType === "melee" ? copy("Közelharci támadás.", "Melee attack.") : copy("Távolsági támadás.", "Ranged attack.")));
    const passive = translated(skin, "passive", skin.passiveDescription ||
      skin.passive?.description || (typeof skin.passive === "string" ? skin.passive : ""));
    const weaponDetail = dialog("weapon", weapon, `<article><p>${esc(weaponDescription)}</p></article>`);
    const skillDetail = dialog("skill", skill, `<article>
      ${skillIcon ? `<img class="android-skin-detail-icon" src="${esc(skillIcon)}" alt="">` : ""}
      <p>${esc(translated(skin, "skillDesc", skin.desc || "—"))}</p>
      ${passive ? `<h3>${esc(t("skin.passive"))}</h3><p>${esc(passive)}</p>` : ""}
      <dl>${[
        [t("skin.cooldown"), `${meta.cooldown}s`], [t("skin.damage"), meta.amount],
        [t("skin.range"), meta.range], [t("skin.type"), meta.type]
      ].map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>
    </article>`);
    const artDetail = art ? dialog("art", selectedName, `<img src="${esc(art)}" alt="${esc(selectedName)}" loading="lazy">`) : "";
    const elementDetail = element ? dialog("element", element.name,
      `<article><img class="android-skin-detail-icon" src="${esc(element.icon)}" alt=""><p>Elemental Resonance</p></article>`) : "";

    panel.classList.add("android-skin-album");
    panel.dataset.i18nIgnore = "true";
    const quality = applyQuality(panel);
    const changedSkin = panel.dataset.gallerySkin !== skin.id;
    const previousArt = changedSkin ? panel.querySelector(".android-skin-art:not(.android-skin-art-previous)")?.cloneNode() : null;
    panel.dataset.gallerySkin = skin.id;
    const iconPath = icon => `assets/ui/cherry-gallery/${quality}/${icon}.webp`;
    const gallerySkillIcon = isBase ? iconPath("dash") : skillIcon;
    const galleryWeaponIcon = isBase ? iconPath("orb") : skin.weaponIcon || `assets/ui/android-lobby/${quality}/gear.webp`;
    const markup = `
      <div class="android-skin-layout">
        <header class="android-skin-header">
          <button type="button" data-v093-back aria-label="${esc(copy("Vissza", "Back"))}"></button>
          <h2>Cherry</h2>
        </header>
        <section class="android-skin-hero" data-rarity="${esc(rarityKey(skin))}">
          <div class="android-skin-stage" aria-hidden="true"></div>
          ${art ? `<img class="android-skin-art${cutout ? " android-skin-cutout" : ""}" src="${esc(cutout || art)}" alt="${esc(selectedName)}" decoding="async" draggable="false">
            <button type="button" class="android-skin-expand" data-album-open="art" aria-label="${esc(copy("Teljes kép", "Full artwork"))}"></button>` : ""}
          <div class="android-skin-caption">
            <h3>${esc(selectedName)}</h3>
            <span>${esc(rarity(skin))}</span>
          </div>
          ${element ? `<button type="button" class="android-skin-element" data-album-open="element" aria-label="Elemental Resonance: ${esc(element.name)}"><img src="${esc(element.icon)}" alt=""></button>` : ""}
        </section>
        <button type="button" class="android-skin-list-button" data-album-open="list">Skin List</button>
        <section class="android-skin-book" aria-label="${esc(copy("Skin album", "Skin album"))}">
          <div class="android-skin-grid">${album.slice(start, start + 6).map(entry => tile(entry)).join("")}</div>
        </section>
        <div class="android-skin-actions">
          <button type="button" data-album-open="weapon" aria-label="${esc(copy("Fegyver", "Weapon"))}: ${esc(weapon)}">
            <img src="${esc(galleryWeaponIcon)}" alt=""><b>${esc(weapon)}</b>
          </button>
          <button type="button" data-album-open="skill" aria-label="${esc(t("skin.skill"))}: ${esc(skill)}">
            ${gallerySkillIcon ? `<img src="${esc(gallerySkillIcon)}" alt="">` : ""}
            <b>${esc(skill)}</b>
          </button>
        </div>
        <button type="button" class="android-skin-equip" data-v093-equip ${canEquip ? "" : "disabled"}>
          ${esc(equipped ? t("common.equipped") : canEquip ? t("common.equip") : t("common.locked"))}
        </button>
        ${unlocked(skin.id) ? "" : `<p class="android-skin-lock-hint">${esc(t("skin.lockedHint"))}</p>`}
      </div>
      ${list}${weaponDetail}${skillDetail}${artDetail}${elementDetail}`;
    const lifecycle=window.CHERRIFT_UI_LIFECYCLE;
    const force=changedSkin || !!panel.querySelector("dialog[open]");
    const changed=lifecycle?.replaceMarkup ? lifecycle.replaceMarkup(panel,markup,".android-skin-layout",force) : (panel.innerHTML=markup,true);

    const hero = panel.querySelector(".android-skin-hero");
    if (!changed) {
      if (focusOnRender) {
        focusOnRender=false;
        panel.querySelector(".android-skin-book .active")?.focus({preventScroll:true});
      }
      return;
    }
    if (changedSkin) animatePortrait(hero.querySelector(".android-skin-art"), previousArt, quality);
    bindParallax(hero, quality);
    panel.scrollTop = scrollTop;
    if (focusOnRender) {
      focusOnRender = false;
      panel.querySelector(".android-skin-book .active")?.focus({preventScroll: true});
    }
  }

  document.addEventListener("click", event => {
    const selection = event.target.closest("#skins .android-skin-card");
    if (selection) {
      focusOnRender = true;
      return;
    }
    const arrow = event.target.closest("#skins [data-album-scroll]");
    if (arrow) {
      const viewport = arrow.closest("dialog").querySelector(".android-skin-list-scroll");
      viewport.scrollBy(0, Math.round(viewport.clientHeight * .65) * Number(arrow.dataset.albumScroll));
      return;
    }
    const button = event.target.closest("#skins [data-album-open]");
    if (!button) return;
    const panel = button.closest("#skins");
    const dialog = panel.querySelector(`dialog[data-android-skin-dialog="${button.dataset.albumOpen}"]`);
    if (!dialog || dialog.open) return;
    dialog.showModal();
    if (button.dataset.albumOpen === "list") syncScrollbar(dialog);
  }, true);

  document.addEventListener("scroll", event => {
    if (event.target.matches?.("#skins .android-skin-list-scroll")) syncScrollbar(event.target.closest("dialog"));
  }, {capture: true, passive: true});

  document.addEventListener("input", event => {
    const grip = event.target.closest("#skins [data-album-grip]");
    if (grip) grip.closest("dialog").querySelector(".android-skin-list-scroll").scrollTop = Number(grip.value);
  });

  window.addEventListener("resize", () => {
    const list = document.querySelector("#skins .android-skin-dialog-list[open]");
    if (list) syncScrollbar(list);
  });

  document.addEventListener("change", event => {
    const filter = event.target.closest("#skins [data-android-skin-filter]");
    if (!filter) return;
    const list = filter.closest("dialog");
    for (const card of list.querySelectorAll(".android-skin-card")) {
      card.hidden = filter.value !== "" && card.dataset.rarity !== filter.value;
    }
    list.querySelector(".android-skin-list-scroll").scrollTop = 0;
    syncScrollbar(list);
  });

  window.CHERRIFT_ANDROID_SKINS = Object.freeze({render});
})();
