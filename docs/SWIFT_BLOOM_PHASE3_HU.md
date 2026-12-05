# Operation Swift Bloom Phase 3 — Instant UI & Navigation
Baseline d31e5a6129f6ed62ca72fadcc04b84837444e008; Phase 2 CI success verified.
## Changes
- PC main menu: remove intentional 130 ms pre-route timer. Invoke existing destination immediately; retain destination entrance effects and existing focus tracking. Android lobby was already synchronous.
- PC Back: remove decorative 140–160 ms pre-route delays from Skin, Gear, Profile, Settings, Player Upgrade, World, Gacha, Mail. Preserve native modal/paused-game actions, chapter parent selection, visibility and pending transaction guards. Synchronous reentrancy flags no longer call clearTimeout. Stage launch debounce and transaction protections remain.
- Economy: select native tab and reset reward before opening chests; one initial render of requested tab rather than previous tab then synthetic click then second render. Physical tab shares validated native setter. Preserve routing aliases and canonical Bag/Shop handling. Header update stays guarded. No changes to purchase/reward validation.
- Remove redundant Skin and fallback World render after base route, including fallback openWorldSelect second render. Canonical world module owns World/Chapter. Guard deferred upgrade/Arsenal decorations against route changes.
- Avoid identical economy wallet and tab class writes. Updated desktop route and direct-tab regression tests. Static scripts compile and direct setter harness passes.
## Limitations
Intentional wait removed is not measured total latency: JS, browser paint, network and assets still cost time. Remaining route interception owners are preserved; no full replacement of UI architecture or asset pipeline in this commit. No device performance claims. Verify actual warm/cold route traces on A22 and PC with ?perf=1; compare Phase 1. 

## Follow-up
- Native PC/Android skin markup, Weekly and Stat Summary reuse existing DOM only when complete generated markup is identical and the original native marker is still present. Force Android dialog reset when open or selected skin changed. This does not cache save data or bypass ownership checks.
- Desktop lobby refresh skips hidden menu; refresh on return. Economy heading is updated in the same route instead of next frame, with unchanged-text guard.
- Added markup identity/invalidation test.
