# Sakura Elegance 2.0 — approved CHERRIFT art direction

Approved 2026-12-03: main-menu concept #2 and the matching Sakura Elegance UI asset board. This supersedes the older Cherry Crystal visual direction. The PC main menu is the first integrated route; other menus and Android keep their current styling until their own reworks.

## Canonical references

- `main-menu-approved.webp`: selected main-menu concept.
- `ui-pack-approved.png`: approved UI component board.
- `production-source.png`: ImageGen source sheet.
- `MASTER_PROMPT.txt`: canonical generation and design prompt.

## Production pack — build 112

The original 77 semantic assets in all three quality tiers (231 alpha WebP files) and the complete production manifest are installed at `assets/ui/sakura-elegance/`. The PC main-menu renderer reads the manifest and activates the matching WebP tier. The previous CSS glass fallback is retained only for an unavailable manifest. No legacy navigation or other menu functionality has been removed.

Use the manifest's paths, dimensions and nine-slice metadata for new UI. Keep all labels live and localizable; do not bake text into textures. Do not double-frame elements. Preserve the existing scenery, game data and specialized character art. Test actual browser layout after each route's migration.

The reference images and production asset files are copied byte-for-byte from the approved archive.
