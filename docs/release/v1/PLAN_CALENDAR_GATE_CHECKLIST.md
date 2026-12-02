# Plan Calendar: development-gate checklist

Started 2 December 2026 while the corrected Plan Overview CI runs. This is the next approved subsection; return immediately to the Overview workflow result or any failure. Preserve Today, Track, the approved Plan Overview, all saved records, Android identity and the existing Preview.

## Visual implementation — Partial

- [x] Compared fresh populated and empty dark / light 393 × 780 captures directly with the [Calendar reference](../../design/release-v1/03_Plan/Calendar.png): [populated dark](../../design/plan/current/v1-calendar-gate-populated-dark.png), [populated light](../../design/plan/current/v1-calendar-gate-populated-light.png), [empty dark](../../design/plan/current/v1-calendar-gate-empty-dark.png), [empty light](../../design/plan/current/v1-calendar-gate-empty-light.png). See [comparison](../../design/plan/COMPARISON.md). The full-day map and horizontal week scrolling are material differences from the reference; visual gate remains Partial pending final usability / hosted review.
- [ ] Verify readable short-block alternatives, category colors, visible day/time headings, a usable way to reach the current time, long names, touch targets and no content hidden by navigation at normal and reduced browser heights. Keep interval geometry proportional; do not fabricate schedules or stretch recorded durations.

## Functional completeness — Partial

- [x] Existing `plan-concept-a.cjs`, `plan-calendar-sticky.cjs` and `plan-calendar-dst.cjs` exercise selected day / 3-day / week / month navigation, Today, recorded and planned detail, proportional overlap lanes, 132 short entries, sticky headings, local clock changes and original-record preservation. `plan-series-consent.cjs`, `plan-skip-consent.cjs`, `plan-reminder-skip.cjs` and identity / Agenda handoff tests cover selected existing actions.
- [x] Added direct edit / reschedule for an eligible ordinary plan or a single generated recurring occurrence. Explicit review discloses known conflicts and incomplete checks, retains the prior plan in recovery audit and refuses stale, ambiguous, linked, externally referenced or unsupported records. Unchanged times keep precision; changed skipped/repeated local times are rejected. `plan-calendar-edit.cjs`, `recovery-reviewed-merge.cjs` and `authenticated-isolated-v1.cjs` passed local synthetic safety, export/merge and server sync/reload cases; [dark editor](../../design/plan/current/v1-calendar-edit-dark.png) · [light](../../design/plan/current/v1-calendar-edit-light.png).
- [ ] Finish end-to-end add, recurring-activity review and all source-control verification, including a decision on the material limitations: bulk series editing and direct edits of linked / externally referenced plans are not supported, and changed repeated clock times require separate review. Do not silently rewrite those plans. Current direct editing still needs fresh CI and hosted checks.
- [x] A disposable synthetic probe reproduced an accuracy discrepancy: an active saved plan with unreadable times made Overview show planned time unavailable, but Calendar reported a definite partial total without a warning. A local correction now preserves readable blocks and records, withholds unsupported totals and links to the existing Agenda review. `plan-calendar-unplaced.cjs` passed ordinary / routine, removed-plan, unavailable-validator, themes, ranges, navigation and reload cases; duplicate identity remains covered by `plan-detail-identity-safety.cjs`. The current changes still need CI and hosted checks.
- [x] Today now reaches the actual current time in day / three-day / week views while preserving date navigation and proportional 23-, 24- and 25-hour geometry. A scheduled-prompt return control initially obscured the sticky day heading; the local fix measures its visible height. `plan-calendar-today.cjs`, `plan-calendar-sticky.cjs` and `scheduled-prompt-obstruction.cjs` passed both themes and reduced browser heights. [Dark](../../design/plan/current/v1-calendar-today-dark.png) · [light](../../design/plan/current/v1-calendar-today-light.png).

## Integration and browser verification — Partial

- [ ] The [focused workflow on `d160a22`](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46881429998) failed the new 320px Commitments-label assertion under the runner’s wider font. DejaVu Sans reproduced it locally; a content-sized column and stronger four-font test passed locally, with fresh CI still required. The failed run remains recorded.

- [x] Local focused Calendar editor / unplaced / current-time / DST / sticky, plan detail / recurrence / skip, recovery merge, scheduled-prompt, task correction, reviewed-day, six-section and disposable authenticated-server regressions passed; visual checks passed in both themes at 320 × 480 and 393 × 780, including populated / empty states, three fonts, contrast and horizontal overflow. The first visual test exposed a narrow KPI wrap and a CSS font override; both were fixed and the test reran successfully.
- [x] The [hosted synthetic Preview](SYNTHETIC_HOSTED_VERIFICATION.md) passed editor, overlap consent, cancellation, original-record preservation and reload in both themes without server writes on `c8ddce6` / `d160a22`.
- [ ] Finish fresh focused / full GitHub CI and final usability / functionality review on the final application revision. Native Android and user approval are separate.

## Separate release gates

- [ ] Physical Android viewport, safe areas, keyboard and touch behavior.
- [ ] User acceptance.
