# Track Live: development-gate checklist

Started 2026-12-02 01:58 UTC while Today `f390da4` GitHub workflows complete. Track Live is the next coherent subsection; return to Today if a current-head workflow fails. All three Track Live gates are Partial until the items below are satisfied. Native Android and user acceptance remain separate.

**02:35 UTC working state:** The initially hidden Switch form and possible overwrite of a changed saved copy on Switch or Quick Start were reproduced with synthetic data. A local uncommitted batch makes the form visible, guards both mutations against changed copies, retains failed custom-start drafts and blocks blind retries after uncertain saves. Focused tests passed; broader Track, planned-start and Today regressions are running. [Switch dark](../../design/track/current/v1-live-switch-dark.png) · [light](../../design/track/current/v1-live-switch-light.png); [start dark](../../design/track/current/v1-live-start-dark.png) · [light](../../design/track/current/v1-live-start-light.png) show the uncommitted batch, which is not deployed. All three subsection gates remain Partial.

## Visual implementation — Partial

- [x] Existing [dark](../../design/track/current/v1-inline-timer-live.png) and [light](../../design/track/current/v1-inline-timer-live-light.png) synthetic captures show the active-session ring, tracked totals, primary/concurrent controls and quick-start area. Compare with the supplied [Live tracking](../../design/release-v1/02_Track/Live_tracking.png) and [Active session](../../design/release-v1/02_Track/Active_session.png) references under the user's illustrative-target standard.
- [ ] Capture and review current populated and empty states at realistic mobile widths in both themes, including shortened heights. Correct material layout, touch, readability or navigation-obstruction issues without redesigning the approved Track identity or inventing a daily target.
- [ ] Review the active-session and switch flows for recognizable hierarchy, legible controls and accessible scrolling; document any remaining material differences.

## Functional completeness — Partial

- [x] The existing tracking engine supports start, simultaneous timers, pause/resume, guarded finish and saved segments. Track Live reports unique and total recorded time separately. Existing tests cover selected live controls and elapsed time across a simulated suspended browser.
- [ ] Fix the reproduced Switch defect: selecting Switch in active details currently appends its form under the hidden legacy Track workspace, making the form inaccessible. Keep the existing switch engine, preserve other concurrent sessions, require the user to submit the new name and reject stale or failed saves without losing existing records.
- [ ] Verify quick-start, custom start, start alongside, switch, pause/resume, finish confirmation, editing access and feedback for failures, duplicate IDs and stale state. Do not automatically finish or remove another activity.

## Integration and browser verification — Partial

- [ ] Run focused synthetic tests of the complete live flow, both themes and reduced viewports; check persistence and History after reload, Today/Track time accounting and concurrent/overnight sessions. Reuse valid evidence and tests.
- [ ] Monitor current-head Today GitHub workflows and return if a regression is reported.

## Separate release gates

- [ ] Native Android physical touch, background timing, notifications, insets and keyboard.
- [ ] User acceptance. The synthetic Preview is not a personal-data or durability environment.
