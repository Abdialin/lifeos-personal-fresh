# Synthetic long-history browser investigation — 5 December 2026

This work uses network-intercepted synthetic records in local Chromium only. It does not inspect a personal account or establish Android, Neon-hosted, or real-device performance.

A five-year fixture has 14,602 recorded sessions (including running and paused examples), 3,650 planned commitments, 3,650 meals, 608 workouts, 1,825 habit checks and 10 goals. It includes overlaps and local daylight-saving transitions. Before the candidate changes, a browser run crashed while loading. An initial partial optimization loaded the fixture in about 89 seconds and crashed on reload. Profiling identified an advanced planning list repeatedly cloning the entire workspace once per commitment.

The candidate reads one consistent workspace snapshot for that list, avoids constructing hidden Track history solely to read it, indexes relationship identities, and defers the hidden relationship editor's option list. For large Track histories it displays twelve months per page; totals and the chart continue to include all matching records. Earlier and later months remain reachable and searches reset the page. These are uncommitted candidate changes until the checkpoint and exact-commit workflows say otherwise.

On one local Chromium run after these changes, startup took 6.7 seconds, traversal of the full-history chart and month pages 10.3 seconds, manual gap saving 4.1 seconds and reload 5.7 seconds. The test confirmed the first and last synthetic activities, all original sessions, plans, meals, workouts, habits and goals survived, and exactly one new synthetic activity was saved. Timing is a single local observation, not a performance guarantee.

Immediately after reload, Chromium reported approximately 336 MB of V8 used heap and 124 MB of embedder heap. After an explicit test-only garbage collection it reported approximately 50 MB and 44 MB respectively; this does not prove that a mobile browser or Android WebView will collect at the same time. The pre-collection DOM counter included detached documents. Physical-device memory and long-term stability remain unverified.

The compact synthetic local checkpoint occupied 4,785,331 characters, close to common browser local-storage limits. This is not a suitable long-term personal-data storage guarantee. Account-isolated durable storage, storage-pressure handling, independent private backup, actual Neon-backed full-account use and recovery remain open. No personal data or production service was changed.

The regression tests are `tests/six-section-long-history.cjs`, `tests/track-history-pagination.cjs` and `tests/relationships-lazy-history.cjs`. Existing Track History, overnight, daylight-saving, relationship, stale-write and recovery tests remain required. Preserve original failed logs; do not treat this report as a release acceptance.
