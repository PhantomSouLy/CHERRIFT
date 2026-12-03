# Sakura Elegance 2.0 — CHERRIFT

77 semantic assets × 3 quality tiers, all individual alpha WebP. Generated raster bases are cut from the production source. Resizable panels are derived from the plain base; precise icon symbols and dividers are vector-drawn overlays on matching ImageGen bases. No text is baked into the assets.

## Install
Copy the `assets/` and `concept/` directories into the repository root. This is additive: no existing file is replaced, and `index.html` is not modified. To preview, open `preview.html` at the package root.

## Integrate
Load `assets/cherrift_sakura_elegance.css` after the old UI CSS in a future integration commit; opt in per element via `.se-button`, `.se-art`, `.se-panel`, `.se-popup`, `.se-tab`, `.se-scroll`, `.se-range`. Set `document.documentElement.dataset.sakuraQuality` to the current effectQuality (`low`, `medium`, `high`) on startup and actual quality changes. Example: `<button class="se-button se-art" style="--se-art:var(--se-button-long-blossom)">CHERRY</button>`. Use `aria-label` on icon-only buttons.

`manifest.json` lists exact paths, sizes, byte counts and per-tier nine-slice values. `contain` preserves ornament shapes, `stretch-x/y` is appropriate for matching aspect ratios, `fixed-aspect` requires original proportions, `nine-slice` preserves corners. Do not stretch floral cards to extreme proportions; use the plain nine-slice panel for arbitrary window sizes. Use native dialogs, actual scrollbar behavior and real buttons. The popup shell has no baked controls. Preserve existing skill rarity artwork, currency icons, player portraits and scenery.

The pack is opt-in and not yet visually tested inside CHERRIFT.
