# Insights Review, distractions and reliability: working checklist

Review is integrated on the isolated verification branch after Insights History passed its three development gates. Its Visual and Functional gates pass locally; its Browser gate remains Partial pending current CI and hosted synthetic verification.

The [original Review and reliability screens](../../design/release-v1/05_Insights/Original_six_screens.png) are the visual authority; the [release board](../../design/release-v1/05_Insights/Release_board.png) is supporting context. [Current dark](../../design/insights/current/v1-review-before-20261203/review-dark.png) and [light](../../design/insights/current/v1-review-before-20261203/review-light.png) captures use synthetic records at 393 × 780 browser pixels. The current route exposes the older digest with a large blank area, lacks the reference's Review / Insights / Distractions / Next steps structure, and uses a dark digest card in light mode. These are material differences, not a pixel-perfect comparison requirement.

| Gate | Current status | Remaining evidence |
| --- | --- | --- |
| Visual implementation | Passed locally on `f8e3d43` | [Both-theme reference notes](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/insights-review-wip-20261203/docs/design/insights/current/v1-review-reliability-wip-20261203/README.md) and [authenticated local captures](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/insights-review-wip-20261203/docs/design/insights/current/v1-review-final-server-wip-20261203/README.md) preserve the compact tabs, evidence and reliability hierarchy. The two tabs without separate supplied screens follow the approved visual language. Current CI and hosted checks remain open. |
| Functional completeness | Passed locally on `f8e3d43` | Local tests cover evidence-backed findings, explicit distraction details and existing guarded History edit / delete, Plan / Goals navigation, confidence coverage and calculation / privacy / prediction disclosures. Unknown time remains unknown. Current CI and hosted checks remain open. |
| Integration and browser verification | Partial | Test actual evidence thresholds, synthetic-marker exclusion, raw time and local dates, stale / ambiguous records, read-only findings, guarded actions, empty / populated / high-volume data, navigation, both themes and reduced heights. Preserve access to existing reports. |
| Native Android | Not started | Verify actual device safe areas, touch and system navigation. |
| User acceptance | Not started | Focused review after safe deployment. |

## Known discovery

`LifeOSInsightsSuiteV94.distraction()` currently excludes `seedBatch` and some source markers but counts records marked `source: development-seed`, `isExample`, `developmentExample` or `notes: Synthetic Preview test record` as ordinary distractions. A local synthetic model probe reproduced this; no records were changed. The legacy report must not be used as reliable Review evidence until supported example markers are consistently excluded and regression-tested. The currently deployed synthetic seed contains no distraction entries, but other workspaces may contain marked examples. Do not change saved records to repair the calculation.

The separate [Review WIP `cc10344`](https://github.com/Abdialin/lifeos-personal-fresh/commit/cc10344) updates the existing example predicate to cover all supported flags / markers. Its model regression fails on the old predicate and passes on WIP, covering distraction time, lifestyle counts, plan evidence, unknown activities and unchanged source records. A both-theme browser / reload test shows the old report counted five sessions where only one was non-example, and passes with the correction. Existing distraction UI and legacy Track visual tests also pass locally. This correction is not integrated, CI-verified or deployed; no Review gate is passed.

## Coherent next batch

- [x] Inspect the original Review and data-reliability references and active legacy reports.
- [x] Capture synthetic current-state screens in both themes.
- [x] Close the preceding Live gate and then integrate / verify the prepared History subsection.
- [x] Correct example provenance on isolated WIP and test without changing records; integration, CI and deployment remain open.
- [x] Implement Review tabs and reliability presentation against the reference, using existing guarded Track / Plan / Goals workflows and real evidence.
- [ ] Verify screenshots, local regressions, GitHub workflows and the separate synthetic deployment before passing any gate.

## WIP current checkpoint — 3 December, 13:42 UTC

[Review WIP `a88abde`](https://github.com/Abdialin/lifeos-personal-fresh/commit/a88abde) is locally assessed against the supplied reference and functional requirements, but remains outside the integration branch. Both-theme model / UI tests cover actual coverage counts, marked examples, ambiguous identities, unknown time, confirmed-only deletion, next-step navigation, short viewports, reload and unrelated record preservation. The matching original-marked-seed [synthetic port `8ab7af6`](https://github.com/Abdialin/lifeos-personal-fresh/commit/8ab7af6) passed an authenticated disposable-server rehearsal; the preceding port passed synthetic isolation. [Evidence](https://github.com/Abdialin/lifeos-personal-fresh/tree/codex/insights-review-wip-20261203/docs/design/insights/current/v1-review-final-server-wip-20261203). The original Live / History assets and sample safeguards remain separate. Integrate only after History is verified; then run current CI and hosted verification. Android and user acceptance remain open.

At 14:10 UTC, [Review WIP `4aa3a1e`](https://github.com/Abdialin/lifeos-personal-fresh/commit/4aa3a1e) additionally handles failure and later recovery of optional pattern / prediction engines without hiding valid distraction records. The new model test failed before the fix and passes after it; both-theme browser checks and the matching synthetic server rehearsal passed without changing records. This remains WIP until History is verified and Review is integrated.

## Integrated checkpoint — 3 December, 14:29 UTC

The WIP was cleanly integrated as `f8e3d43` after History passed. Integrated local tests passed the evidence model, both-theme UI / coverage / failure recovery, actual Plan / Goals next-step navigation, guarded distraction editing and explicit deletion, marked-example exclusion and the 242-linked-asset check. The [direct reference comparisons](../../design/insights/current/v1-review-comparison-wip-20261203/README.md) and [current Next steps](../../design/insights/current/v1-review-next-current-wip-20261203/README.md) document differences. The matching original-marked-seed synthetic port `bcbd0df` was compared byte-for-byte for Review assets / exact HTML and server changes and passed its local authenticated rehearsal. Five current GitHub workflows are running; no hosted or native / user acceptance is claimed yet.
