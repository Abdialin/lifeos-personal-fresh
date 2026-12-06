# Asset preload: six-section visual preservation

Captured 4 December 2026 in an offline synthetic browser at 393 × 780 with a fixed clock and the same populated records. “Before” uses application `e448888`; “after” uses the generated preload block in `d292495`. Both themes, all six navigation destinations and unchanged synthetic records were checked. These are before / after regression captures, not substitutes for the approved-reference comparisons or native Android verification.

| Section | Dark before / after | Light before / after |
| --- | --- | --- |
| Today | [Before](dark-before-dashboard.png) · [After](dark-after-dashboard.png) | [Before](light-before-dashboard.png) · [After](light-after-dashboard.png) |
| Track | [Before](dark-before-tracking.png) · [After](dark-after-tracking.png) | [Before](light-before-tracking.png) · [After](light-after-tracking.png) |
| Plan | [Before](dark-before-schedule.png) · [After](dark-after-schedule.png) | [Before](light-before-schedule.png) · [After](light-after-schedule.png) |
| Goals | [Before](dark-before-goals.png) · [After](dark-after-goals.png) | [Before](light-before-goals.png) · [After](light-after-goals.png) |
| Insights | [Before](dark-before-analytics.png) · [After](dark-after-analytics.png) | [Before](light-before-analytics.png) · [After](light-after-analytics.png) |
| My Life | [Before](dark-before-life.png) · [After](dark-after-life.png) | [Before](light-before-life.png) · [After](light-after-life.png) |

Eleven pairs were pixel-identical. The light Today pair differed at 11 of 306,540 pixels in a small header region, by no more than one value per colour channel. The first image-analysis command failed because its histogram values were incorrectly unpacked; the corrected comparison produced these results. This is a single browser fixture and does not establish performance or visual fidelity on a phone. The [performance experiment](../../../performance/ASSET_PRELOAD_EXPERIMENT_20261204.md), exact-commit CI, hosted verification and user acceptance remain separate.
