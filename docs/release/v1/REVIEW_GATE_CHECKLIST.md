# Today Review: development-gate checklist

**Current assessment, 2026-12-04 19:54 UTC:** Review Visual, Functional and Browser gates pass on assessed references, all five `5133df8` workflows and relevant `1bcdfa8` hosted synthetic checks. [hosted synthetic evidence](../../design/today/current/v1-hosted-consolidated-1bc-20261204/README.md). Native Android and user acceptance remain open. A separate Track / Settings relationship-placement issue is under correction.

Updated 2026-12-02 01:49 UTC. All three development gates are Passed under the user's illustrative-reference standard, based on the existing Review evidence and the locally verified reversible day-reviewed marker. The new application commit's GitHub workflows and hosted deployment remain to be checked separately. This is not native Android or user acceptance.

## Visual implementation — Passed

- [x] The [current reference comparison](../../design/today/current/v1-comparison-review-compact-current.png) shows date navigation, day-summary metrics, category distribution and takeaways in the supplied order and recognizable visual language in synthetic dark/light 393 × 780 browser views. The [action comparison](../../design/today/current/v1-comparison-review-action-priority.png) and [evidence-based recommendation comparison](../../design/today/current/v1-comparison-review-fitness-pattern.png) document additional content.
- [x] The [Daily Summary comparison](../../design/today/current/v1-comparison-daily-summary-compact.png) and [Day Analysis comparison](../../design/today/current/v1-comparison-day-analysis-six.png) retain the corresponding reference hierarchy. They use actual eligible synthetic evidence, not the reference's illustrative values.
- [x] Extra explanatory text, a live timer, identification of Preview, neutral recorded-evidence labels and different icons/proportions are retained where they make the actions honest or accessible. Dense categories and shorter viewports scroll. The reference's “Review & Close Day” is represented by the separate Daily Summary entry and the user-selected reversible review marker. Synthetic [dark](../../design/today/current/v1-review-marker-dark.png) and [light](../../design/today/current/v1-review-marker-light.png) captures show the marked state; this is not an exact reproduction of the illustrative button.

## Functional completeness — Passed

- [x] Local-day coverage and reconciliation, unknown intervals, individual concurrent entries, sub-minute warning suppression and raw overlap totals have existing functional tests. Unknown time is not inferred to be wasted or distraction.
- [x] Category breakdown and recorded entries are expandable; classification/history access and selected-week per-activity averages use raw finished-session portions and preserve source records. Existing action links reach the relevant gap, activity, commitment, History or Plan evidence.
- [x] Improve actions are evidence-gated: examples or ambiguous links are excluded; a missing recording does not establish a missed commitment; recorded Fitness comparison, duration patterns and tomorrow's tasks are described with their limitations. No schedule or activity changes automatically.
- [x] Daily Summary compares only eligible recorded days, displays uncertainty, and offers explicit share and aggregate-only export. Native sharing remains separately unverified.
- [x] **Review & Close Day:** the user selected a reversible day-reviewed marker. Mark and undo append review events through the existing guarded checkpoint and sync journal without finishing timers, changing activity records or locking the day. Divergent or malformed review histories are retained and the marker is withheld for recovery review; no history is silently selected or deleted.
- [x] A saved review marker also counts as existing data when deciding whether the Preview can offer or add synthetic sample records.

## Integration and browser verification — Passed locally

- [x] The [full GitHub browser workflow on `8e2bb16`](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46779189414) passed. The [focused workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46779189401) passed Review category, recommendation, day coverage, Daily Summary, fitness pattern, Plan and History-related steps in addition to visual checks. Earlier full failures remain failures.
- [x] On 2 December the local synthetic Review batch passed: `today-review-inline-averages.cjs`, `today-review-attention.cjs`, `today-overlap-grouping.cjs`, `today-review-history.cjs`, `today-review-plan-duration.cjs` and `today-daily-review-browser.cjs`. The existing authenticated disposable-server test includes synthetic gap save, sync, History and reload. These results cover the implemented behavior, not a hypothetical close-day function.
- [x] Synthetic `today-review-marker-model.cjs`, `today-review-marker.cjs`, `today-review-marker-sync.cjs` and `recovery-reviewed-merge.cjs` passed locally: mark/undo, reload, historical and stale dates, active-timer preservation, old workspaces, duplicate/malformed or divergent histories, failed and uncertain writes, backup merging and a conflicting remote revision. Both themes, touch targets, contrast and reduced browser viewports were checked. The pending current-commit GitHub workflows are a separate regression check; the earlier workflow on `8e2bb16` cannot verify this new code.

**4 December user choice and authenticated rehearsal:** The user chose a reversible reviewed-day marker. Synthetic candidate `830cbf0` passed mark, reload, undo and reload with the running timer and server state unchanged in both themes and two mobile sizes. [Loopback screenshots](../../design/today/current/v1-reviewed-day-loopback-20261204/README.md). The marker model / browser / sync steps passed in the still-running `9278644` GitHub browser workflow. Hosting, native Android and user acceptance are separate.

## Separate release gates

- [ ] Native Android physical touch, insets, keyboard, sharing and installed-app persistence.
- [ ] User acceptance after a safe accessible Preview is available.

**Hosted reviewed-day follow-up, 2026-12-04 13:22 UTC:** The user-selected reversible marker passed authenticated synthetic mark / reload / undo / reload in both themes and 393 × 780 / 320 × 480 with the running timer, task and server state unchanged; non-GET API writes were blocked. [Captures](../../design/today/current/v1-reviewed-day-hosted-28e45fc-20261204/README.md). The test-only hosted harness reports 16–20 second reloads above its previous 15-second limit; [performance remains open](../../KNOWN_ISSUES.md). This is browser evidence, not Android or user acceptance.
