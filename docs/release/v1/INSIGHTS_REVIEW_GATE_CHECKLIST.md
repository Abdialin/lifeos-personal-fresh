# Insights Review, distractions and reliability: working checklist

Read-only discovery was performed while the preceding Insights Live GitHub workflows were running. Live remains the immediate return point; History is separate WIP and must be integrated and verified before this subsection is accepted. No Review gate is passed here.

The [original Review and reliability screens](../../design/release-v1/05_Insights/Original_six_screens.png) are the visual authority; the [release board](../../design/release-v1/05_Insights/Release_board.png) is supporting context. [Current dark](../../design/insights/current/v1-review-before-20261203/review-dark.png) and [light](../../design/insights/current/v1-review-before-20261203/review-light.png) captures use synthetic records at 393 × 780 browser pixels. The current route exposes the older digest with a large blank area, lacks the reference's Review / Insights / Distractions / Next steps structure, and uses a dark digest card in light mode. These are material differences, not a pixel-perfect comparison requirement.

| Gate | Current status | Remaining evidence |
| --- | --- | --- |
| Visual implementation | Partial | Deliver the compact reference hierarchy, Review tabs and reliability view in both themes, with mobile screenshots and direct comparison. |
| Functional completeness | Partial | Provide evidence-based findings, explicitly recorded distraction review and existing edit / delete paths, actionable next steps and transparent calculation / privacy / prediction explanations. Do not assume unlogged time was a distraction. |
| Integration and browser verification | Partial | Test actual evidence thresholds, synthetic-marker exclusion, raw time and local dates, stale / ambiguous records, read-only findings, guarded actions, empty / populated / high-volume data, navigation, both themes and reduced heights. Preserve access to existing reports. |
| Native Android | Not started | Verify actual device safe areas, touch and system navigation. |
| User acceptance | Not started | Focused review after safe deployment. |

## Known discovery

`LifeOSInsightsSuiteV94.distraction()` currently excludes `seedBatch` and some source markers but counts records marked `source: development-seed`, `isExample`, `developmentExample` or `notes: Synthetic Preview test record` as ordinary distractions. A local synthetic model probe reproduced this; no records were changed. The legacy report must not be used as reliable Review evidence until supported example markers are consistently excluded and regression-tested. The currently deployed synthetic seed contains no distraction entries, but other workspaces may contain marked examples. Do not change saved records to repair the calculation.

The separate [Review WIP `cc10344`](https://github.com/Abdialin/lifeos-personal-fresh/commit/cc10344) updates the existing example predicate to cover all supported flags / markers. Its model regression fails on the old predicate and passes on WIP, covering distraction time, lifestyle counts, plan evidence, unknown activities and unchanged source records. A both-theme browser / reload test shows the old report counted five sessions where only one was non-example, and passes with the correction. Existing distraction UI and legacy Track visual tests also pass locally. This correction is not integrated, CI-verified or deployed; no Review gate is passed.

## Coherent next batch

- [x] Inspect the original Review and data-reliability references and active legacy reports.
- [x] Capture synthetic current-state screens in both themes.
- [ ] Close the preceding Live gate and then integrate / verify the prepared History subsection.
- [x] Correct example provenance on isolated WIP and test without changing records; integration, CI and deployment remain open.
- [ ] Implement Review tabs and reliability presentation against the reference, using existing guarded Track / Plan / Goals workflows and real evidence.
- [ ] Verify screenshots, local regressions, GitHub workflows and the separate synthetic deployment before passing any gate.
