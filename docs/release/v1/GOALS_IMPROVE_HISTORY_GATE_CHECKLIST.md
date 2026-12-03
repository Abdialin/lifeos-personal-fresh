# Goals Improve and History: acceptance checklist

The supplied [Improve](../../design/release-v1/04_Goals/Improve.png) and [History](../../design/release-v1/04_Goals/History.png) references are illustrative; their numbers and sample suggestions are not user records. The subsection gates remain separate from native Android and user acceptance.

| Gate | Status | Evidence and remaining work |
| --- | --- | --- |
| Visual implementation | Partial | [Improve comparison](../../design/goals/current/v1-goals-recovery-20261203/comparison.png) and [History comparison](../../design/goals/current/v1-goal-history-achievement-20261203/comparison.png) show the local both-theme synthetic implementation. Improve includes a separate taller per-goal daily chart, evidence-backed schedule suggestion and recovery handoff; its cards and scrolling differ from the compact reference. History offers a target-progress trend and dated completed cards, but its per-goal bars, saved-status summary, card arrangement and scrolling differ from the reference's aggregate line and compact recent-completions layout. |
| Functional completeness | Partial | Improve uses shared evidence and valid targets, excludes unknown / paused / example cases from goal insights, updates when recorded evidence changes, shows one goal's daily progress, preserves two-period review and presents an existing Plan recovery suggestion only when supported by its verified evidence. Review opens the existing explicit-approval flow; stale / unavailable evidence cannot change records. History filters saved statuses, offers recorded-total / target-progress trends using a validated historical rule when present or a clearly labeled current-rule comparison when history is absent, displays validated completion dates or an explicit unknown date, and groups selected-goal periods by local start month. It withholds uncertain attribution and does not equate missing records with missed activity. The reference-aligned aggregate history summary remains to be assessed without inventing goal start dates. |
| Integration and browser verification | Partial | Targeted both-theme synthetic, reduced-viewport, historical-rule, overview, navigation, recovery and disposable authenticated-server checks pass locally. Fresh GitHub workflows and hosted checks are required for this batch and the remaining subsection work. |
| Native Android | Not started | Browser screenshots do not establish keyboard, insets or device behavior. |
| User acceptance | Not started | Focused review follows a safe deployment and is independent of browser implementation. |

## Specific criteria

- [x] Show recorded goal progress and only evidence-backed current-goal review actions. Withhold definite insights when identity or evidence needs review; missing records are not labeled missed. Example goals are labeled in the preserved two-period comparison.
- [x] Preserve the previous two-period comparison, goal detail handoff and existing review / recovery controls; preserve an open comparison across refreshes.
- [x] Offer a read-only handoff to the existing Plan Improve section; no plan or goal changes without an explicit action and approval in its existing workflow.
- [x] Show one active goal's daily recorded progress using its existing counting rules, with unique overlapping time, local midnight boundaries and an explicit unknown state for missing logs.
- [x] Provide an evidence-backed Plan recovery suggestion and existing review / explicit-approval action; retain an honest unknown state for unverified commitments and a safe stale / unavailable path.
- [x] Add History's completed / archived / all filters and month-to-period drilldowns, retaining prior target versions and withholding ambiguous goal identities. Show current saved-status counts without inferring success rates.
- [x] Offer per-goal recorded target-progress trends and recently completed cards using validated historical rules and explicitly saved completion dates; unknown periods and undated completions remain unknown.
- [x] Identify that existing goal creation does not consistently save a start date; explicitly mark aggregate success / weeks with goals unavailable and label earlier matching activity as potentially predating the goal.
- [ ] Assess whether a useful aggregate can be calculated from fully verified goal-period histories without treating unrecorded activity or unknown goal starts as failure.
- [ ] Complete current-revision regression, reference comparisons in both themes, GitHub workflows and hosted synthetic verification; record deviations and failures.
- [ ] Verify native Android and obtain user acceptance when safe deployment / device verification is available.
