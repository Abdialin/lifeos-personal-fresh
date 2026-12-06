# Six-section candidate visual review — 5 December 2026

These synthetic populated browser screenshots are the top viewport at 393 × 780 from [runtime CI 47579002785](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47579002785), application commit `25d083783745644a6545f4e47e80df40aeae9b9b`. [Extraction workflows](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47581391790) and [47581723531](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47581723531) retrieved those exact images. No personal data appears.

| View | Supplied reference | Dark browser | Light browser |
| --- | --- | --- | --- |
| Plan Overview | [Reference](../../../plan/reference/01_Plan_Overview.png) | [Screenshot](schedule-dark-393x780.png) | [Screenshot](schedule-light-393x780.png) |
| Goals Overview | [Reference](../../../release-v1/04_Goals/Overview.png) | [Screenshot](goals-dark-393x780.png) | [Screenshot](goals-light-393x780.png) |
| Track Live | [Reference](../../../release-v1/02_Track/Live_tracking.png) | [Screenshot](tracking-dark-393x780.png) | [Screenshot](tracking-light-393x780.png) |
| Insights Live | [Reference](../../../release-v1/05_Insights/Release_board.png) | [Screenshot](analytics-dark-393x780.png) | [Screenshot](analytics-light-393x780.png) |
| My Life Hub | [Reference](../../../release-v1/06_My_Life/Release_hub_board.png) | [Screenshot](life-dark-393x780.png) | [Screenshot](life-light-393x780.png) |

Both themes retain the section tabs, compact summary cards, mint selection and six-section navigation. A live-timer strip appears above the content, which is not shown in the illustrative references. Plan's chart and primary cards are present, but its conflicts, deadlines and weekly summary extend below the initial viewport. Goals presents a recorded-evidence summary and individual progress cards; it does not invent the illustrative reference's unsupported overall progress, and fewer cards fit above the navigation. The screenshots use different synthetic data from the references.

Track keeps the live session, concurrent session and navigation hierarchy, while its daily totals use recorded evidence rather than the illustrative target values. Insights retains the summary ring and seven-day chart, with additional timer context and scrolling. My Life retains the eight-area grid; its live timer remains dark in the light screenshot, an inconsistency reproduced by [focused test 47582020047](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47582020047). The scoped correction passed [focused run 47582204059](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47582204059). These original screenshots are preserved; the corrected synthetic [dark](my-life-timer-dark.png) and [light](my-life-timer-light.png) captures were reviewed from WIP `331564f`. The integrated application candidate is `3eed885` and still needs exact-commit CI.

This review covers only the top viewport of these five sections. It does not by itself establish every control's reachability, the remaining subsections, physical Android keyboard or system-inset behavior, or a new acceptance gate. The full browser workflow on this candidate separately failed a manual-save wording check; see [live progress](../../../../LIVE_PROGRESS.md).
