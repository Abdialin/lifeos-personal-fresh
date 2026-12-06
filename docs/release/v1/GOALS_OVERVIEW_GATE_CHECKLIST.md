# Goals Overview development gates

Updated 3 December 2026, 03:20 UTC. This checklist covers the **Overview** subsection only; it does not mark Create / edit, Improve / History, Android or user acceptance complete. The selected `0c39cd9` revision passed all five workflows, including [full browser CI](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47017633304). Its isolated synthetic port `e00c33d` is live and hosted-verified.

| Gate | Status | Evidence and limits |
| --- | --- | --- |
| Visual implementation | Passed locally | [Reference comparisons, both themes and empty / populated synthetic screenshots](../../design/goals/README.md). The structure, summary, cards, status colors, icons and milestone summary follow the supplied illustrative reference. The status arrangement and some scrolling differ; the user explicitly accepted reasonable differences instead of unlimited pixel matching. |
| Functional completeness | Passed locally | Evidence-backed target / pace summary, goal cards, optional deadlines, detail / edit access, explicit lifecycle and manual / recorded milestones are connected to saved records. Local tests below cover unknown and conflicting inputs without inventing progress. This is not proof of durable Preview storage or native behavior. |
| Integration and browser verification | Passed | Targeted synthetic browser and disposable authenticated-server checks and all five `0c39cd9` workflows passed. The `e00c33d` synthetic port passed authenticated hosted Goals / identity checks in both themes, reduced viewports and reload, with server writes blocked. [Hosted comparison](../../design/goals/current/v1-comparison-hosted-overview-20261203.png). Later changes require their own CI and hosted verification. |
| Native Android verification | Not started | A browser viewport does not establish WebView, keyboard or system-inset behavior. |
| User acceptance | Not started | The user has not accepted this subsection on a device. |

## Functional evidence

- `tests/goals-overview-reference.cjs` and `tests/goals-target-validity.cjs`: real recorded target denominators, missing targets, progress, status, readability, both themes, small viewports, controls and unchanged records.
- `tests/goals-lifecycle-safe.cjs` and `tests/goals-lifecycle-period-evidence.cjs`: explicit pause / resume / complete / archive, preservation, and withholding the aggregate when status changed within the measured period.
- `tests/goals-overview-identity.cjs`: duplicate, missing / legacy, numeric-string and example-colliding identifiers; Today, Goals, Insights and My Life withhold ambiguous summaries. Settings access, contrast, touch targets and reload are tested in both themes. Records are never deleted or silently reidentified.
- `tests/goals-milestone-month-model.cjs`, `tests/goals-milestone-month-ui.cjs`, `tests/goals-milestones-ui.cjs` and `tests/goals-milestone-threshold-ui.cjs`: explicit manual completion, dated current-month counts, unknown dates, separate recorded thresholds, undo and reload.
- `tests/goals-period-ui.cjs`, `tests/goals-custom-period-ui.cjs`, `tests/goals-period-recovery.cjs` and `tests/goals-custom-orphan-recovery.cjs`: supported daily / weekly / monthly / anchored custom-day target periods, consent, stale edits, recovery conflicts and unchanged activity records.
- `tests/today-overview-progress.cjs`, `tests/six-section-responsive.cjs` and `tests/authenticated-isolated-v1.cjs`: cross-section navigation, Today summary and disposable local authenticated sync / reload.

Future custom-period starts and editing completed / archived goals are now implemented with local synthetic coverage; other start-date and non-day recurrence choices, detailed History / Improve and their separate visual / functional gates remain open. The current [synthetic Preview](https://lifeos-synthetic-testing-preview.onrender.com) is disposable and uses synthetic data only. It contains the verified `0c39cd9` port, not the later future-start / inactive-edit follow-ups. The original Preview and production remain untouched.
