# Hosted synthetic Preview: six-section browser smoke evidence

Captured on 2026-12-06 against the separate synthetic Render deployment of application commit `5eee3f88b5a038c4a5e54eebd91a2745b7f30e0a`. The service is disposable and must not be used for personal records. These screenshots contain only the Preview's automatically generated demonstration data.

Playwright Chromium signed into the hosted application, opened all six primary sections at 393×780 and 320×480 in both themes, and checked the selected section, visible content, horizontal overflow, six navigation hit targets and 44-pixel minimum button dimensions. Browsing did not change the local synthetic workspace, and no browser page errors were observed. Images are named by section, theme and viewport; `dashboard` is Today, `schedule` is Plan and `analytics` is Insights.

This is a navigation smoke check, not a full subsection visual comparison, native Android test, secure personal backend verification or final release acceptance. In the seeded demonstration, Insights, Goals and Plan intentionally exclude records explicitly marked as development examples; consequently their charts can be empty even while Today and Track show those sample activities. This evidence does not establish cross-section statistics for ordinary user-entered records.

## Browser-local cross-section check

In a fresh authenticated Chromium context, the hosted application created one one-hour, explicitly University-classified activity through Track's manual past-entry form. The save confirmation appeared, the prior synthetic records remained unchanged, and the entry survived a reload. Today contained the exact one-hour interval and category, Track History listed it, Plan showed one hour recorded for that day, Goals showed 1 of 8 study hours, and Insights showed one hour recorded and unique with no overlap. The `*-manual.png` screenshots show the synthetic-only result. The test intercepted and blocked `/api/state`, so no server workspace was changed and this does not verify synchronization or server persistence.

## Existing empty and populated navigation regression

The existing `scripts/verify_synthetic_six_sections_hosted.cjs` was also run against this deployment from a temporary copy with only its pinned synthetic hostname changed to the exact authorized service and TLS certificate verification enabled. Empty and populated synthetic data, both themes, and 393×780 / 320×480 passed. The original origin restriction remained pinned to the single synthetic service; non-GET API writes were blocked. The script checked the synthetic server state before and after navigation and compared served source hashes. `six-*.png` files are its populated 393×780 screenshots; empty states were tested but this script does not retain their screenshots. No credentials were written to the repository or evidence.
