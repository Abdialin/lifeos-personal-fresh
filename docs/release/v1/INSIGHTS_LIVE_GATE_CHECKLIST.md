# Insights Live and activity details: working checklist

This is preparatory discovery while Goals Improve / History CI runs. It does not claim an implementation or acceptance gate. The original [six-screen reference](../../design/release-v1/05_Insights/Original_six_screens.png) is the primary visual target; example values are illustrative. The current authenticated local synthetic baseline is [dark](../../design/insights/current/v1-baseline-0bd19d5-20261203/insights-overview-dark.png) / [light](../../design/insights/current/v1-baseline-0bd19d5-20261203/insights-overview-light.png). It retains a long legacy page, lacks the target Live / History / Review navigation and keeps dark cards in light mode.

| Gate | Status | Required evidence |
| --- | --- | --- |
| Visual implementation | Partial | Implement the compact Live header, three-section navigation, weekly summary, seven-day chart and takeaway; provide the category / activity drill-down using the reference's structure, readable mobile controls and both themes. Compare populated and empty captures directly with the supplied images. |
| Functional completeness | Partial | Connect to existing records and classification, offer working category and named-activity details / individual record actions, preserve access to existing reports and show honest unavailable / empty states. |
| Integration and browser verification | Partial | Demonstrate shared time and category definitions, realistic synthetic records, cross-section navigation, persistence and reduced viewport behavior; pass affected local and GitHub checks. |
| Native Android | Not started | Insets, keyboard, gestures and notifications require actual device verification. |
| User acceptance | Not started | Separate focused review follows a safe deployment. |

## WIP evidence — 3 December

An isolated, non-deploying WIP adds the shared-engine current-week / seven-local-day accounting model and an initial both-theme Live screen, category list and individual activity handoff. Synthetic model tests cover exact milliseconds, overlap, pauses, overnight, duplicate IDs, examples, malformed timing and 23 / 25-hour clock-change days. The first browser fixture passed populated / empty / unavailable states, category details, existing History / Review routes, live evidence refresh, record preservation and 320–412-pixel controls. [Direct visual comparison](../../design/insights/current/v1-live-wip-20261203/comparison.png) records substantial remaining differences. History still opens Track, Review uses the legacy report, activity filters / richer charts are incomplete, and an existing floating timer can obscure card content until scrolling. No subsection gate, CI, hosted or Android claim follows from this WIP.

## WIP follow-up — 3 December

The isolated WIP now adds category filters / icons, raw recorded-day counts and seven-day category bars, named-activity finished-record averages and individual-record detail handoff. The existing timer uses a sticky Insights row rather than covering the cards. Local both-theme tests passed the new screen, saved category correction, matching Today / Track raw durations and categories, overnight / pause / overlap, six-section navigation, existing Insights reports and the Today / Track timer checks. [Live](../../design/insights/current/v1-live-wip2-20261203/live-comparison.png) and [activity](../../design/insights/current/v1-live-wip2-20261203/activity-comparison.png) comparisons record remaining visual differences. History and Review still route to existing tools; broader empty / high-volume / exceptional cases, CI and hosted checks remain open. No gate is claimed.

## Exact development criteria

- [ ] Keep Today, Track, Plan and Goals intact; expose existing advanced Insights reports through an accessible secondary control rather than deleting them.
- [ ] Use local calendar boundaries and raw interval milliseconds for current-week and trailing-seven-day summaries. Distinguish total recorded, unique tracked and additional overlap; split overnight / paused segments correctly and account for local daylight-saving changes. Do not equate missing logs with zero behavior or a missed goal.
- [ ] Show a readable, labeled seven-day chart and transparent, evidence-backed takeaway. A lack of sufficient data must not produce fabricated trends, rates or recommendations.
- [ ] Provide category filters using the shared classifier and explicit corrections, with named-activity and underlying-record access; ambiguous identities and unsupported evidence must remain reviewable without destructive edits.
- [ ] Make every visible action work, retain six-section navigation and prevent content or controls being hidden by the bottom navigation at short browser heights.
- [ ] Verify empty, populated, overlapping, overnight, paused and running synthetic states in dark / light modes and at 320–412-pixel mobile widths; capture and compare screenshots against the approved reference. Native Android remains a separate gate.
- [ ] Complete local affected regressions, current GitHub workflows and isolated hosted synthetic checks before marking Browser passed.

## WIP continuity — 3 December, 10:22 UTC

The isolated WIP adds progressive disclosure for named activities and individual records, preserves keyboard focus on live refresh, and refuses detail handoff when an identifier is duplicated anywhere in the workspace, including an excluded example. Local synthetic tests passed for 91 records / 21 names in both themes at a 320 × 480 viewport, duplicate identity safety, refreshed keyboard focus, existing navigation and Today / Track / Insights duration and classification consistency. The first duplicate-ID browser fixture was rejected by the existing workspace loader and did not establish the intended scenario; the passing test injects ambiguity into a read-only in-memory fixture and verifies that saved records remain unchanged. These are WIP results, not a completed gate, hosted verification or Android verification. The existing synthetic Preview's marked examples are excluded from real analytics; an empty Insights view is possible until separate test records are created.

## WIP average and menu correction — 3 December, 10:38 UTC

Named-activity averages now use the same finished-session period evidence as Today, retain cross-category and excluded-example identifier collisions, and label clipped period portions. Unknown statuses are not assumed finished; empty saved segment collections make the evidence unavailable instead of silently inventing duration. The new model regression passes category separation, period-crossing sessions, ambiguous identities, unfinished sessions, missing shared analytics, legacy names and unchanged records. Both-theme UI, high-volume, identity and Today / Track / Insights integration regressions passed. [Dark](../../design/insights/current/v1-live-average-wip-20261203/activity-dark.png) · [light](../../design/insights/current/v1-live-average-wip-20261203/activity-light.png) synthetic captures.

The first real menu navigation check failed: existing global header organization moved the new button labeled “Settings & data” out of the Insights menu. The menu now uses “App settings” and delegates to the existing settings action; a subsequent both-theme short-viewport test passed settings / existing-report navigation and preserved records. No Insights gate, hosted verification or native Android claim follows from this isolated WIP.
