# Plan Calendar: development-gate checklist

Started 2 December 2026 while the corrected Plan Overview CI runs. This is the next approved subsection; return immediately to the Overview workflow result or any failure. Preserve Today, Track, the approved Plan Overview, all saved records, Android identity and the existing Preview.

## Visual implementation — Partial

- [ ] Compare fresh populated and empty dark / light mobile captures directly with the [Calendar reference](../../design/release-v1/03_Plan/Calendar.png) and [existing comparison](../../design/plan/COMPARISON.md). Preserve the user-approved shared Plan hierarchy. Document the full 24-hour map and horizontal week scrolling as material differences from the cropped illustrative reference.
- [ ] Verify readable short-block alternatives, category colors, visible day/time headings, a usable way to reach the current time, long names, touch targets and no content hidden by navigation at normal and reduced browser heights. Keep interval geometry proportional; do not fabricate schedules or stretch recorded durations.

## Functional completeness — Partial

- [x] Existing `plan-concept-a.cjs`, `plan-calendar-sticky.cjs` and `plan-calendar-dst.cjs` exercise selected day / 3-day / week / month navigation, Today, recorded and planned detail, proportional overlap lanes, 132 short entries, sticky headings, local clock changes and original-record preservation. `plan-series-consent.cjs`, `plan-skip-consent.cjs`, `plan-reminder-skip.cjs` and identity / Agenda handoff tests cover selected existing actions.
- [ ] Complete end-to-end verification of add / edit / reschedule and recurring-activity review, date navigation, empty and populated states, conflicts, source actions, local-day boundaries and honest planned / recorded measures. Confirm all visible controls have working destinations and preserve current data.
- [ ] A disposable synthetic probe on 2 December reproduced an accuracy discrepancy: an active saved plan with unreadable times makes Overview show planned time unavailable, but Calendar reports a definite partial planned total and no warning. Preserve readable blocks and original records, withhold unsupported Calendar totals, make the underlying issue reviewable, and cover missing / failed validation, cancelled records, duplicate identities, themes, reload and navigation. The probe changed no saved records.
- [ ] Evaluate the Today control / current-time marker against the reference and ensure users can reach the relevant time without excessive scrolling, while preserving historical navigation and full local-day / DST geometry.

## Integration and browser verification — Partial

- [ ] Run focused Calendar, Timeline, Agenda, recurrence / safety, six-section and disposable authenticated-server regressions as appropriate, then relevant fresh CI and hosted synthetic verification. Capture final mobile evidence in both themes and document material differences.

## Separate release gates

- [ ] Physical Android viewport, safe areas, keyboard and touch behavior.
- [ ] User acceptance.
