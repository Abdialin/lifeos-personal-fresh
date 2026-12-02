# Track History, review and activity details: development-gate checklist

Started 2026-12-02 while the committed Focus batch’s CI ran. Its [focused](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46813763343) and [full browser](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46813763353) workflows have passed; Focus Browser is Passed. Keep the existing Track Concept A navigation, historical records, accounting and recovery mechanisms.

At 05:35 UTC the focused Focus workflow has passed and the full workflow is still running. A new synthetic test reproduced the History filter obstruction; the local in-flow timer correction passed selected touch / theme / responsive checks before a follow-up spacing change. An affected regression batch is running. The timer, spacing and screenshots are uncommitted and no History gate has passed yet.

At 05:43 UTC a new synthetic test confirmed that a recovery-blocked workspace was incorrectly shown as zero History / Review activity despite the global warning. An uncommitted correction withholds totals, detail actions and misleading empty states until data can be verified; its synthetic duplicate-ID and uncertain-save tests passed in both themes and confirmed saved bytes persist through reload. Existing recovery export is retained. The timer and recovery correction subsequently passed the affected consolidated local regressions and source review at 05:50 UTC; they still require commit and their own CI. No History gate has passed.

At 06:07 UTC the [full GitHub workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46820147775) failed an unchanged past-save recovery test: the guard hid a valid divergent recovery copy after reload. A local follow-up shows a clearly provisional read-only copy while retaining both originals; its new recovery-copy test passed, and the original failed test is running. A light-theme empty-state defect was also reproduced and corrected locally. Neither correction is committed or fully verified.

## Visual implementation — Partial

- [ ] Compare the supplied [Activity History](../../design/release-v1/02_Track/Activity_history.png), [Activity Details](../../design/release-v1/02_Track/Activity_details.png) and [Track section board](../../design/release-v1/02_Track/Full_section_board.png) against fresh synthetic populated / empty browser captures in both themes, widths 360/393/412 and reduced heights. Preserve the approved month → week → day hierarchy and document material differences; do not fabricate the reference's illustrative target, scores or percentages.
- [x] The existing live timer now has a sticky in-flow row in History and Review rather than covering filters. Local synthetic touch / scrolling / geometry checks cover running, paused and empty states, both themes and 320–412-pixel widths: History [dark](../../design/track/current/v1-history-timer-history-dark.png) / [light](../../design/track/current/v1-history-timer-history-light.png), Review [dark](../../design/track/current/v1-history-timer-review-dark.png) / [light](../../design/track/current/v1-history-timer-review-light.png). Browser-only bottom spacing is reduced; native WebView padding and device verification remain separate.
- [ ] Review density, chart labels, filtering, categories, individual activity rows and expandable day/week/month controls. Details and edit/delete controls must remain reachable and show original information without truncating essential content.

## Functional completeness — Partial

- [x] Current synthetic `track-calendar-periods.cjs` passed calendar and custom periods, category charts, overnight day portions, a year boundary and a DST change. `track-record-details.cjs` passed original segments, precise durations, pause/overlap details, edit consent, stale protection and persistence. These focused passes are not a complete subsection acceptance.
- [ ] Verify finished / paused / overnight / concurrent sessions, exact raw-duration aggregation, category corrections, detail/edit/delete, current and historical dates, search, sorting, filters, group expansion and reload. Ensure no browsing action changes historical records.
- [ ] Complete identity and classification review before displaying a definite activity, category or count; do not combine distinct records or choose an arbitrary matching source. A reproduced blocked-recovery case now shows History and Review as unavailable, with no fabricated empty totals or edits: [dark](../../design/track/current/v1-history-recovery-dark.png) / [light](../../design/track/current/v1-history-recovery-light.png). Local tests verify retained original bytes, recovery export, reload, an uncertain save becoming visible while the view is open, and unavailable/throwing readers. The reference tag filter and plan coverage still need a supported model and definition; do not invent tags, infer plan completion from untracked time or fabricate percentages.
- [ ] Verify Review's displayed evidence and History handoffs in the same themes, periods and data states. Keep unlogged time separate from distraction and preserve existing recovery / export behavior.

## Integration and browser verification — Partial

- [ ] Local affected tests passed for the History timer and recovery regressions, calendar periods, record details, uncertain checkpoints, activity identity, reviewed recovery merge, Track inline/live timers, six-section responsive navigation, navigation contrast and Today inline timer redraw. Static asset routes, JS syntax, workflow YAML and patch whitespace also passed. The batch still needs its committed GitHub CI and broader remaining subsection verification; do not infer native Android results.
- [x] The local batch was ported to the separate disposable synthetic Preview and [hosted checks passed](SYNTHETIC_HOSTED_VERIFICATION.md), with browser/server data unchanged. The hosted recovery state was simulated; this browser evidence does not establish Android or user acceptance. The broader History Browser gate and its remaining criteria stay Partial.

## Separate release gates

- [ ] Physical Android navigation / safe area, keyboard, touch and background behavior.
- [ ] User acceptance.
