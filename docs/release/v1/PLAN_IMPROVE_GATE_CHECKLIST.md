# Plan Improve: development-gate checklist

Use the [approved reference](../../design/release-v1/03_Plan/Improve.png), [release specification](RELEASE_SPEC.md) and [acceptance matrix](SUBSECTION_ACCEPTANCE.md). The reference's example values and recommendations are illustrative; the application must not invent them. Compare's latest focused / full CI is still running: return immediately to any result or failure. Native Android and user acceptance are separate gates.

## Visual implementation — Partial

- [ ] Directly compare realistic populated and empty Improve states in both themes with the reference and correct material differences in hierarchy, density, icons, controls and spacing without hiding evidence or creating fake recommendations.
- [ ] Verify short and narrow mobile viewports, touch targets, modal scrolling and bottom-navigation clearance.
- Current prior captures: [dark](../../design/plan/current/v1-improve-dark.png) / [light](../../design/plan/current/v1-improve-light.png), [dark full](../../design/plan/current/v1-improve-dark-full.png) / [light full](../../design/plan/current/v1-improve-light-full.png). They predate this safety batch and are not an acceptance comparison. The newly added unplaceable-plan warning is shown in [dark](../../design/plan/current/v1-improve-plan-time-review-dark.png) / [light](../../design/plan/current/v1-improve-plan-time-review-light.png).

## Functional completeness — Partial

- [x] Unverified commitments are distinguished from explicitly skipped plans; no absence of a recording is automatically marked missed. Unusual duration suggestions require comparable recorded evidence. Recovery plans and other decisions require explicit preview and approval.
- [x] Local synthetic tests reproduce and correct a conflict missed when legacy plan timestamps are numeric strings. Valid old plans count in unverified review; active unreadable plan times or an unavailable validator prevent recovery scheduling; a new conflict is checked again before insertion. Original plans and recorded sessions remain untouched. Non-scheduling decisions are still supported by the underlying review engine; Improve withholds its summary recovery controls when plan placement cannot be verified.
- [x] Local synthetic tests cover explicit, reversible partial / full commitment outcomes using guarded persistence. Partial amounts remain unknown and add no recorded time or completed-plan count. Today Agenda / details, Plan, accountability and Insights reflect the outcome. A reviewed edit preserves the partial audit and marks it stale; unknown audit formats remain blocked. Clearing a stale partial review preserves a linked running timer. [Dark](../../design/plan/current/v1-improve-partial-outcome-dark.png) / [light](../../design/plan/current/v1-improve-partial-outcome-light.png).
- [ ] Assess the remaining evidence-based recommendation and recovery actions, periods and reference composition against the release specification.

## Integration and browser verification — Partial

- [x] `plan-improve-recovery-safety.cjs`, `plan-improve-recovery-safety-ui.cjs`, `test_stage74_accountability.cjs` and `test_stage75_debt_recovery.cjs` pass locally. The UI test uses isolated fixtures in both themes, tests conflicting / unplaceable plans, validator failure, 320 × 480 and 393 × 780 action reachability, explicit consent, unchanged original records and one approved synthetic recovery after reload.
- [x] Existing `plan-improve-evidence.cjs`, `today-unplaced-plan-consistency.cjs`, `plan-compare-unplaced-ui.cjs`, `plan-concept-a.cjs` and `recovery-reviewed-merge.cjs` pass locally after the safety change. Static asset routes, syntax, workflow YAML and `git diff --check` pass. The first browser attempt was denied by the execution sandbox before the app loaded; the permitted retry passed.
- [x] The hosted synthetic safety batch passed legacy conflict refusal, consent cancellation, unreadable-plan disclosure, Agenda handoff and reload without server writes or data changes; [evidence and limitations](SYNTHETIC_HOSTED_VERIFICATION.md).
- [x] The partial-outcome sync / undo test passed on a disposable authenticated local SQLite server, including a conflicting remote revision without overwriting it. After reload the existing app requires an explicit sync reconnection; the offline undo stayed queued and synchronized after reconnecting. The first test expected automatic connection and timed out; the diagnostic showed the server retained the earlier state.
- [x] The broader `authenticated-isolated-v1.cjs` regression passed on a disposable local server after this batch.
- [x] Hosted synthetic partial confirmation, cancellation, undo and reload passed without server writes or changes; [evidence](SYNTHETIC_HOSTED_VERIFICATION.md).
- [ ] Run the completed subsection's focused / full CI and final hosted synthetic checks. Native device and user acceptance are not implied by browser results.
