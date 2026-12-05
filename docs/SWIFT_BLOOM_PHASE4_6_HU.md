# Swift Bloom – Phase 4–6 incremental optimization

Baseline 197bed521bd1812072087fb99f775f8188eb9fb9. Archive: 8 historical preview/check media files, 5120277 bytes, moved byte-for-byte to unused/. Already excluded from Pages by existing patterns; no additional runtime download reduction is claimed. Jekyll and payload checker exclude unused/. Existing references in animation notes updated. Keep active art and dynamic skin aliases until consumer audit is complete.

Phase 4: cap three preview caches at 12 most-recent entries, remove failed preview entries, resize preview canvas only on dimensions change. Retain active map tier; release inactive map cache after a successful start. Active gameplay art and skin balance untouched. No claim of measured RAM savings; combat skin asset catalogue and other caches still need audit.

Phase 5: calculate swept projectile contact time once per candidate before stable sort; stop cosmetic cap counting early without creating an intermediate array. No object-pool or spatial-index rewrite in this increment.

Phase 6: single-flight concurrent reward catalog refreshes scoped to account ID and generation; no transaction coalescing or schema changes. Supabase warning-level performance/health check returned no issues. Existing leaked-password-protection warning is separate.

Verification: regression cases added for meadow cache release and ordered tied projectile hits. Run CI, then compare phone/desktop cold/warm loads, repeated skin and map switches, and 30–60 minute combat with ?perf=1. Physical-device stress tests are not completed. No full phase completion is claimed until tests and broader audit are done.

## Second increment

- 40 original UI artwork PNGs (92165292 bytes) moved without recompression to unused/assets/ui/skins/cherry_ui_skins/; generator updated, manifest size/source digest regression added. 60 existing optimized WebP outputs remain unchanged. The excluded original PNGs reduce the estimated Pages file payload, not the amount of an individual already-WebP screen request.
- Asset cache can release declared inactive non-Base player sprites on successful new run, retaining the Base fallback, shared and callback effects, and aliased sources still in use. Legacy object cache cleanup also releases unreferenced source promises. Failed preview loads retry after a five-second cooldown instead of each redraw; failed old map requests cannot delete replacement cache entries.
- Perf JSON includes current combat object counts and approximate RGBA image-cache bytes (not measured process RAM or GPU memory). Additional regression tests cover alias-safe release and archived masters. New build cache token; game version unchanged.
- Phase 5 radius target ordering caches each candidate distance once. Phase 6 catalog coalescing has a direct concurrent-call test. CI runs general-skills tests alongside mobile/performance tests.
