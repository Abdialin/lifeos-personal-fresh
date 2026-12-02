# Track Focus: development-gate checklist

Started 2026-12-02 while Track Live's current GitHub workflows run. Track Live must be revisited immediately if those checks fail. Native Android and user acceptance are separate from the development gates.

At 04:40 UTC, the uncommitted Focus batch has local synthetic coverage for setup, automatic and manual cycles, stale or uncertain saves, and editing a running, paused or breaking Focus without changing tracked activities. One test reproduced an old alarm deleting a replacement in a post-save race; the local correction and its regression passed. A broader alert and bridge run is in progress after subsequent edits. Screenshots and source are not yet committed or deployed; the full reference comparison and gate decisions remain open. See [live progress](../../LIVE_PROGRESS.md) for the exact resume point.

## Visual implementation — Partial

- [ ] Compare the supplied [Focus reference](../../design/release-v1/02_Track/Focus_mode.png) with current [setup](../../design/track/current/v1-focus-setup.png), [running dark](../../design/track/current/v1-focus-running.png) and [running light](../../design/track/current/v1-focus-running-light.png) synthetic browser captures. Preserve Track's approved identity and a prominent readable countdown; the reference is an illustrative target, not permission to invent activity totals or a daily goal.
- [ ] Present selectable study and gym sessions, durations, cycles and optional breaks with compact, accessible controls. Keep sound, vibration, notification and Do Not Disturb choices explicit. Test both themes, realistic mobile widths and short heights; capture updated synthetic states.

## Functional completeness — Partial

- [x] The existing `personal_focus_alarm_v207.js` engine provides a separate local Focus countdown, pause, manual break, resume, minimize, end, alarm and alert preferences. `tests/track-focus-mode.cjs` covers selected browser flows, reload and preservation of a tracked activity.
- [ ] Provide practical study and gym entry and editable duration, retaining the existing timer engine and current activity when Focus changes. Review the reference's cycles / optional automatic break against the saved state and user approval; never silently start, stop or change tracked activities.
- [ ] A synthetic test reproduced approval for an older Focus session overwriting a newer session saved during confirmation. Correct this before completion. Test concurrent changes to saved Focus state, replacement confirmation, rejected and uncertain local-storage writes, malformed state, reload, pause/break accounting and alarm behavior. Preserve existing state and provide accurate, visible feedback rather than asserting that an uncertain write failed.
- [ ] Keep optional sound, vibration, notification requests and Android settings explicit. Do Not Disturb must remain under Android/user control; browser results do not establish native permissions or lock-screen delivery.

## Integration and browser verification — Partial

- [ ] Run the complete Focus browser and model regressions with realistic active and empty workspaces, both themes, navigation, accessibility and reduced viewports. Verify Focus remains independent from Track's saved activities and integrate with existing alerts rather than a second timer engine.
- [ ] Commit and verify current-batch GitHub workflows and the isolated synthetic service after local checks pass.

## Separate release gates

- [ ] Physical Android notifications, sound, vibration, DND, background behavior and system insets.
- [ ] User acceptance.
