# Operation Swift Bloom Phase 2 — Core and legacy cleanup
Baseline c9d417305b0e868ab7f83d4626604def9eabc89b; Phase 1 CI success verified.
## Changes
- Shared lifecycle service in cherrift_app.js: immutable groups for post-route and post-refresh hooks; keep interception and captured function semantics intact. Migrate pure post-hooks, not route owners. UI.open assignment count 20 -> 9 in the app file (not total runtime depth).
- Remove duplicate phone home refresh: base menu calls refreshMenu, which already invokes refreshPhoneMenu.
- Gear base route renders synchronously. Eliminate redundant deferred render on open; coalesce refresh jobs and cancel on exit.
- Skip V093 legacy world renderer if canonical carousel route installed; keep fallback for standalone/early initialization.
- Coalesce V090 observer/navigation refresh and V0931 cost/star decoration with one keyed frame queue. Guard hidden routes and combat. 
- Prevent stale deferred Arsenal, Library, economy-heading jobs from writing after navigation.
- No changes to cloud saves, economy validation, combat, art or CSS. No broad deletion of active route owners or asset files.
## Limitations
Remaining route interceptors (progression, library, custom panels, Arsenal, economy aliases, canonical world/gacha etc.) must retain order pending Phase 3 and real device traces. This is partial architecture consolidation, not a fully centralized router. Timing improvements not measured. Run same Phase 1 scenarios and compare traces. CI tests cover grouping, mapping/captured function semantics, deduplication and cancellation.

## Follow-up hardening
- Settings presentation observer narrowed to its own subtree plus direct app replacement/class changes; unrelated panel descendants no longer wake it.
- Gear route and render hooks share keyed decoration; no decoration of hidden Gear/closed modal during combat.
- Shared queue respects cancellation/replacement even while flushing another job; tests exercise same-frame cancellation.
