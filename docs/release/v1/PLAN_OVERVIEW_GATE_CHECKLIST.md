# Plan Overview: development-gate checklist

Started 2 December 2026 while Track Manual / distractions' final focused and full CI runs. This is the next approved subsection; return immediately to the Track result or any failure. Preserve the user's existing Overview visual standard, all other sections, historical data and recovery behavior.

## Visual implementation — Partial

- [x] Compare the primary [Overview reference](../../design/release-v1/03_Plan/Overview.png) with fresh synthetic browser captures: [dark](../../design/plan/current/v1-overview-gate-baseline-dark.png), [light](../../design/plan/current/v1-overview-gate-baseline-light.png), and [scrolled bottom](../../design/plan/current/v1-overview-gate-baseline-bottom.png). The five-tab shell and the six reference groups are present. The supplied image is illustrative; recorded and planned values use actual test records. Current browser screens require a short scroll to Weekly Summary and use confirmed-plan counts and unique durations rather than unsupported completion claims.
- [ ] Confirm chart and text legibility, theme contrast, touch targets and no content hidden behind navigation at realistic and reduced browser heights. Keep the existing compact hierarchy; do not pursue pixel-exact copying or invent sample values.
- [ ] Compare fresh final dark/light populated and empty states with the reference after the functional batch. Record material differences and test evidence; native Android and user acceptance are separate.

## Functional completeness — Partial

At 10:46 UTC an uncommitted batch adds an expandable daily workload table and a direct Tasks handoff for additional deadlines. It withholds Plan Overview task progress when the saved completion value is not Boolean. Initial both-theme synthetic tests passed; the existing Overview and task safety tests also passed, and further regressions are running. Source inspection indicates Today and Plan Tasks may still treat a truthy invalid status as completed. Reproduce and resolve that cross-section discrepancy before passing the integration gate; preserve the original saved value.

At 11:02 UTC the cross-section discrepancy was reproduced in a synthetic fixture. The uncommitted safeguard shows explicitly invalid statuses for review in Today and Plan, while preserving the established legacy rule that an absent `done` field means open. Initial browser checks passed without changing original records. A separate user-confirmed correction flow retains the prior value in task review history and does not invent a completion time; its recovery, stale-review and reload tests are in progress. Fresh CI is required before reassessing the affected Today and Plan gates.

- [x] Existing `plan-overview-model.cjs` and `plan-overview.cjs` cover local-day / DST week bounds, overnight and paused activities, unique and summed raw durations, explicit plan confirmation, overlapping plans, task actions, search, settings, a real new plan and Track entry, six-section navigation and reload. Unknown plan times and ambiguous identities have separate existing tests.
- [ ] Expose the seven underlying workload values accessibly on touch and keyboard: the current chart has per-bar `title` text but its image label does not expose the values, and touch users cannot hover. Preserve raw interval calculations and distinguish recorded from planned time.
- [ ] Ensure users can reach all important deadlines when more than the two displayed items exist, without obscuring other controls or duplicating the Tasks data model.
- [ ] Test and handle unknown or malformed task completion states without presenting a guessed completed count or silently rewriting the record. Verify the intended legacy behavior before changing it.
- [ ] Verify empty, populated and high-volume states, date / day-boundary behavior, actual changes from Track and Plan, honest denominators, conflict and task handoffs, and visible error states. Reuse existing valid evidence where unchanged.

## Integration and browser verification — Partial

- [ ] Run targeted local tests and a disposable authenticated-server integration check as applicable, then the relevant current GitHub workflows and hosted synthetic verification. Compare browser screenshots in both themes and ensure controls remain reachable at reduced viewport heights.

## Separate release gates

- [ ] Physical Android viewport, safe area, keyboard and navigation.
- [ ] User acceptance.
