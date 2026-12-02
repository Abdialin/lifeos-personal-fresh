# Plan Concept A+ visual comparison

Plan Compare’s 2 December visual batch was compared with the [approved illustrative reference](../release-v1/03_Plan/Compare.png): [dark top](current/v1-compare-final-past-dark-top-20261202.png) / [bottom](current/v1-compare-final-past-dark-bottom-20261202.png), [light top](current/v1-compare-final-past-light-top-20261202.png) / [bottom](current/v1-compare-final-past-light-bottom-20261202.png), and empty [dark](current/v1-compare-empty-final-dark-20261202.png) / [light](current/v1-compare-empty-final-light-20261202.png). The duplicate heading and an unreadable light-mode advanced disclosure were corrected; range / period targets are 44px. The values come from synthetic evidence and configured routines. Five Plan tabs, two-row mobile range controls, omitted category icons, truthful evidence notes, the accessible values table and a short scroll are documented differences. Visual passes locally under the user’s illustrative-target standard; Function / Browser, Android and user acceptance remain separate. [Checklist](../../release/v1/PLAN_COMPARE_GATE_CHECKLIST.md).

The [dark](current/v1-duplicate-identity-dark.png) and [light](current/v1-duplicate-identity-light.png) browser captures show an additional safety state: Plan's detail sheet refuses to choose between records with a shared identifier. The supplied design does not depict this exceptional state. The sheet retains a readable explanation and Close control; no record is changed. This is not acceptance of the complete Plan design.

Plan Overview’s 2 December batch was compared directly with the [release reference](../release-v1/03_Plan/Overview.png): [current dark](current/v1-overview-gate-final-dark.png), [current light](current/v1-overview-gate-final-light.png), and [scrolled summary](current/v1-overview-gate-final-bottom.png). Its visual, functional and browser development gates passed on `db699f8` under the user’s illustrative-target standard, including corrected focused / full CI and hosted synthetic verification. Later Calendar changes need their own CI. The accessible [daily values table](current/v1-overview-values-known-light.png) adds a disclosure and a short scroll at 393 × 780. The reference’s percentages and trend arrows are omitted when unsupported; labels, icons and proportions differ. Android appearance and user acceptance are not established. [Checklist and tests](../../release/v1/PLAN_OVERVIEW_GATE_CHECKLIST.md).

A crowded synthetic Overview was also checked with 96 tasks, 14 overlapping plans and 10 concurrent recorded sessions: [dark](current/v1-overview-high-volume-dark.png) · [light](current/v1-overview-high-volume-light.png). Its compact cards and Tasks handoff remain usable at tested browser sizes; more scrolling is necessary for longer names.

The original images below were supplied by the user on 26 November 2026; their values are illustrations. Delivered captures use realistic synthetic records at 393×780 in an intercepted local browser. They do not show the user's history or establish Samsung/WebView behavior.

| Subsection | Approved reference | Delivered dark browser capture | Delivered light browser capture |
| --- | --- | --- | --- |
| Overview | ![Overview reference](reference/01_Plan_Overview.png) | ![Overview delivered](current/overview.png) | ![Overview light](current/overview-populated-light.png) |
| Calendar | ![Calendar reference](reference/02_Plan_Calendar.png) | ![Calendar delivered](current/calendar.png) | ![Calendar light](current/calendar-light.png) |
| Tasks | ![Tasks reference](reference/03_Plan_Tasks.png) | ![Tasks delivered](current/tasks.png) | ![Tasks light](current/tasks-light.png) |
| Compare | ![Compare reference](reference/04_Plan_Compare.png) | ![Compare delivered](current/compare.png) | ![Compare light](current/compare-light.png) |
| Improve | ![Improve reference](reference/05_Plan_Improve.png) | ![Improve delivered](current/improve.png) | ![Improve light](current/improve-light.png) |

The separately hosted synthetic Calendar series editor passed both-theme preview / conflict / consent / reload checks on demo `2cb387b` porting application `57839ca`: [dark](current/v1-hosted-calendar-series-edit-dark.png) · [light](current/v1-hosted-calendar-series-edit-light.png). It is an extra compact review sheet, not shown by the illustrative reference. Earlier / inactive plans are retained; linked or ambiguous cases remain limited to safe individual or recovery review. Full browser CI passed on `57839ca`; later application changes need their own regression, and native appearance and user acceptance remain open.

Calendar’s local correction shows an [unplaceable-plan warning](current/v1-calendar-unplaced-dark.png) ([light](current/v1-calendar-unplaced-light.png)) and uses Today to reach the current time while keeping scheduled prompts and day headings separate ([dark](current/v1-calendar-today-dark.png), [light](current/v1-calendar-today-light.png)). This exceptional warning is not shown in the illustrative reference. An eligible single planned occurrence can now be edited after explicit review; [dark](current/v1-calendar-edit-dark.png) · [light](current/v1-calendar-edit-light.png). Linked or unsupported plans remain read-only in this editor. A locally tested future-series editor now previews eligible changes and conflicts before explicit approval: [dark](current/v1-calendar-series-edit-dark.png) · [light](current/v1-calendar-series-edit-light.png). It is an additional compact safety sheet not shown by the reference; its text and scroll density differ. Focused / full CI and hosted synthetic checks passed on `57839ca`; Android and user acceptance remain open.

Fresh populated browser captures after the compact-week batch: [dark](current/v1-calendar-gate-populated-dark.png) · [light](current/v1-calendar-gate-populated-light.png); empty: [dark](current/v1-calendar-gate-empty-dark.png) · [light](current/v1-calendar-gate-empty-light.png); current-time view: [dark](current/v1-calendar-today-dark.png) · [light](current/v1-calendar-today-light.png). Regular weeks show all seven 44px day headings at 393px, as in the reference’s seven-column hierarchy. The first viewport shows the upper portion of the full 24-hour map and the current-time control scrolls to now; the reference illustrates a cropped workday. At 320px or during a clock-change week, the map can scroll horizontally. Short and overlapping names are truncated, with full names in the accessible list. Illustrative completion statistics are not invented. These differences are accepted locally under the user’s illustrative-reference standard; CI, hosted verification of this new layout, Android and user acceptance remain separate.

The shared Plan header, five tabs, navy cards and mint selection follow the existing Overview. The Calendar week view uses compact day columns and can scroll horizontally at narrow widths or during clock changes;  it displays the full local day, so more vertical scrolling is needed than in the illustrative cropped reference. Very short blocks also appear in an expandable list. On a clock-change day, geometry uses the actual day length and an adjacent time scale appears if the shared scale differs. Repeated times are marked a/b, while activity details include the applicable UTC offset.

The day headings now remain visible during vertical map scrolling and track the timeline during horizontal swipes in browser tests. The captures below show the scrolled state with synthetic overlapping and short records. Native Android safe areas and scrolling are still unverified.

![Calendar sticky headings, dark browser capture](current/v1-calendar-sticky-dark.png)
![Calendar sticky headings, light browser capture](current/v1-calendar-sticky-light.png)

The Calendar editor now presents an explicit first / second occurrence and UTC offset when a local time repeats. Synthetic browser captures: [dark](current/v1-calendar-dst-edit-dark.png) · [light](current/v1-calendar-dst-edit-light.png). This exception state is not depicted in the reference; it uses the same compact sheet and protects the original timestamp. CI, hosted and native verification of this new control remain separate.

The following browser captures show the separate clock-change scale with synthetic records. It narrows the affected day’s blocks, which remain available in the item list; legibility on an Android device is still unverified.

![Spring clock change, dark browser capture](current/v1-calendar-dst-spring.png)
![Autumn clock change, dark browser capture](current/v1-calendar-dst-autumn.png)
![Autumn clock change, light browser capture](current/v1-calendar-dst-autumn-light.png)
![Half-hour clock change, dark browser capture](current/v1-calendar-dst-half-hour.png)

The planned-activity details sheet uses the selected theme and asks for explicit in-app confirmation before marking an activity skipped. This retains the original plan and does not create a tracked session. The following synthetic captures show the light sheet and the dark and light confirmation dialogs; device rendering is unverified.

![Activity details, light browser capture](current/v1-skip-light-details.png)
![Skip confirmation, dark browser capture](current/v1-skip-dark.png)
![Skip confirmation, light browser capture](current/v1-skip-light.png)

Repeating a planned activity shows the occurrence list and asks for in-app confirmation before saving; the approved dates and conflicts are rechecked. The reference does not depict this confirmation, and its native-device presentation remains unverified.

![Recurring-plan confirmation, dark browser capture](current/v1-series-consent-dark.png)
![Recurring-plan confirmation, light browser capture](current/v1-series-consent-light.png)

The browser can show a planned reminder and the Start now dock at once. This synthetic capture shows their positions; notification delivery and layout on an Android device are not established.

![Reminder and Start now dock, browser capture](current/v1-reminder-activation.png)

Tasks’ visual gate passed locally under the illustrative-reference standard after the shared header changed to the subsection title, removing a repeated heading. [Populated dark](current/v1-tasks-gate-final-dark-top-20261202.png) · [light](current/v1-tasks-gate-final-light-top-20261202.png); empty [dark](current/v1-tasks-gate-empty-dark.png) · [light](current/v1-tasks-gate-empty-light.png); [320px dark](current/v1-tasks-week-control-dark-320.png) · [light](current/v1-tasks-week-control-light-320.png). The reference’s ring / cards / groups are present; Anytime is an additional group for undated tasks, the task editor is a sheet, and longer populated lists need a short scroll. Unsupported illustrative figures are not inserted. Browser CI, reminder functionality, hosted / native checks and user acceptance remain separate.

The current Tasks readability / completed-today batch has synthetic [dark](current/v1-tasks-today-dark.png) · [light](current/v1-tasks-today-light.png) captures. It brings completed tasks due today into the Today group, adds a real completion summary, improves type and touch targets, uses outline icons and priority chips, and fixes the light advanced-tools contrast. Completed retains its count and explains that today's completed items appear above instead of duplicating controls. The shared Plan header, additional Anytime group, scrollable editor and reference illustrations still differ; recurring tasks, full CI, hosted / Android verification and user acceptance remain open.

Tasks retains a separate Anytime group for records without valid dates. The percentage is calculated from non-example tasks due or completed in the selected week. Its integrated Create/Edit task sheet follows the reference's compact task fields and uses the existing workspace checkpoint; the original full controls remain under Advanced task tools. The sheet supports a date, optional deadline or scheduled time, priority, life area, optional estimate and notes. It checks for intervening edits and requires confirmation before deletion. Compare shows real recorded and planned time, evidence-based pattern projections and existing ideal routines, with an accessible daily-values table. It does not present the reference's illustrative statistics as real results; the ideal ratio is withheld for a period that has not ended. Category bars sum durations and may count overlaps. Improve shows only supported findings and links to the existing review and approval flows. No plan changes are applied automatically.

The V1 supporting board shows a full-page task editor and repeat control. The local editor remains a scrollable sheet and now provides a finite daily / weekly / monthly repeat, date preview and explicit confirmation: [dark](current/v1-task-repeat-dark.png) · [light](current/v1-task-repeat-light.png). It does not automatically renew beyond the chosen end date or edit a whole task series. The original task list supplies completion controls; the sheet does not duplicate them. These synthetic browser captures do not establish Android keyboard, safe-area or device behavior; CI and hosted verification remain pending.

![Create task, dark browser capture](current/v1-task-editor-dark.png)
![Edit task, dark browser capture](current/v1-task-editor-edit.png)
![Create task, light browser capture](current/v1-task-editor-light.png)

Compare now includes a labeled, data-scaled daily-hours axis and averages. The recorded average divides by the elapsed calendar days in the selected period, including today so far where applicable; the other available series use the selected days. An unconfigured ideal schedule and a future period’s recorded time are shown as unavailable, including in category rows. Evidence-based cards show a highest recorded day, a prior-period change only after the selected period ends with at least one minute recorded previously, and an ideal-time difference only where an ideal is configured. They describe recorded time, not productivity or proof that plans were completed. The three ratios use unique durations, are withheld until a period has ended, and are labeled as comparisons rather than completion. Ideal routines are the current configuration applied to the selected period; historical target changes are unavailable.

![Compare, dark browser capture](current/v1-compare-dark.png)
![Compare, light browser capture](current/v1-compare-light.png)
![Compare insight cards, dark browser capture](current/v1-compare-dark-insights.png)

Full-page captures are also available in `current/v1-compare-dark-full.png` and `current/v1-compare-light-full.png`. A stitched full-page browser capture places the fixed bottom navigation partway down the image; it is not a screenshot of the navigation's position after scrolling.

Improve's duration cards now show the actual active duration and the median and sample count for eligible earlier same-named sessions. They do not infer a missed commitment or automatically change a record. The visible Review action opens the original activity, with a separate full list for larger volumes. For a confirmed shortfall, a commitment selector and four recovery choices open the existing reviewed-commitment sheet; preview and in-app consent remain mandatory. This is a longer flow than the reference's single-screen layout, and the illustrative percentage recommendations are not fabricated.

![Improve, dark browser capture](current/v1-improve-dark.png)
![Improve, light browser capture](current/v1-improve-light.png)
![Improve recovery choices, dark browser capture](current/v1-improve-dark-recovery.png)
![Recovery decision, dark browser capture](current/v1-improve-dark-decision.png)
![Recovery decision, light browser capture](current/v1-improve-light-decision.png)
![Recovery confirmation, light browser capture](current/v1-improve-light-consent.png)

The screenshots intentionally differ in content and numbers, may require scrolling, and omit unsupported ratios and suggestions. Calendar future-series editing is limited to uniform, unlinked, unambiguous existing occurrences; earlier or inactive occurrences remain unchanged and exceptions need individual or recovery review. Device rendering, native system insets, keyboard behavior and final visual acceptance remain unverified.
