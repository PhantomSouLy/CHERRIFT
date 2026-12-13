# Unused runtime assets / archive

Historical animation previews and check images. These are not published as part of the game; original Git blobs are preserved without recompression. Do not reference this directory from runtime code. Restore to the original path if needed.

- `Animation-preview-five-skins.mp4` (2199888 bytes) — originally at repository root.
- `CHERRIFT-Base-Proportions-v3-Preview.mp4` (327524 bytes) — originally at repository root.
- `CHERRIFT-Base-Walk-v2-Preview.mp4` (368556 bytes) — originally at repository root.
- `CHERRIFT-Grounded-Step-Preview.mp4` (198136 bytes) — originally at repository root.
- `CHERRIFT-Whole-Pose-Preview.mp4` (749601 bytes) — originally at repository root.
- `Sakura-Whole-Pose-Check.png` (373269 bytes) — originally at repository root.
- `Sakura-mirror-check.png` (339214 bytes) — originally at repository root.
- `Succubus-Whole-Pose-Check.png` (564089 bytes) — originally at repository root.

## Original UI artwork

The [historical PNG masters](https://github.com/PhantomSouLy/CHERRIFT/tree/7bce6611fa078abd23e570696fc402b5b3fe5f57/unused/assets/ui/skins/cherry_ui_skins) are available in Git. Extract that directory from the pinned commit when regenerating the 60 runtime WebP files with `python tools/prepare_cherry_ui_art.py --source-dir <masters-directory>`. The optimized manifest records the original SHA-256 values.

## Phase 4 follow-up

- `assets/ui/skill_icons/01_default_cherry_skill_icon.png` (2,071,567 bytes): older Base skill icon, not selected by the active canonical skill icon table. Original blob preserved. Current `cherry_default_skill_icon.png` remains active.
