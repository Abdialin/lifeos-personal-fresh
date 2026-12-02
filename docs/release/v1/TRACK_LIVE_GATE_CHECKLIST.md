# Track Live: development-gate checklist

Updated 2026-12-02 04:25 UTC. The [full `da06cda` workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46802682320) failed because the timer guard refused a pause while sync was uploading. Correction `cd3e3ff` passed the original test and new held-upload / divergent-copy tests locally, and its synthetic port passed hosted Track checks. Function is Passed locally again; Browser remains Partial pending current CI. Native Android and user acceptance remain separate. Review the current [live checkpoint](../../LIVE_PROGRESS.md) before resuming.

## Visual implementation — Passed locally

- [x] The supplied [Live tracking](../../design/release-v1/02_Track/Live_tracking.png) and [Active session](../../design/release-v1/02_Track/Active_session.png) references were compared directly with [populated dark](../../design/track/current/v1-live-acceptance-populated-dark.png) / [light](../../design/track/current/v1-live-acceptance-populated-light.png), [empty dark](../../design/track/current/v1-live-acceptance-empty-dark.png) / [light](../../design/track/current/v1-live-acceptance-empty-light.png), and [active plan dark](../../design/track/current/v1-live-plan-dark.png) / [light](../../design/track/current/v1-live-plan-light.png) browser captures using synthetic records.
- [x] The existing Track visual identity, active-session ring, running/paused status, current and concurrent controls, quick starts and live time totals are preserved. The active sheet places primary controls before longer details; its icon buttons and Finish are visible without scrolling in the tested populated 393 × 780 view. Shorter views scroll. Switch and custom start remain accessible in [switch](../../design/track/current/v1-live-switch-dark.png) / [start](../../design/track/current/v1-live-start-dark.png) captures.
- [x] The [pause dark](../../design/track/current/v1-live-pauses-dark.png) / [light](../../design/track/current/v1-live-pauses-light.png) captures show the optional pause disclosure. Touch, both themes, 320–412-pixel widths and reduced heights are covered by focused browser tests.
- **Documented reference differences:** the approved existing Track layout has Live / History / Review tabs and a compact sheet, rather than the reference's Today tab and scenic full-screen session image. It presents unique and total recorded time instead of the illustrative daily target; it shows a planned-duration bar only when a valid linked plan exists. The reference's separate session tabs and Extend tile are not reproduced: notes and edits use the existing editor, significant pauses use the disclosure, and timer settings / Focus remain available from Track Live. No target or schedule change is fabricated. These are intentional design and availability differences, not Android or user approval.

## Functional completeness — Passed locally

- [x] Restore live timer actions during an in-flight sync when saved copies are consistent; retain protection for divergent copies and uncertain writes. The original failed test and a separate held-upload regression passed locally on `cd3e3ff`.

- [x] Quick and custom start, start alongside, Switch, pause / resume / break, explicit Finish confirmation, edit, category and notes use the existing tracking engine. A previously hidden Switch form is available in the Track sheet and preserves other running sessions. Failed or stale actions retain drafts and present feedback.
- [x] Before starting, switching, editing or changing a live timer, the batch checks the existing recovery copies. Synthetic tests reproduce and guard changed compatibility copies with and without a canonical checkpoint; rejected writes retain the previous workspace, and uncertain writes pause further saves and sync. Normal edits preserve original seconds and milliseconds unless changed. Raw activity and pause records are not discarded.
- [x] The active clock refreshes in place without replacing a focused control. A stale activity disables its controls. Planned progress uses only unambiguous saved plan evidence and shows time beyond plan without calling it completion. Significant saved pauses and a current pause are inspectable; sub-minute pauses remain in the original segments.

## Integration and browser verification — Partial

- [x] Local synthetic checks passed for `track-live-switch`, `track-live-start-safety`, `track-live-controls`, `track-live-control-safety`, `track-live-edit-safety`, `track-live-details`, `track-live-plan`, `track-live-pauses`, `track-live-acceptance`, Track History details, Today finish / planned-start consent, uncertain checkpoints, concurrent sync, browser background-clock simulation and six-section responsive navigation. A disposable authenticated SQLite server also passed login, sync, reload, gap logging, themes and navigation; Today integration, Timeline accessibility and the Today/Track floating-timer regression passed locally on the current batch.
- [ ] Obtain the focused and consolidated GitHub workflow results for this batch on the isolated verification branch. The existing successful Today workflow on `f390da4` remains valid for that revision; it does not verify newer Track code.
- [x] Port and verify `cd3e3ff` on the separate disposable synthetic service. Its [hosted checks](SYNTHETIC_HOSTED_VERIFICATION.md) passed without server writes; held-upload behavior was checked locally on the demo branch, not against the hosted server. SQLite storage can reset and must contain synthetic data only.

## Separate release gates

- [ ] Native Android physical touch, background timing, notifications, insets and keyboard.
- [ ] User acceptance. The synthetic Preview is not a personal-data or durability environment.
