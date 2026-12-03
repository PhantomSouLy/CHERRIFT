# Sakura Elegance — CHERRIFT approved art direction

Approved 2026-12-03: main-menu concept #2 and the matching Sakura Elegance UI asset board. This supersedes the older Cherry Crystal visual direction, not the current runtime implementation.

The companion archive CHERRIFT_Sakura_Elegance_UI_Pack.zip contains the following files, which still need to be copied into the repository:

- `concept/sakura-elegance/main-menu-approved.webp`: selected canonical concept.
- `concept/sakura-elegance/ui-pack-approved.png`: approved UI component board.
- `concept/sakura-elegance/production-source.png`: ImageGen source sheet.
- `assets/ui/sakura-elegance/{low,medium,high}/`: 77 semantic elements per tier, 231 alpha WebP files.
- `assets/ui/sakura-elegance/manifest.json`: asset paths and per-tier sizes/nine-slice values.
- `assets/cherrift_sakura_elegance.css`: opt-in styling, not loaded by the current game.
- `preview.html`: standalone visual catalog with quality selector (preview locally; do not add to game navigation).

Copy the archive's assets and concept directories into the repository root. Do not delete the previous cherry-crystal assets or change index.html before the new menus are individually integrated and tested. The master style prompt is committed here; the reference images and asset binaries are currently in the companion ZIP, not yet in GitHub.

## Build 110: PC main menu integration

The existing desktop home renderer now uses Sakura Elegance 2.0. Legacy main button images and direct Cherry Crystal home rules are disconnected; navigation handlers, game data, and existing landscape/foreground remain. The renderer checks for the optional Sakura manifest once and selects the corresponding WebP tier when the full prepared pack is installed. While the binary pack is not in the repository, the menu deliberately uses a lightweight CSS glass fallback rather than old button textures or broken images. Copy the full `assets/ui/sakura-elegance` directory from the ZIP into the repository and push it; a reload activates the approved textures. Other desktop routes and Android keep their current UI. Browser visual verification is still required.

## Build 111: manifest bootstrap

The tracked `assets/ui/sakura-elegance/manifest.json` explicitly declares `pending-assets` with an empty asset map until the production pack is installed. It keeps runtime asset validation strict and the CSS fallback active. Replace this bootstrap manifest with the real manifest together with all corresponding WebP files; do not mark the pack ready by hand. Tests cover both the pending manifest and an offline request.
