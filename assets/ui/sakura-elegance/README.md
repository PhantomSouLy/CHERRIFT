# Sakura Elegance 2.0 — CHERRIFT

The pack contains 77 UI assets, each available as a transparent WebP in `low`, `medium`, and `high` quality. Button labels and other UI text are rendered by the game.

## Desktop main menu

The desktop main menu already uses this pack for its buttons, shortcut tiles, news cards, and several icons. The [desktop menu script](../../../src/cherrift_desktop_menu.js) checks the required entries in [manifest.json](manifest.json). The [desktop menu stylesheet](../../cherrift_desktop_menu.css) selects the artwork for the current effects quality and provides CSS fallback styling if the manifest check fails.

The lobby scenery, logo, and update thumbnail come from [main-menu-quality](../main-menu-quality/). The wallet uses [currency](../currency/) icons.

## Updating the artwork

The manifest records each file's path, size, byte count, and nine-slice values where applicable. When replacing an asset, update all three quality variants and their manifest entries. Keep the edges of floral cards in proportion. Use the plain panel and its nine-slice values for layouts that need to resize in both directions.
