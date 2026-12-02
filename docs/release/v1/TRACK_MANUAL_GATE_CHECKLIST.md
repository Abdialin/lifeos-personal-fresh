# Track Manual entry and distractions: development-gate checklist

Started 2026-12-02 while History's current focused and full GitHub workflows run. Return to History immediately if either fails; do not mark its Browser gate passed until both succeed. Preserve the existing Today gap workflow, Track Concept A, activity records and recovery mechanisms.

## Visual implementation — Partial

At 09:41 UTC a compact duration row and a post-save Log another action passed local both-theme, timestamp-safety, Today gap / DST / recovery and authenticated disposable-server checks. [Dark](../../design/track/current/v1-manual-duration-dark.png) / [light](../../design/track/current/v1-manual-duration-light.png). Fresh CI and hosted verification are required; true multiple-entry / bulk saving remains open and is not implied by successive individual saves.

At 09:48 UTC the separate synthetic Preview deployment `62f39d4` passed authenticated hosted duration, two individually confirmed saves, reload, original-record preservation and both-theme reduced-height browser checks. [Hosted dark](../../design/track/current/v1-hosted-manual-duration-dark.png) / [light](../../design/track/current/v1-hosted-manual-duration-light.png). Current CI is still running. Multiple-entry and distraction review remain open.

- [x] Compared the manual-entry examples in [Track supporting screens](../../design/release-v1/02_Track/Supporting_screens.png) and [additional flows](../../design/release-v1/02_Track/Additional_flows.png) with the current synthetic [dark](../../design/track/current/v1-history-log-again-form-dark.png) / [light](../../design/track/current/v1-history-log-again-form-light.png) past-entry sheet. The current sheet has explicit name, times, category, notes and save, but no visible calculated duration and no multiple-entry mode shown in the illustrative reference. It uses a compact sheet rather than a full-screen editor.
- [x] Show the selected duration clearly and keep the form compact, readable and reachable in both themes and reduced mobile heights. Compare fresh populated and empty screenshots directly to the supporting screens; document material differences without inventing sample data.
- [ ] Present multiple manual entries only if the controls perform real, explicitly approved saves. Do not add a decorative or nonfunctional Bulk / Multiple tab. Preserve the existing gap form's single-interval behavior.
- [ ] Reassess the distraction review, individual classification controls and empty / populated states in dark and light mobile screenshots; maintain the approved Track visual identity.

## Functional completeness — Partial

- [x] Existing synthetic browser coverage verifies past entries, optional explicit category, exact timestamp preservation, success confirmation and History access, invalid / future times, repeated or nonexistent local times, rejected and uncertain checkpoints, preservation of original activities and reload. The same shared manual form is used by Today gaps with stricter gap-boundary checks.
- [x] Verify live duration feedback, overnight and repeated-hour selections without changing saved timestamps or misrepresenting invalid input. Ensure starting another entry cannot silently duplicate a prior save.
- [ ] Provide the reference's multiple-entry workflow using the existing activity persistence and recovery checks. Validate every entry before an explicit save, preserve originals, prevent duplicate submissions and report uncertain outcomes honestly. If atomic multi-entry saving cannot be supported safely, keep the requirement open and explain the limitation rather than risking data.
- [ ] Verify individual distraction start, concurrent / paused sessions, classification, trigger correction, edit and explicit confirmed deletion, including stale or failed saves. Unknown and unlogged time must never become a distraction automatically.

## Integration and browser verification — Partial

- [ ] Run relevant focused tests and a disposable authenticated SQLite sync / reload test, then current focused and full GitHub workflows. Verify all six navigation destinations, both themes, populated / empty states and reduced viewport heights. Maintain synthetic-only data in the separate Preview and document hosted checks.

## Separate release gates

- [ ] Physical Android system navigation, keyboard, notifications and background behavior.
- [ ] User acceptance.
