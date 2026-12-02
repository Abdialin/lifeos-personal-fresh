# Plan Tasks: development-gate checklist

Prepared while Calendar's 2 December GitHub workflows are running. Return immediately to Calendar when they finish or fail; do not count these observations as a passed Tasks gate. The [release specification](RELEASE_SPEC.md), [acceptance matrix](SUBSECTION_ACCEPTANCE.md) and [Tasks reference](../../design/release-v1/03_Plan/Tasks.png) remain authoritative. Preserve the shared Plan Overview, Today, Track, saved records and Android identity.

## Direct reference comparison

- Synthetic, populated 393 × 780 browser captures on application `57839ca`: dark [top](../../design/plan/current/v1-tasks-baseline-dark-top-20261202.png) / [bottom](../../design/plan/current/v1-tasks-baseline-dark-bottom-20261202.png), light [top](../../design/plan/current/v1-tasks-baseline-light-top-20261202.png) / [bottom](../../design/plan/current/v1-tasks-baseline-light-bottom-20261202.png). The fixture uses overdue, today's open and completed, upcoming, other completed and undated tasks; no account or personal records are accessed. The reference's figures are illustrative.
- The common Plan header and five tabs preserve the approved Overview architecture. The task cards and progress ring are present. Material differences include small 12px task names / 10px secondary text, generic square group glyphs and plain priority text instead of the reference's clearer icons and priority chips. The light capture shows poor contrast on the legacy Advanced task tools summary. The extra Anytime group is needed for undated records. The reference does not show these exceptions. Confirm contrast, touch targets and reduced-height behavior with automated measurements, not the screenshots alone.
- The fixture has one open and one completed task due today, but Today shows only the open task; the completed task appears under Completed. The reference shows both within Today and a progress summary. Reconcile this using actual completion data while avoiding duplicate calculations or loss of access to Completed. Treat the selected week's progress and the group labels accurately; verify what changes when the selected week changes rather than implying unrelated lists are filtered.

## Functional completeness — Partial

- [ ] Verify and correct grouping, count / progress denominators and date boundaries, including completed-today tasks, overdue times, unknown completion, undated records, sample records and week navigation. Do not infer completion or use example percentages.
- [ ] Verify add, edit, check / uncheck and confirmed delete, including existing task timing / priority / estimate / notes / reminders, exact field preservation, stale or duplicate identifiers and failed / uncertain saves. Keep the existing advanced controls available with sufficient light/dark contrast.
- [ ] Evaluate the reference's repeat control against the existing model and approved requirements; recurring tasks are not currently supported. Any implementation must preserve previous occurrences, require appropriate consent, and remain compatible with Today and recovery.
- [ ] Verify the behavior of ambiguous identifiers and appropriate recovery review without automatically rewriting records.

## Visual and browser verification — Partial

- [ ] Correct material hierarchy, readability, contrast, spacing, icons and compact group presentation in both themes while preserving working controls and the shared Plan design. Minor cosmetic differences can remain documented under the illustrative-reference standard.
- [ ] Capture fresh populated and empty mobile screenshots, directly compare them with the reference, and test reduced heights, touch access, scroll / navigation clearance and light/dark contrast.
- [ ] Run focused grouping, CRUD, recovery, stale-save, Today integration and reload tests with synthetic data, plus the relevant consolidated CI and hosted checks. Track native Android and user acceptance separately.
