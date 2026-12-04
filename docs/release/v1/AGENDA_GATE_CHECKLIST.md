# Today Agenda: development-gate checklist

**Current assessment, 2026-12-04 19:54 UTC:** Agenda Visual, Functional and Browser gates pass on assessed references, all five `5133df8` workflows and relevant `1bcdfa8` hosted synthetic checks. [hosted synthetic evidence](../../design/today/current/v1-hosted-consolidated-1bc-20261204/README.md). Native Android and user acceptance remain open. A separate Track / Settings relationship-placement issue is under correction.

**Earlier status, 2026-12-04 17:50 UTC:** Visual and Functional pass on assessed revisions; Integration / Browser is Partial pending fresh CI and hosted synthetic verification. The earlier local scheduled-prompt failure occurred before Start now because Node and browser fixture timezones differed; test-only `f6408e5` fixes the fixture and both hostname scenarios pass locally from a Stockholm-configured host. The earlier full run on `86449dc` failed the routine-approval fixture; test-only `e473bca` now separately verifies preflight refusal and post-write uncertainty and passes locally, alongside the related routine and Agenda action batch. The original failure remains recorded in [live progress](../../LIVE_PROGRESS.md). The previous checked evidence below remains historical; [SUBSECTION_ACCEPTANCE.md](SUBSECTION_ACCEPTANCE.md) is the current project-wide gate record. Native verification and user acceptance are separate.

**Historical assessment, 2026-12-02 00:38 UTC:** This checklist breaks the three browser-development gates into observable criteria; it does not replace the [release checklist](RELEASE_CHECKLIST.md), native verification or user acceptance. The three Agenda development gates were Passed on the evidence below.

The supplied Agenda design is on the [Today section board](../../design/today/reference/Full_section_board.png). Acceptance requires its section order, recognizable hierarchy, palette, readable text, usable controls and accessible themes—not pixel-identical illustrative data. Added safety context and actions may remain when they serve the approved functions. Minor icon or spacing differences alone do not block the visual gate. A misleading value, inaccessible action, significant obstruction, lost function or unsafe data handling remains a blocker.

## Visual implementation

- [x] Commitments, tasks and scheduled routines follow the reference's compact order and card hierarchy. [Existing comparison](../../design/today/current/v1-comparison-agenda-reference-first-393.png) uses synthetic records in both themes.
- [x] Date selection, dark/light presentation, mobile touch targets and the existing full navigation have targeted browser coverage. The reference-shaped fixture checks 360, 393 and 412 × 780, reduced heights and 320-pixel action access; narrower and shorter screens may scroll.
- [x] Reviewed [current reference/dark/light comparison](../../design/today/current/v1-comparison-agenda-gate-20261202.png) and existing empty/manager captures. Commitments, tasks and routines retain the illustrated order and hierarchy; added status, preview identification and actions preserve actual behavior. Icon shape, typography and extra context differ, but no material visual deviation was identified under the user’s clarified standard. Longer content and shorter viewports scroll.

## Functional completeness

- [x] Current/upcoming and earlier unverified commitments are visible; start, reminder, details and explicit confirmation use existing guarded actions. Unknown attendance is not marked missed. `today-agenda-current.cjs`, `today-agenda-coverage.cjs`, `today-start-plan-consent.cjs`.
- [x] Selected-day tasks can be inspected, completed/reopened and edited; overdue and other open tasks remain reachable, and task/date handoffs preserve context. `today-agenda-coverage.cjs`, `today-agenda-manage.cjs`, `today-agenda-task-date.cjs`, `today-task-identity.cjs`.
- [x] Scheduled routine occurrences, individual confirmation/undo, preference management and separately recorded habit/routine history retain their existing data model. `today-scheduled-routines.cjs`, `today-routine-manager.cjs`, `today-routine-inline-edit.cjs`, `today-routine-inline-approval.cjs`, `today-routine-plan-integration.cjs`.
- [x] Unscheduled windows exclude overlapping/overnight commitments and use unknown rather than guaranteed availability. Clock-change and historical-day paths have targeted coverage. `today-agenda-coverage.cjs`, `today-agenda-date.cjs`.
- [x] Unreadable or ambiguous saved identities/times remain protected and are reviewable or explicitly blocked with recovery guidance; the limited ordinary-plan correction requires approval and preserves the original. `today-unplaced-plan-repair.cjs`, `today-routine-checkpoint-safety.cjs`.
- [x] Final review mapped the release specification’s commitments, tasks, unscheduled windows, confirmation and start actions and the master brief’s scheduled-routine checklist to the tests above. Empty, populated, past/future, reminder, stale-action and high-volume paths have selected coverage. Ambiguous records stay protected and recovery-only; no unsupported automatic repair is claimed.

## Integration and browser verification

- [x] The [focused workflow on `42f83d8`](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46776345093) passed the current unplaced-plan correction, routine checkpoint safety, reference-shaped Agenda, scheduled routines and Agenda manager tests.
- [x] The [full workflow on `862dee2`](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46772791537) passed its Agenda coverage, date handoff, current plans, manager, routine creation/approval and scheduled-prompt steps, but **the overall workflow failed later** at the separate concurrent-sync test. Its corrected test passed locally; fresh GitHub runs remain in progress.
- [x] Local regression on the `42f83d8` application batch passed V250, Track live controls and six-section navigation in addition to the Agenda safety tests. An earlier disposable authenticated server verified synthetic sync and reload on `ee407df`; it does not establish hosted or Android behavior.
- [x] On application revision `589c511` with test follow-up `8e2bb16`, the current reference fixture passed in both themes at 360/393/412 × 780 and checked narrow/short touch access. A fresh `tests/authenticated-isolated-v1.cjs` run passed with a disposable local SQLite server: routine management and approval, explicit current/past confirmations, Agenda-to-Plan creation, synthetic sync, reload and six-section navigation.
- [x] Agenda-specific steps and the focused `42f83d8` workflow passed, and later application changes are scoped to Overview. The `862dee2` full workflow failed a later independent sync-recovery fixture; its correction passed locally in `8e2bb16`. Current full CI is still running and remains a project/release verification requirement. Individual passing steps are not a passing whole workflow.

## Separate release gates

- [ ] Native Android: system insets, physical touch and keyboard, notification delivery and installed-app persistence.
- [ ] User acceptance after a safe accessible Preview is available.

## Remaining known limitations

User data on the original Preview is not available for testing. Malformed or externally linked records are not automatically merged or repaired; a recovery backup and review remain required. Local/browser evidence cannot establish native behavior. These limitations must be stated without misrepresenting incomplete or uncertain data as complete.
