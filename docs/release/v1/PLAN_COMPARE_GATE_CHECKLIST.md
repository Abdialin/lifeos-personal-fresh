# Plan Compare: development-gate checklist

Prepared while the Tasks focused / full GitHub workflows run. Return to Tasks immediately when they finish or fail; native Android and user acceptance remain separate. The [release specification](RELEASE_SPEC.md), [acceptance matrix](SUBSECTION_ACCEPTANCE.md) and [approved Compare reference](../../design/release-v1/03_Plan/Compare.png) remain authoritative. Example values in the reference are illustrative.

## Visual implementation — Partial

- [ ] Capture and compare realistic, populated 393 × 780 browser states in both themes, including recorded, planned, sufficiently evidenced predicted and configured ideal data, and empty / insufficient-evidence states.
- [ ] Preserve the shared Plan hierarchy while removing the duplicate Plan / Compare heading and correcting material differences in chart, cards, category rows, spacing and reduced-height layout. Retain the accessible daily-values table and avoid fabricating reference figures. Document reasonable remaining differences rather than pursuing pixel-perfect matching.
- [ ] Verify readable labels, contrast, touch targets, overflow and navigation clearance at 320–412px and reduced viewport heights.

The existing [dark baseline](../../design/plan/current/v1-compare-dark.png) and [light baseline](../../design/plan/current/v1-compare-light.png) show the current structural direction; they predate the latest focused data correction. They show a duplicate heading and more scrolling than the reference. A fresh representative synthetic comparison is still required.

## Functional completeness — Partial

- [ ] Verify 7 / 14 / 30-day range and period navigation, raw unique recorded / planned calculations, daily axes and values, category sums including overlap disclosure, and current-period / future unavailable states.
- [ ] Verify prediction evidence thresholds, ideal routine validation, clock changes, no historical target invention, completion ratios and evidence-backed insight actions. Keep the four schedule types distinct and never infer that untracked activity was missed.
- [x] A synthetic model test reproduced a partial planned total when an active saved plan had unreadable times. The correction withholds daily, aggregate and category planned values if any saved plan cannot be placed or the validator is unavailable; the existing Agenda review route remains available when a specific saved plan needs review. Recorded time stays visible and saved records are not modified. The model and both-theme 320 / 393px browser tests passed locally, including cancelled plans, validator failure, category / chart / table disclosure and review navigation. [Dark](../../design/plan/current/v1-compare-unplaced-dark.png) · [light](../../design/plan/current/v1-compare-unplaced-light.png). Broader functional acceptance is still open.

## Integration and browser verification — Partial

- [ ] Run current focused / full GitHub workflows, relevant cross-section / authenticated-browser tests and hosted synthetic verification after the complete Compare batch. Preserve Today, Track and prior Plan gates; native Android and user acceptance remain separate.
