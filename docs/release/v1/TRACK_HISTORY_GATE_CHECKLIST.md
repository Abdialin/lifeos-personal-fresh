# Track History, review and activity details: development-gate checklist

Started 2026-12-02 while the committed Focus batch’s CI ran. Its [focused](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46813763343) and [full browser](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46813763353) workflows have passed; Focus Browser is Passed. Keep the existing Track Concept A navigation, historical records, accounting and recovery mechanisms.

At 05:35 UTC the focused Focus workflow has passed and the full workflow is still running. A new synthetic test reproduced the History filter obstruction; the local in-flow timer correction passed selected touch / theme / responsive checks before a follow-up spacing change. An affected regression batch is running. The timer, spacing and screenshots are uncommitted and no History gate has passed yet.

At 05:43 UTC a new synthetic test confirmed that a recovery-blocked workspace was incorrectly shown as zero History / Review activity despite the global warning. An uncommitted correction withholds totals, detail actions and misleading empty states until data can be verified; its synthetic duplicate-ID and uncertain-save tests passed in both themes and confirmed saved bytes persist through reload. Existing recovery export is retained. The timer, recovery correction and screenshots still require consolidated regressions, review, commit and CI; no History gate has passed.

## Visual implementation — Partial

- [ ] Compare the supplied [Activity History](../../design/release-v1/02_Track/Activity_history.png), [Activity Details](../../design/release-v1/02_Track/Activity_details.png) and [Track section board](../../design/release-v1/02_Track/Full_section_board.png) against fresh synthetic populated / empty browser captures in both themes, widths 360/393/412 and reduced heights. Preserve the approved month → week → day hierarchy and document material differences; do not fabricate the reference's illustrative target, scores or percentages.
- [ ] Correct a fresh 393 × 780 reproduction in which the floating live-timer pill covers History filters and part of Review while an activity is running. Keep a reachable live timer and ensure it does not obscure controls; check navigation, scrolling, short viewports, both themes and running / paused / empty states. The screenshot is browser evidence, not native inset verification.
- [ ] Review density, chart labels, filtering, categories, individual activity rows and expandable day/week/month controls. Details and edit/delete controls must remain reachable and show original information without truncating essential content.

## Functional completeness — Partial

- [x] Current synthetic `track-calendar-periods.cjs` passed calendar and custom periods, category charts, overnight day portions, a year boundary and a DST change. `track-record-details.cjs` passed original segments, precise durations, pause/overlap details, edit consent, stale protection and persistence. These focused passes are not a complete subsection acceptance.
- [ ] Verify finished / paused / overnight / concurrent sessions, exact raw-duration aggregation, category corrections, detail/edit/delete, current and historical dates, search, sorting, filters, group expansion and reload. Ensure no browsing action changes historical records.
- [ ] Investigate identity ambiguity and missing classification sources before displaying a definite activity, category or count; do not combine distinct records or choose an arbitrary matching source. Determine whether reference tag filtering and plan coverage have supported user data / definitions. Do not invent tags, infer plan completion from untracked time or fabricate percentages.
- [ ] Verify Review's displayed evidence and History handoffs in the same themes, periods and data states. Keep unlogged time separate from distraction and preserve existing recovery / export behavior.

## Integration and browser verification — Partial

- [ ] Add focused regression coverage for any reproduced defects, including the live-timer obstruction and relevant safety cases. Test keyboard / touch, populated and empty states, filters, history-to-details / Today / Review handoffs, six-section navigation, storage and reload. Run consolidated affected regressions and current-commit CI.
- [ ] Port locally verified changes to the separate disposable synthetic Preview and verify without risking existing server records. Distinguish this browser evidence from native Android and user acceptance.

## Separate release gates

- [ ] Physical Android navigation / safe area, keyboard, touch and background behavior.
- [ ] User acceptance.
