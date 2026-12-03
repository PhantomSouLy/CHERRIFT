# CHERRIFT Legacy Cleanup & Optimization — 2026-12-03

## Scope and implementation

Base: `08ccef3eaa70c86e7ab8192cbb86652a544ecec3`. Build: `1203-legacy-cleanup-106`.

- Remove the embedded pre-standalone Auth implementation. The standalone Auth owns Supabase client, session, storage and account UI.
- Remove the obsolete v052/v053 Upgrade interface, v060 preview and its unused styles and click handlers; retain progression calculations, migration and the current Skill Tree.
- Retire the obsolete rarity filter and its observer/recreation and CSS paths. Bulk selection updates the selection set in one pass rather than dispatching one synthetic click per item.
- Keep currency, drawer, Gear inventory, economy and account panel nodes stable when their input is unchanged.
- Avoid redundant localStorage writes, route persistence, repeated version refresh wrappers and hidden canvas work.
- Narrow legacy touch fallback and DOM observers; batch shell refreshes; skip no-op mutations.
- Remove the stale fixed mobile energy value; the energy module owns its display.
- Unify asset query versions with the manifest.
- Keep matching Gear slot handlers synchronized with the current save object even when data is identical.
- Regression assertions cover stable wallet/drawer DOM and absence of retired UI.

## Repository assets

Initial recursive audit: 5,826 tracked files, 5,360 under assets, 5,162 media files. 74 exact duplicate blob groups (88 additional paths, approximately 6.7 MB logical file size). Identical content is not proof of an unused path: skin aliases, dynamically composed paths and source/export assets can still be required. They are retained until their consumers are established; Git already deduplicates identical blobs.

Four historical patch/backup files are removed from the current tree. Git history retains them, so this is not a history rewrite.

## Safety and verification

No changes to Supabase schema/RLS, account data, combat balancing, or migration semantics are intended. Existing versioned internal IDs and compatible gameplay hooks are not automatically obsolete; a full architectural rewrite would require individual subsystem migration and behavior verification. The existing CI source validation and desktop/phone/auth smoke matrix plus the new regressions must pass before production merge. CI is not a physical-device performance benchmark. Real Android interaction latency, GPU load and memory should be profiled separately.
