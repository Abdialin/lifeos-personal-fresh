# Today Review: readable shortcut and uncertain averages

These are synthetic 393 × 780 browser captures, taken from the same fixture before and after the shortcut layout change. The unreadable activity is supplied through a test-only, read-only adapter; no personal records are used. The supplied visual reference does not depict this exceptional state. For the broader reference and populated Review layout, see the [Review comparison](v1-comparison-current-20261201-review.png).

| Theme | Before | After |
| --- | --- | --- |
| Dark | [Shortcut wraps](v1-review-shortcut-before-dark.png) | [Shortcut on one line](v1-review-shortcut-after-dark.png) |
| Light | [Shortcut wraps](v1-review-shortcut-before-light.png) | [Shortcut on one line](v1-review-shortcut-after-light.png) |

The last unpaired shortcut now takes the full grid row. This keeps the label and arrow together while retaining the other four shortcuts and their existing destinations. The regression test checks 320, 360, 393 and 412 browser pixels, Arial, DejaVu Sans, Liberation Sans and monospace, both themes, hit-testing and 44-pixel targets. It first failed on 320-pixel Arial before the correction. The expanded shortcut test and existing navigation checks passed in the [isolated candidate run](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46578727612).

The shared average calculation now reports an exclusion if unreadable segments could belong to the requested period even when none of their readable portions intersect it. It does not infer a duration or change records. The model test covers boundaries, missing start time, partial records, daylight-saving days and unchanged input. The candidate browser test checks Today and Track warnings through the read-only synthetic adapter and separately verifies that an invalid saved workspace remains intact and enters recovery-blocked mode after reload. The initial browser attempts [one](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46570126374) and [two](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46570636015) failed: first because the application correctly rejected invalid persisted test data, then because the injected reader did not cause a redraw. The final test explicitly checks both behaviors.

All five standard workflows passed on established verification commit `28f6c122c41e98a38dd47cf9aa70a0554ea3729d`; this candidate has its own targeted run. These captures do not complete Review's visual gate, test native Android, or establish user acceptance. Review still has layout and evidence requirements, and Overview, Timeline and Agenda retain their recorded visual differences.

The candidate changed `today_mobile_visual_v272.css` without yet changing its `?v=272` URL in `index.html`. Before any authorized deployment, update or otherwise verify the cache key so installed clients do not retain an older stylesheet.
