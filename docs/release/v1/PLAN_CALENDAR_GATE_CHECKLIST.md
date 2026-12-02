# Plan Calendar: development-gate checklist

Started 2 December 2026 while the corrected Plan Overview CI runs. This is the next approved subsection; return immediately to the Overview workflow result or any failure. Preserve Today, Track, the approved Plan Overview, all saved records, Android identity and the existing Preview.

## Visual implementation — Partial

- [ ] Compare fresh populated and empty dark / light mobile captures directly with the [Calendar reference](../../design/release-v1/03_Plan/Calendar.png) and [existing comparison](../../design/plan/COMPARISON.md). Preserve the user-approved shared Plan hierarchy. Document the full 24-hour map and horizontal week scrolling as material differences from the cropped illustrative reference.
- [ ] Verify readable short-block alternatives, category colors, visible day/time headings, a usable way to reach the current time, long names, touch targets and no content hidden by navigation at normal and reduced browser heights. Keep interval geometry proportional; do not fabricate schedules or stretch recorded durations.

## Functional completeness — Partial

- [x] Existing `plan-concept-a.cjs`, `plan-calendar-sticky.cjs` and `plan-calendar-dst.cjs` exercise selected day / 3-day / week / month navigation, Today, recorded and planned detail, proportional overlap lanes, 132 short entries, sticky headings, local clock changes and original-record preservation. `plan-series-consent.cjs`, `plan-skip-consent.cjs`, `plan-reminder-skip.cjs` and identity / Agenda handoff tests cover selected existing actions.
- [ ] Complete end-to-end verification of add / edit / reschedule and recurring-activity review, date navigation, empty and populated states, conflicts, source actions, local-day boundaries and honest planned / recorded measures. A synthetic user-path probe confirmed that Calendar details offers Start / Plan alternative / Skip / View full plan details, while the destination list offers Start / Skip / Delete and no direct edit or reschedule. The existing weekly adjustment tool is elsewhere; implement a safe, explicitly approved direct path before passing this gate. Confirm all visible controls have working destinations and preserve current data.
- [x] A disposable synthetic probe reproduced an accuracy discrepancy: an active saved plan with unreadable times made Overview show planned time unavailable, but Calendar reported a definite partial total without a warning. A local correction now preserves readable blocks and records, withholds unsupported totals and links to the existing Agenda review. `plan-calendar-unplaced.cjs` passed ordinary / routine, removed-plan, unavailable-validator, themes, ranges, navigation and reload cases; duplicate identity remains covered by `plan-detail-identity-safety.cjs`. The current changes still need CI and hosted checks.
- [x] Today now reaches the actual current time in day / three-day / week views while preserving date navigation and proportional 23-, 24- and 25-hour geometry. A scheduled-prompt return control initially obscured the sticky day heading; the local fix measures its visible height. `plan-calendar-today.cjs`, `plan-calendar-sticky.cjs` and `scheduled-prompt-obstruction.cjs` passed both themes and reduced browser heights. [Dark](../../design/plan/current/v1-calendar-today-dark.png) · [light](../../design/plan/current/v1-calendar-today-light.png).

## Integration and browser verification — Partial

- [ ] Focused Calendar, Agenda, recurrence / safety, scheduled-prompt, six-section and disposable authenticated-server regressions passed locally for this batch. Complete direct editing / rescheduling and its safety tests, then run relevant fresh CI and hosted synthetic verification. Capture final mobile evidence in both themes and document material differences.

## Separate release gates

- [ ] Physical Android viewport, safe areas, keyboard and touch behavior.
- [ ] User acceptance.
