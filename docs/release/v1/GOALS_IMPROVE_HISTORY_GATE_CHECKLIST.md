# Goals Improve and History: acceptance checklist

The supplied [Improve](../../design/release-v1/04_Goals/Improve.png) and [History](../../design/release-v1/04_Goals/History.png) references are illustrative; their numbers and sample suggestions are not user records. The subsection gates remain separate from native Android and user acceptance.

| Gate | Status | Evidence and remaining work |
| --- | --- | --- |
| Visual implementation | Partial | [Improve comparison](../../design/goals/current/v1-goals-improve-batch-20261203/comparison-final.png) and both-theme synthetic captures show the new compact recorded-target summary, evidence rows, planning action and progress group. The reference's daily bars and distinct suggested-adjustment / recovery presentation remain incomplete. History still differs materially in summary, filters, achievement trend and past-period drilldowns. |
| Functional completeness | Partial | Improve uses the shared goal evidence and valid targets, explicitly excludes unknown / paused / example cases from insights, updates when recorded evidence changes, preserves two-period review and opens the existing Plan Improve workflow. It does not invent missed activity or apply schedule changes. Evidence-backed adjustment proposals with explicit approval, richer daily progress and History's completed / archived filters and period drilldowns remain open. |
| Integration and browser verification | Partial | Targeted both-theme synthetic, reduced-viewport, historical-rule, overview, navigation, recovery and disposable authenticated-server checks pass locally. Fresh GitHub workflows and hosted checks are required for this batch and the remaining subsection work. |
| Native Android | Not started | Browser screenshots do not establish keyboard, insets or device behavior. |
| User acceptance | Not started | Focused review follows a safe deployment and is independent of browser implementation. |

## Specific criteria

- [x] Show recorded goal progress and only evidence-backed current-goal review actions. Withhold definite insights when identity or evidence needs review; missing records are not labeled missed. Example goals are labeled in the preserved two-period comparison.
- [x] Preserve the previous two-period comparison, goal detail handoff and existing review / recovery controls; preserve an open comparison across refreshes.
- [x] Offer a read-only handoff to the existing Plan Improve section; no plan or goal changes without an explicit action and approval in its existing workflow.
- [ ] Provide useful daily goal progress and evidence-backed adjustment / recovery actions with explicit approval where changes are proposed.
- [ ] Build History's completed / archived / all filters, honest summary and trend, and month-to-period drilldowns while retaining prior target versions and avoiding invented success rates.
- [ ] Complete current-revision regression, reference comparisons in both themes, GitHub workflows and hosted synthetic verification; record deviations and failures.
- [ ] Verify native Android and obtain user acceptance when safe deployment / device verification is available.
