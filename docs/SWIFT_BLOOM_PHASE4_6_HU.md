# Swift Bloom – Phase 4–6 incremental optimization

Baseline 197bed521bd1812072087fb99f775f8188eb9fb9. Archive: 8 historical preview/check media files, 5120277 bytes, moved byte-for-byte to unused/. Already excluded from Pages by existing patterns; no additional runtime download reduction is claimed. Jekyll and payload checker exclude unused/. Existing references in animation notes updated. Keep active art and dynamic skin aliases until consumer audit is complete.

Phase 4: cap three preview caches at 12 most-recent entries, remove failed preview entries, resize preview canvas only on dimensions change. Retain active map tier; release inactive map cache after a successful start. Active gameplay art and skin balance untouched. No claim of measured RAM savings; combat skin asset catalogue and other caches still need audit.

Phase 5: calculate swept projectile contact time once per candidate before stable sort; stop cosmetic cap counting early without creating an intermediate array. No object-pool or spatial-index rewrite in this increment.

Phase 6: single-flight concurrent reward catalog refreshes scoped to account ID and generation; no transaction coalescing or schema changes. Supabase warning-level performance/health check returned no issues. Existing leaked-password-protection warning is separate.

Verification: regression cases added for meadow cache release and ordered tied projectile hits. Run CI, then compare phone/desktop cold/warm loads, repeated skin and map switches, and 30–60 minute combat with ?perf=1. Physical-device stress tests are not completed. No full phase completion is claimed until tests and broader audit are done.
