# Running timer: reviewed earlier finish — local WIP evidence

Captured 4 December 2026 from the separate Track recovery work branch, with entirely synthetic browser-local records. The mock shows the review step for a repeated local time; it is not a native Android screenshot or a hosted deployment. The existing Track sheet's typography, colours and controls are reused. The 320 × 480 captures are scrolled to show the confirmation control; the dialog remains scrollable to its heading.

- [Dark, 393 × 780](dark-393.png) · [Light, 393 × 780](light-393.png)
- [Dark, 320 × 480](dark-320.png) · [Light, 320 × 480](light-320.png)

The original design references do not specify a separate correction dialog. This is a compact recovery extension, not a claim of a pixel comparison against an unseen reference. Local tests exercise explicit review and confirmation, cancellation, stale copies, duplicate and malformed records, both clock-change occurrences and a skipped time, preserving earlier pauses and a second running timer, audit and reload, and rejected / uncertain checkpoints. Full integration, CI, hosted and Android verification remain outstanding. A previous test-fixture edit initially failed before writing any application files; corrected local tests passed. The still-running related regressions must be recorded separately.
