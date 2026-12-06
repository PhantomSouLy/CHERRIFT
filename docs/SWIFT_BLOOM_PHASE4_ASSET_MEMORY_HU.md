# Operation Swift Bloom – Phase 4 follow-up (2026-12-06)

Baseline: 429a17a139376f7c4a8333b04d48dda8d1a54faa. Build 1206-swift-bloom-p4-142. This increment does not change combat balance, Supabase or sprite art.

- Bound ImageAssets to four simultaneous image requests on Android/iOS or devices reporting <=4 GB, eight otherwise. Start the timeout only when the image request starts. Exact-source aliases share one pending/decode promise. Ignore superseded/released keys and prune unreferenced sources. Queue/current/peak counts available in ?perf=1 exports.
- Remove three unconsumed gameplay splash-art cache declarations; artwork is still available to the UI.
- Replace the canonical 22-enemy eager image preload with selected-chapter pool/boss preparation through ImageAssets, plus visible unexpected-enemy lazy fallback. On missing images preserve legacy fallback and retry cooldown. Older fallback loaders remain; no claim that ALL enemy requests are deferred.
- Release canonical inactive enemy art between stages. On lobby return release map tier caches, training chunks, meadow state, foliage and legacy object drawables. Paused and result modes are not disposed. Quality change in lobby does not reload the inactive map.
- Archive one old Base skill icon (2,071,567 bytes) at original relative path under unused/. Active canonical icon and all other original art remain unchanged. No WebP conversion in this increment; active skill-icon sources and dynamically referenced legacy asset paths still need a separate conversion/reference audit.
- Added deterministic tests for bounded concurrency, shared aliases, late loads, chapter-only enemy preparation and archive location. Real-device memory and rendering improvements must be measured, not inferred from disk size.

Follow-up regression: compare pending request identity even when a released key is requested again with the same URL. Cancel unreferenced queued loads before they start. Initial CI detected a false-positive archived-path test literal; corrected without disabling reference validation.
