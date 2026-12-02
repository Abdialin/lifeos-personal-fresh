# Today Review: development-gate checklist

Updated 2026-12-02 01:06 UTC. The visual gate is Passed under the user's illustrative-reference standard; functional completeness and browser integration remain Partial pending the separately documented “Review & Close Day” decision. This is not native Android or user acceptance.

## Visual implementation — Passed

- [x] The [current reference comparison](../../design/today/current/v1-comparison-review-compact-current.png) shows date navigation, day-summary metrics, category distribution and takeaways in the supplied order and recognizable visual language in synthetic dark/light 393 × 780 browser views. The [action comparison](../../design/today/current/v1-comparison-review-action-priority.png) and [evidence-based recommendation comparison](../../design/today/current/v1-comparison-review-fitness-pattern.png) document additional content.
- [x] The [Daily Summary comparison](../../design/today/current/v1-comparison-daily-summary-compact.png) and [Day Analysis comparison](../../design/today/current/v1-comparison-day-analysis-six.png) retain the corresponding reference hierarchy. They use actual eligible synthetic evidence, not the reference's illustrative values.
- [x] Extra explanatory text, a live timer, identification of Preview, neutral recorded-evidence labels and different icons/proportions are retained where they make the actions honest or accessible. Dense categories and shorter viewports scroll. The reference's “Review & Close Day” label is replaced by an honest “Review daily summary” entry; a persistent close-day action is **not implemented** and is tracked under functionality below, not dismissed as cosmetic.

## Functional completeness — Partial

- [x] Local-day coverage and reconciliation, unknown intervals, individual concurrent entries, sub-minute warning suppression and raw overlap totals have existing functional tests. Unknown time is not inferred to be wasted or distraction.
- [x] Category breakdown and recorded entries are expandable; classification/history access and selected-week per-activity averages use raw finished-session portions and preserve source records. Existing action links reach the relevant gap, activity, commitment, History or Plan evidence.
- [x] Improve actions are evidence-gated: examples or ambiguous links are excluded; a missing recording does not establish a missed commitment; recorded Fitness comparison, duration patterns and tomorrow's tasks are described with their limitations. No schedule or activity changes automatically.
- [x] Daily Summary compares only eligible recorded days, displays uncertainty, and offers explicit share and aggregate-only export. Native sharing remains separately unverified.
- [ ] **Review & Close Day:** the reference contains this action, but neither its persistence semantics nor its effect on running activities are defined in the release specification. Today currently opens a Daily Summary and does not mark or close the day. A product clarification was requested: either a reversible review marker without changing timers or keeping the summary-only behavior. Do not invent a timer-ending or record-locking action. If a review marker is selected, implement it with guarded persistence, recovery and sync tests before passing the functional gate; if summary-only is explicitly selected, document that decision.

## Integration and browser verification — Partial

- [x] The [full GitHub browser workflow on `8e2bb16`](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46779189414) passed. The [focused workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46779189401) passed Review category, recommendation, day coverage, Daily Summary, fitness pattern, Plan and History-related steps in addition to visual checks. Earlier full failures remain failures.
- [x] On 2 December the local synthetic Review batch passed: `today-review-inline-averages.cjs`, `today-review-attention.cjs`, `today-overlap-grouping.cjs`, `today-review-history.cjs`, `today-review-plan-duration.cjs` and `today-daily-review-browser.cjs`. The existing authenticated disposable-server test includes synthetic gap save, sync, History and reload. These results cover the implemented behavior, not a hypothetical close-day function.
- [ ] Verify the selected close-day behavior, including persistence/reload, error handling and no unintended changes, or record the explicit summary-only decision. Reuse existing successful workflow results unless subsequent changes invalidate them.

## Separate release gates

- [ ] Native Android physical touch, insets, keyboard, sharing and installed-app persistence.
- [ ] User acceptance after a safe accessible Preview is available.
