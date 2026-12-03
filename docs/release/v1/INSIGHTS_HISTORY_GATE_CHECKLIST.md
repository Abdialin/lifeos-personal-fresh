# Insights History and day details: working checklist

The supplied [History and Day details screens](../../design/release-v1/05_Insights/Original_six_screens.png) are illustrative visual references. This separate WIP runs only while the prior Insights Live CI is pending; it does not postpone that gate or deployment.

| Gate | Status | Required evidence |
| --- | --- | --- |
| Visual implementation | Partial | Weekly / Monthly / Custom history, compact recorded-day / highest-day / average cards, trend and expandable periods; a compact day-details screen. Compare populated and empty mobile captures in both themes to the supplied reference. |
| Functional completeness | Partial | Use saved activity intervals and shared classification; support period controls, valid custom dates, weekly / monthly trends, period and day drill-down, day navigation and individual record actions. Missing records remain unknown. |
| Integration and browser verification | Partial | Verify raw recorded / unique / overlap math, explicit average denominator, overnight and paused sessions, local DST boundaries, empty / high-volume and ambiguous identities, preservation, navigation and reduced viewports; run affected local / GitHub and isolated hosted checks. |
| Native Android | Not started | Actual device safe areas, touch, keyboard and gestures require device verification. |
| User acceptance | Not started | Separate focused review after safe deployment. |

## Coherent implementation batch

- [ ] Build a pure read-only history model using the existing Insights and unified interval engines, local-day boundaries and original activity identities.
- [ ] Distinguish recorded, unique and overlapping time; label the weekly average denominator as weeks with records, not a behavioral estimate for unlogged time.
- [ ] Implement Weekly / Monthly / Custom selection, evidence-aware trend and expandable periods; show unknown for periods with no qualifying records.
- [ ] Implement day details, previous / next dates and safe individual-record inspection without creating or changing records.
- [ ] Capture both-theme synthetic mobile states, compare to the approved references and correct material discrepancies.
- [ ] Verify affected regressions and preserve the WIP; return immediately to prior Live CI results.

## WIP model — 3 December

A separate read-only model now groups the existing shared-engine intervals by local day and week / month. Synthetic tests pass exact recorded / unique / overlap arithmetic, paused and overnight sessions, duplicate identifiers, custom dates, unknown empty periods, the explicit weeks-with-records denominator and 23 / 25-hour clock changes. No History interface or gate is claimed yet. While Live CI is running, return to its result before proceeding with the port.

## WIP UI interruption — 3 December, 11:03 UTC

An initial History / day-details interface and mobile synthetic test are uncommitted / in progress on this isolated branch. The first browser run timed out waiting for the History heading; its cause has not yet been diagnosed. Preserve the WIP and return to the earlier Live CI failures before continuing this subsection. No new History gate is claimed.

## WIP interface follow-up — 3 December, 11:15 UTC

The first browser timeout came from deferred script order: the Live shell initialized before the History module. Lazy initialization fixes the race. A subsequent test initially expected a UK-specific date string while the browser used US ordering; the corrected assertion compares the actual locale-formatted date. Both failures are retained as history, not counted as passes. The later both-theme synthetic run passed weekly / monthly / custom ranges, unknown periods, day navigation, individual details, a 320 × 480 viewport, exact locale dates, preserved records and reload. Separate stale-identity and long-range paging checks passed. A light-mode day-arrow contrast problem visible in the first capture was corrected and the enabled arrow is checked against a 4.5:1 contrast threshold. [History comparison](../../design/insights/current/v1-history-wip-20261203/history-comparison.png) · [day comparison](../../design/insights/current/v1-history-wip-20261203/day-comparison.png) · [empty dark](../../design/insights/current/v1-history-wip-20261203/empty-dark.png) / [light](../../design/insights/current/v1-history-wip-20261203/empty-light.png). The WIP is not integrated, hosted or accepted; continue the broader regression and exact-reference review after the prior Live CI return point.

## WIP empty chart correction — 3 December, 11:18 UTC

Review of the empty-state capture exposed an arbitrary “under one second” chart scale when no records existed. The empty chart now states that no qualifying records are available and does not draw a synthetic scale; the both-theme UI regression passed. Updated [dark](../../design/insights/current/v1-history-empty-corrected-20261203/empty-dark.png) / [light](../../design/insights/current/v1-history-empty-corrected-20261203/empty-light.png) captures replace the prior empty-state assessment without deleting its historical evidence. Custom end dates beyond today are explicitly disclosed as excluded. No new gate is claimed.
