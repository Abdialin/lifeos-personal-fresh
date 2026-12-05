# Synthetic mobile timer and focus verification — 5 December 2026

These 393 × 780 browser captures contain synthetic records only: a running Reading timer, a paused Fitness timer, overlapping earlier activities, plans, tasks and goals. The yellow Preview banner is intentional. They were captured locally after the Plan / Goals timer placement and focus-restoration changes; the later browser-viewport focus adjustment does not change their appearance. They are not native Android screenshots or user approval.

| Section | Dark | Light | Reference |
| --- | --- | --- | --- |
| Plan Overview | [Capture](schedule-dark-393x780.png) | [Capture](schedule-light-393x780.png) | V1 release package `03_Plan/Overview.png` |
| Goals Overview | [Capture](goals-dark-393x780.png) | [Capture](goals-light-393x780.png) | V1 release package `04_Goals/Overview.png` |

The original references show no running-timer row. The delivered state adds one compact row to keep the real timer visible without floating over actions; consequently fewer cards fit above the bottom navigation and some content needs scrolling. Synthetic values and the active timer are illustrative, not reference figures. The row preserves the existing timer controls and does not change records when merely opened or switched. No claim is made that every subsection or the Android keyboard matches the references from these four captures.

The consolidated browser check also captures populated Today, Track, Plan, Goals, Insights and My Life at 320 × 480, 360 × 640, 393 × 780 and 412 × 780 in both themes. The workflow publishes those synthetic screenshots as a short-lived GitHub Actions artifact; the four images here are the permanent focused comparison evidence. Exact-commit CI and hosted verification must be checked separately.

The synthetic-only warning was subsequently compacted to keep reduced-height Today content clear of navigation. These captures predate that banner adjustment; they remain evidence for the timer layout, not pixel-exact evidence of the later notice.
