# V1 scope and priority boundaries

Updated 2026-12-02 00:35 UTC. This classification organizes the existing approved scope; it does not remove any requirement from [RELEASE_SPEC.md](RELEASE_SPEC.md), [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md), the detailed remaining-sections specification, or the user's master brief. If a later explicit decision changes scope, record that decision and retain the prior requirement's history.

## Critical safety and reliability — required

- Preserve personal records, backup/recovery, original database isolation, Android application identity and permanent signing. Never silently overwrite, merge or delete uncertain records.
- Correct raw-duration, overlap, local-day/DST and cross-section calculations; distinguish unknown, recorded, planned and predicted information. Protect explicit categories and avoid unsupported classifications or scores.
- Guard stale edits and duplicate submissions, preserve failed/uncertain saves, provide a recovery path, and verify reconnect, migration and backup/restore before relying on a durable deployment.
- Prevent inaccessible primary controls, major contrast problems, navigation/keyboard obstruction and unapproved schedule changes. Native-only behavior must be verified on a device, not inferred from browser screenshots.

## Mandatory V1 functionality and integration

- Today: Overview, Timeline, Agenda, Review, activity details and full/partial gap entry as specified; routine checklist and evidence-based actions remain connected to actual records.
- Track: live and concurrent tracking, history, manual entry, edits, Focus and distraction controls; preserve notifications and recovery.
- Plan: all five subsections and four calendar views, tasks, evidence-backed comparisons, conflicts and reviewed planning changes.
- Goals, Insights and My Life: the functionality and subsection structure in the release specification and prior detailed handover, including real targets/units, history, analytics, health records, routines, settings and the honest local-only challenge mode if shared backend support is absent.
- Cross-section consistency, empty/populated/high-volume states, accessible light/dark browser verification, Android verification and user acceptance remain release requirements.

## Required visual and functional corrections

Preserve the approved reference's structure, hierarchy, identity, meaningful colors, major component layout and intended functions. Correct material differences, confusing or fabricated information, unreadable text, inaccessible controls and substantial unnecessary scrolling. Compare real synthetic mobile screenshots in both themes at the specified sizes. A supporting-board mockup can differ in illustrative values, operating-system chrome, necessary safety messages and browser-native date formatting. Record those differences; do not claim unseen designs or require arbitrary pixel identity.

## Optional after V1, only where the approved sources already make them optional

- Journal and reflection ideas, which the release specification explicitly calls optional, may follow core release work.
- Secure real-account social challenges, leaderboards and notifications are later optional features in the master brief; the release still requires honest local-only behavior and privacy, with no fabricated friends or ranks.
- Minor icon, border, spacing and non-material visual polish can be consolidated after acceptance. Do not postpone functional, contrast, usability or data-safety defects as cosmetic.
- Additional automated repair of unusual ambiguous records may be deferred only when the existing record is retained, unsafe mutation is blocked, and a truthful recovery/export path remains. Existing backup/import/recovery capability is still mandatory.

## Execution order

Finish one subsection's defined development gates before changing to another for cosmetic work. If an external workflow is running, record the reason for a temporary switch and return when its results arrive. Reuse still-valid evidence; run focused tests for a change and consolidated regressions at coherent milestones. Native/device and user gates remain separate and cannot block independent browser work, but they remain mandatory for release.
