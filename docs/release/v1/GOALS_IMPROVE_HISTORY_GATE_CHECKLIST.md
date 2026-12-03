# Goals Improve and History: acceptance checklist

The supplied [Improve](../../design/release-v1/04_Goals/Improve.png) and [History](../../design/release-v1/04_Goals/History.png) references are illustrative; their numbers and sample suggestions are not user records. The subsection gates remain separate from native Android and user acceptance.

| Gate | Status | Evidence and remaining work |
| --- | --- | --- |
| Visual implementation | Partial | [Improve comparison](../../design/goals/current/v1-goals-improve-daily-20261203/comparison.png) and [History comparison](../../design/goals/current/v1-goals-history-batch-20261203/comparison.png) show the local both-theme synthetic implementation. Improve now includes a per-goal daily chart, but it is a separate taller card and the distinct suggested-adjustment / recovery presentation remains incomplete. History has status filters and month drilldowns, but its per-goal trend, saved-status summary, card arrangement and scrolling differ materially from the reference's aggregate trend and compact recent-completions layout. |
| Functional completeness | Partial | Improve uses the shared goal evidence and valid targets, excludes unknown / paused / example cases from insights, updates when recorded evidence changes, shows daily recorded progress for one selected goal, preserves two-period review and opens the existing Plan Improve workflow. History filters explicit saved statuses and groups selected-goal periods by local start month using their historical rules. It withholds uncertain attribution and does not equate missing records with missed activity. Evidence-backed adjustment proposals with explicit approval and a trustworthy reference-aligned historical summary / trend remain open. |
| Integration and browser verification | Partial | Targeted both-theme synthetic, reduced-viewport, historical-rule, overview, navigation, recovery and disposable authenticated-server checks pass locally. Fresh GitHub workflows and hosted checks are required for this batch and the remaining subsection work. |
| Native Android | Not started | Browser screenshots do not establish keyboard, insets or device behavior. |
| User acceptance | Not started | Focused review follows a safe deployment and is independent of browser implementation. |

## Specific criteria

- [x] Show recorded goal progress and only evidence-backed current-goal review actions. Withhold definite insights when identity or evidence needs review; missing records are not labeled missed. Example goals are labeled in the preserved two-period comparison.
- [x] Preserve the previous two-period comparison, goal detail handoff and existing review / recovery controls; preserve an open comparison across refreshes.
- [x] Offer a read-only handoff to the existing Plan Improve section; no plan or goal changes without an explicit action and approval in its existing workflow.
- [x] Show one active goal's daily recorded progress using its existing counting rules, with unique overlapping time, local midnight boundaries and an explicit unknown state for missing logs.
- [ ] Provide evidence-backed adjustment / recovery actions with explicit approval where changes are proposed.
- [x] Add History's completed / archived / all filters and month-to-period drilldowns, retaining prior target versions and withholding ambiguous goal identities. Show current saved-status counts without inferring success rates.
- [ ] Complete an honest reference-aligned historical summary, trend and recently completed presentation without inventing success rates or completion dates.
- [ ] Complete current-revision regression, reference comparisons in both themes, GitHub workflows and hosted synthetic verification; record deviations and failures.
- [ ] Verify native Android and obtain user acceptance when safe deployment / device verification is available.
