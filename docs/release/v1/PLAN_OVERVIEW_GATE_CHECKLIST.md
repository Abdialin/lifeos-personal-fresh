# Plan Overview: development-gate checklist

Reassessed 2 December 2026 against the approved [Overview reference](../../design/release-v1/03_Plan/Overview.png) and the user’s instruction to treat references as illustrative rather than pursue unlimited pixel matching. Synthetic records only. Android and user acceptance are separate gates.

## Visual implementation — Passed locally

- [x] Compared fresh populated mobile captures directly with the reference: [dark](../../design/plan/current/v1-overview-gate-final-dark.png), [light](../../design/plan/current/v1-overview-gate-final-light.png), and [scrolled bottom](../../design/plan/current/v1-overview-gate-final-bottom.png). The five-tab shell, paired commitments/tasks, workload chart, conflicts/deadlines and weekly summary preserve the reference hierarchy and current approved Overview identity.
- [x] Both themes, empty and populated states and 320–412-pixel browser widths have targeted checks; the chart disclosure has a 44-pixel target and the bottom of the Overview clears navigation at tested reduced heights. The chart’s [daily values](../../design/plan/current/v1-overview-values-known-light.png) are available without hover.
- [x] Material differences are documented: the new accessible chart disclosure and the 393 × 780 viewport require a short scroll to the weekly summary; labels, icons and exact proportions differ; unverified illustrative percentages and week-over-week arrows are not invented. Android viewport, system insets and keyboard behavior remain unverified.

## Functional completeness — Passed locally

- [x] Commitments, tasks, workload, conflicts, deadlines and summary use current workspace data. The workload disclosure shows seven days of unique recorded and planned time, aggregate raw intervals and display-only rounding; overlaps are counted once, and unavailable plan time is labelled.
- [x] More than two deadlines offers the existing Tasks handoff. Checked controls include task completion, search, settings, planned-activity details, conflicting plan review, new plan and Track handoff.
- [x] An explicitly invalid saved task completion value is not guessed as done or open; the original is displayed for review and uncertain progress and deadline counts are withheld. Absent `done` retains the legacy open behavior. A uniquely identified unchanged task can be corrected only after explicit consent, preserving its original values for recovery; unavailable validation, stale records, rejected writes and uncertain checkpoints fail safely.
- [x] Synthetic tests cover empty/populated states, overlapping and paused records, local day / DST week bounds, invalid plan times and identities, task actions, a crowded case with 96 tasks, 14 mutually overlapping plans and 10 concurrent sessions, themes, reduced heights, reload and cross-section behavior. [Crowded dark](../../design/plan/current/v1-overview-high-volume-dark.png) / [light](../../design/plan/current/v1-overview-high-volume-light.png). The reviewed backup test preserves the task audit and rejects conflicting or duplicate reviewed histories. A disposable authenticated SQLite server received the reviewed synthetic task and original values without changing other activities.

## Integration and browser verification — Partial

- [x] Local `plan-overview-model.cjs`, `plan-overview.cjs`, `plan-overview-evidence-access.cjs`, `plan-overview-high-volume.cjs`, `plan-concept-a-model.cjs`, `plan-concept-a.cjs`, `task-completion-unknown.cjs`, `task-completion-repair.cjs`, `today-task-validator-unavailable.cjs`, task checkpoint / editor / identity, Today Overview / Agenda, six-section responsive, `recovery-reviewed-merge.cjs`, and `authenticated-isolated-v1.cjs` passed. Static asset routes and workflow YAML passed. The final deadline-count change separately passed the affected Overview and validator tests.
- [x] The current batch is committed as `db699f8`; the [hosted synthetic checks](SYNTHETIC_HOSTED_VERIFICATION.md) passed on demo port `48cf4c4`, with server writes blocked. The earlier authenticated run that timed out after an extra reload remains a recorded failure; moving the reload assertion to the test’s existing reload point retained the sync assertions and the updated runs passed.
- [ ] Fresh [focused CI](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46870540434) failed because its new test read “Show” immediately after opening the native disclosure. The browser dispatches the disclosure toggle asynchronously; a test correction waits for both the open state and updated label, while retaining the open/close assertions. A separate local event-order reproduction, three corrected local tests and the [corrected focused workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46872432686) passed. The original [full browser workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46870540618) subsequently failed the same timing assertion. Its [replacement on the fixed test](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46875801024) is running; mobile visual CI passed.

## Separate release gates

- [ ] Physical Android viewport, safe area, keyboard and navigation.
- [ ] User acceptance.
