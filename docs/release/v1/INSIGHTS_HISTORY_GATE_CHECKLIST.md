# Insights History and day details: working checklist

The supplied [History and Day details screens](../../design/release-v1/05_Insights/Original_six_screens.png) are illustrative visual references. The batch has been integrated on the isolated verification branch after Insights Live passed its development gates. All five current GitHub workflows and hosted synthetic verification have now passed; Android and user acceptance remain open.

| Gate | Status | Required evidence |
| --- | --- | --- |
| Visual implementation | Passed locally on `7e135fa` | [History](../../design/insights/current/v1-history-final-wip-20261203/history-comparison.png) and [day details](../../design/insights/current/v1-history-final-wip-20261203/day-comparison.png) were compared in both themes against the illustrative reference, including compact metric icons and an optional existing timer row. [Empty](../../design/insights/current/v1-history-final-wip-20261203/empty-dark.png) and [busy](../../design/insights/current/v1-history-final-wip-20261203/busy-dark.png) synthetic states were also checked. The chart leaves unknown periods blank and lists only periods with records; the reference uses example zero values. This does not establish hosted, native or user acceptance. |
| Functional completeness | Passed locally on `7e135fa` | Weekly / monthly / custom periods, transparent recorded-week averages including partial weeks, recorded / unique / overlap day details, date navigation, safe record inspection, unknown empty states and progressive disclosure passed synthetic tests. Future custom dates are explicitly excluded. Existing Live and Track History routes remain accessible. The same code is now integrated; CI and hosted verification remain outstanding. |
| Integration and browser verification | Passed | Raw recorded / unique / overlap math, explicit average denominator, overnight / paused sessions, local DST, empty / high-volume / ambiguous identities, preservation, navigation and short viewports passed local checks. All five workflows passed on `7e135fa`; authenticated synthetic deployment `1c0e74e` passed both-theme History, day details, custom ranges, empty states, short viewport, reload and unchanged browser / server records with non-GET API writes blocked. [Hosted captures](../../design/insights/current/v1-history-hosted-20261203/). Native Android and user acceptance remain separate. |
| Native Android | Not started | Actual device safe areas, touch, keyboard and gestures require device verification. |
| User acceptance | Not started | Separate focused review after safe deployment. |

## Coherent implementation batch

- [x] Build a pure read-only history model using the existing Insights and unified interval engines, local-day boundaries and original activity identities.
- [x] Distinguish recorded, unique and overlapping time; label the weekly average denominator as weeks with records, not a behavioral estimate for unlogged time.
- [x] Implement Weekly / Monthly / Custom selection, evidence-aware trend and expandable periods; show unknown for periods with no qualifying records.
- [x] Implement day details, previous / next dates and safe individual-record inspection without creating or changing records.
- [x] Capture both-theme synthetic mobile states, compare to the approved references and correct material discrepancies.
- [ ] Verify affected regressions and preserve the WIP; return immediately to prior Live CI results.

## WIP model — 3 December

A separate read-only model now groups the existing shared-engine intervals by local day and week / month. Synthetic tests pass exact recorded / unique / overlap arithmetic, paused and overnight sessions, duplicate identifiers, custom dates, unknown empty periods, the explicit weeks-with-records denominator and 23 / 25-hour clock changes. No History interface or gate is claimed yet. While Live CI is running, return to its result before proceeding with the port.

## WIP UI interruption — 3 December, 11:03 UTC

An initial History / day-details interface and mobile synthetic test are uncommitted / in progress on this isolated branch. The first browser run timed out waiting for the History heading; its cause has not yet been diagnosed. Preserve the WIP and return to the earlier Live CI failures before continuing this subsection. No new History gate is claimed.

## WIP interface follow-up — 3 December, 11:15 UTC

The first browser timeout came from deferred script order: the Live shell initialized before the History module. Lazy initialization fixes the race. A subsequent test initially expected a UK-specific date string while the browser used US ordering; the corrected assertion compares the actual locale-formatted date. Both failures are retained as history, not counted as passes. The later both-theme synthetic run passed weekly / monthly / custom ranges, unknown periods, day navigation, individual details, a 320 × 480 viewport, exact locale dates, preserved records and reload. Separate stale-identity and long-range paging checks passed. A light-mode day-arrow contrast problem visible in the first capture was corrected and the enabled arrow is checked against a 4.5:1 contrast threshold. [History comparison](../../design/insights/current/v1-history-wip-20261203/history-comparison.png) · [day comparison](../../design/insights/current/v1-history-wip-20261203/day-comparison.png) · [empty dark](../../design/insights/current/v1-history-wip-20261203/empty-dark.png) / [light](../../design/insights/current/v1-history-wip-20261203/empty-light.png). The WIP is not integrated, hosted or accepted; continue the broader regression and exact-reference review after the prior Live CI return point.

## WIP empty chart correction — 3 December, 11:18 UTC

Review of the empty-state capture exposed an arbitrary “under one second” chart scale when no records existed. The empty chart now states that no qualifying records are available and does not draw a synthetic scale; the both-theme UI regression passed. Updated [dark](../../design/insights/current/v1-history-empty-corrected-20261203/empty-dark.png) / [light](../../design/insights/current/v1-history-empty-corrected-20261203/empty-light.png) captures replace the prior empty-state assessment without deleting its historical evidence. Custom end dates beyond today are explicitly disclosed as excluded. No new gate is claimed.

## WIP local assessment — 3 December, 11:30 UTC

The completed local batch preserves the reference's History / day-details structure, with an explicit weeks-with-records denominator, unlogged-time wording and a separate active-timer row. Busy days show ten activities at a time and retain the full recorded total; [320 × 480 dark](../../design/insights/current/v1-history-final-wip-20261203/busy-dark.png) / [light](../../design/insights/current/v1-history-final-wip-20261203/busy-light.png) tests expand all 26 records. The broader Live / legacy Insights / Today and Track timer / six-section regressions passed on this worktree. A fresh authenticated disposable-server rehearsal of the exact current assets passed both themes, period selection, day details, asset delivery, reload and unchanged browser / server records with non-GET API writes blocked. [Verifier](../../../scripts/verify_synthetic_insights_history_hosted.cjs). This is a local WIP assessment only: the prior Live CI must finish, then History requires integration, its own CI and hosted verification. Native Android and user acceptance remain open.

The shared cross-section browser regression now also checks that the selected History day matches Today / Track recorded, unique and overlap totals and preserves an explicit category correction. Its first run used a broad “Work” selector that matched both an activity name and another category; the selector was made exact and the unchanged consistency assertion passed in both themes. The saved workspace remained unchanged.

A further stale-selection check now verifies the selected record's saved name, category and status as well as its identifier and day start before opening details. Both-theme synthetic tests passed duplicate identities and changes to each field without changing saved records. The prior Live full browser workflow has reported a separate Today habit-link failure; this WIP is preserved while that failure is investigated. No hosted or History acceptance claim is made.

The exact current History assets, including the stale name / category / status guard, subsequently passed the authenticated disposable-server verifier in both themes. It checks asset delivery, period selection, day details, empty state, reduced viewport, reload and unchanged synthetic browser / server records with non-GET API writes blocked. This remains a local rehearsal, not a hosted or native verification.

## Integrated checkpoint — 3 December, 13:15 UTC

The local History batch was cleanly merged as `7e135fa` after the prior Live gate passed. The integrated source passed the History model, both-theme UI, stale-selection and high-volume regressions, plus the Today / Track / Insights raw-duration and classification integration test. The backend asset check passed all 240 linked assets. An initial `unittest` discovery command selected no tests; it was corrected to run the actual standalone asset checker and is not counted as a pass. All five applicable GitHub workflows are running; hosted verification and Android / user acceptance remain open. [Live workflow tracking](../../LIVE_PROGRESS.md).

## Hosted verification — 3 December, 14:25 UTC

All five applicable workflows passed on `7e135fa`. The exact locally rehearsed port `1c0e74e` is live on the separate free synthetic service; its authenticated verifier passed in both themes, including selected History days, period ranges, empty data, reduced viewport, reload and unchanged browser / server records. System-trust health and login returned 200 and the post-deploy error-level application log query was empty. [History dark](../../design/insights/current/v1-history-hosted-20261203/history-dark.png) · [light](../../design/insights/current/v1-history-hosted-20261203/history-light.png) · [day dark](../../design/insights/current/v1-history-hosted-20261203/day-dark.png) · [light](../../design/insights/current/v1-history-hosted-20261203/day-light.png). Chromium used the managed proxy with certificate errors ignored; direct-phone TLS, native Android and user acceptance are not verified. Marked demo samples remain excluded from evidence; test data is disposable.
