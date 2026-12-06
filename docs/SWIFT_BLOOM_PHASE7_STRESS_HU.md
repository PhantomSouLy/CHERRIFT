# Operation Swift Bloom – Phase 7: PC & Android Stress Test

Baseline 530aa7ba1db553f3020a433de3d34f44c2c84814. Real Chromium browser CI, isolated mocked player-api, no live database data or network requests. Desktop 1440x900, phone 390x844 and landscape 844x390 with touch, DPR 2 and 4x CPU throttle, 4 GB/device and 4 cores hints. This is NOT a Samsung A22 benchmark; headless rendering differs from real GPU/thermal/browser performance.

Scenario: cold boot, four rounds of seven native menu routes, 18 settings tab switches, three authorized fixture runs (W1, W6, W1) with real sprites, dense synthetic 64-enemy waves and replenished projectile bursts, 6-second real render sampling per run, lobby resource cleanup, repeated mail list coalescing. Reports include actual render cadence, separate rAF cadence, CPU render span, load time, median/p95 warm route delay, image-cache estimates, actual candidate counts, network requests and browser errors. Functional assertions fail CI; FPS under 30 is a diagnostic warning rather than a false hardware certification. No balance or production code change.

## Real device acceptance (manual)
1. Open the normal game with ?perf=1, use the same build on PC and Samsung A22. Keep device cool, record quality/FPS cap and browser; do not compare emulated FPS to hardware.
2. First visit then 10 repeats of Settings tabs, Gear, Skins, Gacha, Bag, Shop and Worlds. Export JSON.
3. Play W1 and a later unlocked world at Low, Medium, High; sample 10s during normal combat and large waves; export after each. Repeat 3 run-to-lobby cycles and inspect cache estimate, not actual GPU RAM.
4. Rotate portrait/landscape during lobby and gameplay; pause/resume, briefly background the tab, reconnect Wi-Fi. Do not intentionally interrupt a reward claim. Confirm no lost progress, duplicate claims, stuck loading overlay or cross-account data.
5. Targets from Phase 1: warm navigation p95 <100 ms, feedback <50 ms, A22 Low gameplay >=30 FPS; these are goals, not measured results. Record achieved values and compare with baseline where available.

GitHub Actions CHERRIFT browser stress has a manual dispatch and runs on changes to this harness/workflow. Artifacts are separate JSON reports. Local: install Playwright 1.58.2 separately, install Chromium, run node tools/browser_stress.mjs --case=pc (portrait/landscape supported). No production account is required.

Runner pinned to Ubuntu 24.04 because Playwright 1.58.2 does not support Ubuntu 26.04. The first run failed during dependency setup, before browser measurements.

Follow-up: settle desktop Settings before its first tab gesture; explicitly select Android UA and CDP screen orientation, verify Android-specific runtime, rotate in both directions without page reload, compare normal and dense combat cadence, pause/resume, fail on missing runtime assets and report per-route timing. First successful generic touch viewport run measured portrait 21.6–22.3 and landscape 22.8–24.5 rendered FPS under the synthetic heavy wave, with identical 98,844,080-byte RGBA estimate on every lobby return. These preliminary results are not physical Android measurements or proof of a performance target.
