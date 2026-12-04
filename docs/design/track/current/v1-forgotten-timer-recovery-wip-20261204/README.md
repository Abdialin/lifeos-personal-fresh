# Running timer: reviewed earlier finish — local WIP evidence

Captured 4 December 2026 from the separate Track recovery work branch, with entirely synthetic browser-local records. The mock shows the review step for a repeated local time; it is not a native Android screenshot or a hosted deployment. The existing Track sheet's typography, colours and controls are reused. The 320 × 480 captures are scrolled to show the confirmation control; the dialog remains scrollable to its heading.

- [Dark, 393 × 780](dark-393.png) · [Light, 393 × 780](light-393.png)
- [Dark, 320 × 480](dark-320.png) · [Light, 320 × 480](light-320.png)

The original design references do not specify a separate correction dialog. This is a compact recovery extension, not a claim of a pixel comparison against an unseen reference. Local tests exercise explicit review and confirmation, cancellation, stale copies, duplicate and malformed records (including inconsistent start / end fields), both clock-change occurrences and a skipped time, preserving earlier pauses and a second running timer, audit and reload, and rejected / uncertain checkpoints. Full integration, CI, hosted and Android verification remain outstanding. A previous test-fixture edit initially failed before writing any application files; corrected local tests passed. Related Track live controls, details, pause history, inline timers, two-step correction, uncertain checkpoints, activity-editor clock changes, Today integration and six-section responsive regressions passed locally.

The retained older activity-details timeline initially omitted the reviewed finish (the new targeted test failed). The read-only display now recognizes valid new and legacy recovery audit timestamps and ignores invalid or out-of-range examples; focused tests passed. The original records are not rewritten.
