# V1 requirement and reference audit

Reviewed 28 November 2026 against the release specification, original master brief, [reference index](IMAGE_INDEX.md), [prior remaining-section specification](Prior_remaining_sections_spec.md), current source, existing synthetic-browser tests and [visual comparisons](../../design/authenticated-replica/README.md). Today evidence was updated 30 November 2026. This is a working assessment, not release acceptance. The original Plan references are in [the Plan library](../../design/plan/reference/); other primary and supporting references are in the [release library](../../design/release-v1/) and [Today library](../../design/today/reference/). Duplicated Goals/Insights originals are byte-identical to the corresponding primary copies. The current-implementation device captures in the supplied package are evidence, not targets.

**Status vocabulary:** **Implemented / browser-verified** means the named portion has targeted synthetic evidence, not that its entire subsection or a device has passed. **Partial** means some required behavior or presentation exists but the row lists a material omission. **Missing** means the named required behavior or presentation has not been established in the current app. **Unverified** means evidence is insufficient to decide, not that a feature is absent. Counts and percentages in reference images are examples and must not be introduced as user data. The [subsection acceptance matrix](SUBSECTION_ACCEPTANCE.md) tracks visual, functional, browser, Android and user gates separately: browser development can advance once the first three gates pass, while all applicable gates remain required for final release.

## Today — active section

Primary visual targets: [Overview](../../design/today/reference/Overview.png), [Timeline](../../design/today/reference/Timeline.png); Agenda and Review use the [full section board](../../design/today/reference/Full_section_board.png) and [supporting screens](../../design/today/reference/Supporting_screens.png). See the [current synthetic comparisons](../../design/today/COMPARISON.md). Every target must be compared in dark and light populated states at mobile widths and reduced heights; screenshots alone do not establish usability on Android.

| Requirement | Status and evidence / remaining work |
| --- | --- |
| Four tabs, current local date/time, elapsed and remaining local day | Implemented / browser-verified in `tests/today-release-v1.cjs` and theme tests; native insets remain unverified. |
| Live activity, pause/resume/finish and route to Track | Partial: each timer opens details and compact controls have synthetic save-failure/reload and mobile-width coverage. Three or more ongoing timers use an expandable list; one or two keep the existing inline presentation. Full target composition and Android behavior remain open. |
| Day progress, glance, record-based category distribution and plan/task totals | Partial: values use saved records; the target's undefined focus, balance and progress scores must not be fabricated. Visual density and direct drill-down need review. |
| Four day parts, next commitments, priorities and quick actions | Partial: paused segments count as one activity per part, durations are clipped and the first two commitments open details in synthetic tests. All seven quick actions open their existing destinations in `tests/today-overview-shortcuts.cjs` in both themes and reduced heights without writing records; their downstream workflows and the target's first-viewport compactness remain open. |
| Overview populated/empty states, all primary controls and both themes | Partial: existing synthetic tests cover selected paths; a complete action, contrast, long-name and reduced-height audit is open. |
| Day Intelligence supporting screen | Targeted implementation and local browser evidence: [comparison](../../design/today/current/v1-comparison-day-intelligence.png), `tests/today-day-intelligence.cjs` and disposable authenticated gap sync. Cards use actual recorded time, intervals, upcoming commitments, unknown gaps and qualifying overlaps; no unsupported focus, energy or progress scores are generated. Live facts and gap boundaries update with focused-control preservation. This does not pass the overall Overview visual gate or verify Android. |
| 24-hour map, Now, six-hour periods, proportional actual/planned lanes and overlap | Implemented with targeted browser verification in V250 and V1 tests, including local DST examples. `tests/today-timeline-now-hit.cjs` also verifies mouse and simulated-touch selection where the current-time marker crosses planned and ongoing blocks. The [browser integration gate](SUBSECTION_ACCEPTANCE.md#timeline-browser-and-integration-gate) has local synthetic evidence including cross-section persistence and accessibility; the full GitHub browser workflow passed on `a24bc6e`; the later narrow-header refinement awaits its own run. Exact visual match and Android touch remain open. |
| Map label/category colors | Partial: direct SVG controls, fitted multilingual names and category colors have synthetic tests in both themes. A five-item legend fits and is hit-tested above browser navigation at 393 × 780 after compacting the tab rail; denser legends still scroll. `tests/today-timeline-contrast.cjs` checks all fixture category labels plus a plan and a gap when a category is selected, after compositing against the lane, and verifies unchanged geometry. Full visual fidelity, other activity states and native rendering remain open. |
| Accessible short-block list and details | Implemented / browser-verified for 30-second recorded, planned and unlogged intervals, a sub-second record and an ongoing activity in `tests/today-timeline-accessibility.cjs`: second-level labels, keyboard, target geometry, hit testing, text contrast and unchanged synthetic records in both themes and reduced-height browsers. A separate clock-change fixture covers short intervals in a repeated local hour. Native touch and Android accessibility remain unverified. |
| Recorded/planned/active/unlogged details, classification, original history and edit access | Implemented with targeted browser verification: details include full-session context when distinct from the selected interval, saved notes, grouped day-specific overlaps and shared categories; original Track/History/Plan actions remain. The details/gap-entry visual, functional and browser gates have local and targeted GitHub evidence in the [current comparisons](SUBSECTION_ACCEPTANCE.md#activity-details-and-gap-entry-visual-gate). Native and user acceptance remain open. |
| Gap workflow: full, partial and consecutive saves; fresh-boundary validation; context; remaining gap | Implemented / browser-verified by `tests/today-v250*.cjs`, `tests/today-detail-evidence.cjs` and authenticated local replica. An optional explicit category is included in the same guarded save; default leaves classification automatic/reviewable. A later local fixture `tests/today-gap-dst-choice.cjs` covers explicit repeated-hour occurrences, nonexistent local times, fractional untouched boundaries, rollback, stale gaps, consecutive saves and the same elapsed record in Today and Track History after reload. `tests/today-gap-neighbors.cjs` checks expandable names when concurrent activities share either boundary, including local day transitions, escaped text and preservation after an explicit partial save. GitHub verification of this follow-up, Android input and deployed persistence remain unverified. |
| Timeline selected-period accounting and local-day navigation | Implemented / browser-verified for unique/planned totals and selected dates, including DST; full native date-picker and visual checks remain open. |
| Agenda upcoming/earlier commitments, tasks and start/remind actions | Partial: current linked or unverified plans and the next commitment appear together. Start/reminder actions validate the current displayed revision and reject duplicate or unusable identifiers; later plans remain in the journey. A local-day selector browses past and future commitments and tasks with selected browser coverage; non-current routine and habit checks remain review-only. Complete status combinations and target density require review. |
| Agenda unscheduled windows and avoidance of inferred missed commitments | Implemented / browser-verified for overlapping, adjacent and overnight plans in `tests/today-agenda-coverage.cjs`; unverified plans stay unknown. |
| Agenda habits, routines and their history | Partial: scheduled habits and explicitly approved ideal-routine plans have separate checklists; the latter requires an explicit confirmation and creates no tracked time. Existing routine logs remain separate. A custom weekly ideal definition can be created, edited and explicitly removed in Today's routine manager. Today can review and individually approve a selected-day occurrence, then confirm it in its checklist; approval shares the existing rechecks of definitions and conflicts. Ambiguous definitions cannot be individually edited or removed. A limited unreferenced duplicate-ID group can be explicitly reviewed after backup and strict local/sync checks; linked, malformed or otherwise unsafe groups remain blocked. Editing or removing a unique preference preserves plans and recorded sessions. Full recovery coverage and reference fidelity remain incomplete. |
| Review elapsed coverage, unlogged gaps, overlaps and category drill-down | Partial: existing tests cover raw accounting, gap logging, individual overlaps and history; full light/dark and supporting-screen comparison remain open. |
| Day Analysis and category handoff | Targeted implementation and synthetic-browser evidence: [Day Analysis](../../design/today/current/v1-comparison-day-analysis.png) uses recorded category and elapsed-hour totals, explicit saved focus and neutral accounting. Review and Analysis select a Timeline period containing the chosen category, covered by `tests/today-category-jump.cjs` and historical overnight checks. The ring retains its drawn size with less empty vertical space, and the hourly heading is above navigation in a seven-category 393 × 780 fixture. The chart still scrolls and the board does not supply individual Focus or Balance designs; the full Review and Timeline visual gates remain open. |
| Today section headings | Targeted visual and local browser coverage: the selected Overview, Timeline, Agenda or Review title follows the reference while retaining the clock, date, Preview identification and global controls. Narrow screens preserve the full heading for assistive technology. The first viewport, icons, other layouts and complete visual gates remain open. |
| Review expandable recorded intervals | Implemented with local synthetic browser coverage: the selected local day lists individual paused, overnight, concurrent, short and ongoing portions and opens unique activity details. Repeated local hours are distinguished and ambiguous identifiers do not open an arbitrary record. The reference does not illustrate this expanded state; broader Review gates remain partial. |
| Interval classification with ambiguous identities | A synthetic transient duplicate-ID test first showed one interval borrowing another record’s category and precision. The local day model now obtains each interval’s call-local source from the shared engine, retains the original category and precision, preserves raw sums and rejects ambiguous actions. A missing engine association fails closed; original records are not repaired or deleted. Broader visual, cross-section and device gates remain open. |
| Review activity count with ambiguous identities | Implemented with local synthetic browser coverage: a missing or duplicate identity makes the count unavailable with an explanation. Unique pause-separated portions remain a single activity; inspecting the warning does not alter records. Broader Review gates remain partial. |
| Historical classification changes in Daily Summary | A targeted synthetic browser regression first reproduced a stale comparison after correcting a prior-day category in Track History. The selected-day averages now refresh without waiting for the clock, and the original interval and unrelated records are preserved. Category saves keep their own confirmation and change event but no longer display an unrelated finish banner. The full Review and cross-section gates remain partial. |
| Small category durations and shares | Targeted local browser coverage: Overview and Review distinguish a positive share below 1% and an incomplete share above 99%, while Timeline does so at one decimal place. Short totals and category durations use seconds or `<1s`, and the Daily Summary shares the duration formatter. Bars and comparisons retain raw milliseconds. Broader cross-section and visual verification remain open. |
| Today and Track short-duration consistency | Targeted local browser coverage: Track Live, History, Review and distraction summaries now show positive short durations and bounded category shares consistently with Today, without writing records. History's day/week/month portions and sub-second text are covered. Goals, Insights, native and full visual verification remain open. |
| Six-section navigation light/dark contrast | Targeted local browser coverage: the Preview light shell now overrides Track's dark-only inactive navigation color. Selected and inactive labels and icons meet the fixture's contrast thresholds across six sections, both themes and two intercepted origins. Native insets, keyboard and physical-device behavior remain open. |
| Daily Summary comparison presentation | Partial: the heading sits above the chart and its detailed calculation method is available through a keyboard-accessible information control. The comparison context remains visible, and a populated synthetic mobile browser state keeps Share and Export above navigation. Remaining reference differences, additional data states and native sharing still need verification. |
| Review suppresses sub-minute warnings without discarding duration | Implemented with synthetic browser verification in V250 and `tests/today-review-attention.cjs`: raw overlap remains in totals, empty and sub-minute states are neutral, and one-minute pairs remain individually inspectable. The newer follow-up requires its own GitHub run. |
| Review evidence-based next steps, category averages and daily summary | Partial: factual gap, overlap and unverified-plan actions open their underlying records. The existing actions now follow Key takeaways before the detailed completeness sections; the two-category synthetic mobile comparison fits them above navigation, while dense states still scroll. A finished activity with a uniquely linked non-example current plan can also be reviewed when its full active time exceeds that plan by at least one minute; current duration is not presented as a historical target. If there is no unverified plan, the planning action opens Plan Compare without asserting an uncalculated evidence threshold. Explore further contains selected-week per-activity averages computed from raw finished-session portions, with individual History links, and retains shortcuts to Track averages, duration settings, Plan Compare and category-to-History drill-down. The duration action has local synthetic coverage and requires its own GitHub verification. The Daily Summary now shows selected-day raw-duration totals and compares a completed day with eligible recorded days in the previous week. It withholds incomplete or unsafe comparisons, presents sub-minute totals in seconds, offers explicit sharing and aggregate-only JSON export, and has targeted local model, browser and authenticated-server coverage using raw milliseconds. The supporting reference composition, native sharing and broader evidence-backed recommendations remain incomplete. Unsupported scores are not generated. |
| Today Overview task, goal, routine and commitment progress | Partial: synthetic browser coverage checks task and commitment counts, weekly Goals evidence with example/invalid-target exclusion, explicit approved-routine confirmation and reload. A weekly routine preference can be managed and an occurrence reviewed and approved in Today; linked or otherwise unsafe duplicate recovery, broader scheduling and the complete reference composition remain open. |
| Today all actions, data updates, theme, accessibility and persistence | Partial: targeted fixtures exist, including an isolated authenticated local server. Exhaustive current-interface action coverage and deployed Preview remain open. |
| Bottom navigation, timer, dialogs, keyboard and device behavior | Partial: a dedicated sticky Today timer row and selected-action clearance are browser-tested at 360–412 px, including short heights and both themes. Agenda and Review now share a matching in-page timer and retain the sticky fallback for a different or off-screen timer and overnight day-only durations. Other layouts, native system bars, keyboard and device behavior remain unverified. |

## Track

Primary and supporting visual references: [Live](../../design/release-v1/02_Track/Live_tracking.png), [Active session](../../design/release-v1/02_Track/Active_session.png), [History](../../design/release-v1/02_Track/Activity_history.png), [Details](../../design/release-v1/02_Track/Activity_details.png), [Edit](../../design/release-v1/02_Track/Edit_activity.png), [Focus](../../design/release-v1/02_Track/Focus_mode.png), [additional flows](../../design/release-v1/02_Track/Additional_flows.png), [supporting screens](../../design/release-v1/02_Track/Supporting_screens.png), and [section board](../../design/release-v1/02_Track/Full_section_board.png). [Current comparison](../../design/track/README.md).

| Requirement | Status and evidence / remaining work |
| --- | --- |
| Live start/custom, concurrent, switch, pause/resume/finish | Partial: existing engine and `tests/track-live-controls.cjs` cover major browser actions; full reference and all state/error cases remain open. |
| Background, locked screen and persistent native notification | Unverified on a real Android device; browser wall-clock simulation is not native proof. |
| Focus study/gym, controls and alarm settings | Partial: existing countdown, pause/break and preferences work in browser; distinct modes/cycles and automatic breaks are missing, native delivery/permissions unverified. |
| Manual past entry, validation, confirmation and History | Implemented / browser-verified in V250/local replica for selected paths; full duplicate-submit and device forms need final audit. |
| Month→week→day History, filters, search and details | Partial: hierarchy and several period filters work; reference plan coverage/tag filtering and complete visual/device acceptance remain open. |
| Overnight/DST, pauses and raw segment preservation | Partial: targeted synthetic History and interval tests exist; all edits and cross-section cases require final acceptance. |
| Edit/delete, categories, synonyms and distractions | Partial: guarded edits/deletion and representative categories have tests; complete taxonomy, all classifications and user-visible error paths need review. |
| Recovery, backup/import and cross-device integrity | Partial: local synthetic review/restore and conflict tests exist; native picker, hosted durability and real-device recovery unverified. |

## Plan

Primary [Overview](../../design/release-v1/03_Plan/Overview.png), [Calendar](../../design/release-v1/03_Plan/Calendar.png), [Tasks](../../design/release-v1/03_Plan/Tasks.png), [Compare](../../design/release-v1/03_Plan/Compare.png), [Improve](../../design/release-v1/03_Plan/Improve.png); [original five designs](../../design/plan/reference/) and [supplementary board](../../design/release-v1/03_Plan/Supplementary_board.png). [Current comparison](../../design/plan/COMPARISON.md).

| Requirement | Status and evidence / remaining work |
| --- | --- |
| Overview commitments, tasks, workload, conflicts, deadlines, summary | Partial: synthetic connected overview exists; exact visual fidelity, full action and device acceptance remain open. |
| Calendar day/3-day/week/month, details, overlap and recurrence | Partial: local browser checks cover views, DST, short blocks and consent; bulk recurring-series edits and native rendering remain open. |
| Tasks grouped by deadline/completion, priority, CRUD and progress | Partial: existing editor/checkpoint tests cover common CRUD and stale writes; repeating tasks are missing and full visual/device acceptance is open. |
| Compare real/planned/predicted/ideal, 7/14/30-day data | Partial: evidence-gated series and synthetic tests exist; historical ideal-target versioning and full reference/device comparison are open. |
| Improve evidence, unverified commitments, recovery and consent | Partial: guarded review/reschedule paths exist; explicit partial/manual completion and reference composition remain incomplete. |
| Advanced tools and existing functions preserved | Partial: legacy tools are retained, including sample-data protection tests; a complete inventory and all flows need final review. |

## Goals

Primary [Overview](../../design/release-v1/04_Goals/Overview.png), [Create](../../design/release-v1/04_Goals/Create_goal.png), [Improve](../../design/release-v1/04_Goals/Improve.png), [History](../../design/release-v1/04_Goals/History.png), [calculation](../../design/release-v1/04_Goals/Review_calculation.png), [supporting screens](../../design/release-v1/04_Goals/Supporting_screens.png), [release](../../design/release-v1/04_Goals/Release_board.png) and [alternative](../../design/release-v1/04_Goals/Alternative_board.png) boards. [Current comparison](../../design/goals/README.md).

| Requirement | Status and evidence / remaining work |
| --- | --- |
| Overview progress, status, deadline and milestones | Partial: evidence and target validation exist; target status/lifecycle, milestones and reference composition are missing. |
| Create/edit measurable units, recurrence, notes and milestones | Partial: existing editor supports a subset; full units, periods, recurrence, priority/deadlines and milestones need implementation and validation. |
| Pause/resume/archive/delete and preserved historical targets | Missing or unverified as a complete lifecycle; do not infer historical targets from current settings. |
| Details, sessions, manual quantities and no double count | Partial: selected goal evidence tests cover overlaps, quantity and overnight; full detail/editor integration remains open. |
| Improve, two-week review, recommendations, history and milestones | Partial: older review/history exists; goal health, supported recommendations, lifecycle/history and full design remain incomplete. |

## Insights

Primary [original six screens](../../design/release-v1/05_Insights/Original_six_screens.png), [release](../../design/release-v1/05_Insights/Release_board.png) and [alternative](../../design/release-v1/05_Insights/Alternative_board.png) boards. [Current comparison](../../design/insights/README.md).

| Requirement | Status and evidence / remaining work |
| --- | --- |
| Live/History/Review navigation and reference presentation | Missing as the specified architecture; existing analytics are retained and do not establish the target. |
| Live weekly recorded/unique/overlap, count, chart and takeaway | Partial: underlying analytics exist; dedicated target presentation and cross-section consistency need implementation. |
| Activity filters, category cards, named details and individual records | Partial: legacy analytics and Track shortcut exist; specified integrated drill-down and reference screens need verification/implementation. |
| Weekly/monthly/custom history, denominator, weekly/day detail | Missing or unverified as complete current-interface flows; local-day/DST coverage must accompany implementation. |
| Review findings, distractions, next steps, data/reliability | Partial: legacy distraction and evidence views exist; requested structure, transparent thresholds and full editing/navigation remain open. |
| Evidence, privacy, no fabricated scores and unknown time | Partial: selected prediction guards have tests; comprehensive analytics and privacy audit is open. |

## My Life

Primary and supporting [hub](../../design/release-v1/06_My_Life/Release_hub_board.png), [routines/life areas](../../design/release-v1/06_My_Life/Overview_routines_life_areas.png), [fitness/nutrition](../../design/release-v1/06_My_Life/Fitness_nutrition.png), [fitness/nutrition variant](../../design/release-v1/06_My_Life/Fitness_nutrition_variant.png) and [alternative](../../design/release-v1/06_My_Life/Alternative_board.png) boards. [Current comparison](../../design/my-life/README.md). The release specification requires the hub; do not invent missing approved visual details.

| Requirement | Status and evidence / remaining work |
| --- | --- |
| Hub, module navigation and settings | Partial: existing tabs/settings work in part; the required dedicated hub and some destinations are missing. |
| Fitness workouts, plans, library, body measurements and trends | Partial: existing records and some Goals links work; full CRUD, measurements, target design and integration need review. |
| Nutrition meals/photos, targets, water, reminders and trends | Partial: existing workflows and targeted provenance/contrast tests exist; full visual, data and CRUD audit remains open. |
| Habits checklist, frequencies, evidence and Goals linkage | Partial: existing checks and Today bridge have tests; complete frequency, streaks, history and reference presentation remain open. |
| Routines schedules, templates, prayer/Quran and sleep | Partial: logs and history exist; dedicated schedules/checklists and template workflows remain incomplete. |
| Life areas overview, activities, targets and management | Missing or unverified as complete dedicated flows. |
| Friends/challenges, privacy and sharing | Partial: local-only tools exist; authenticated consent-based shared accounts, revocation and privacy controls are not established. |
| Settings, backups, privacy, import/export and offline/reconnect | Partial: existing advanced tools and local recovery tests remain; native and hosted durability/recovery are unverified. |

## Cross-section and supporting references

The four [summary boards](../../design/release-v1/07_Summary/) are supporting orientation, not a source of invented measurements. Across all sections, raw total/unique/overlap, local day length, classification corrections, shared records, offline queues, approved plan changes, backup/recovery and Android navigation must be verified against the [release checklist](RELEASE_CHECKLIST.md). Synthetic local PostgreSQL/TLS migration tests passed on the isolated branch; Neon/Supabase hosted behavior, Preview recovery, redeployment and paid-resource decisions remain unresolved in the [provider evaluation](../../PREVIEW_FREE_POSTGRES_EVALUATION.md). Do not create a provider resource or move personal data without the user's approval. The [historical diagnostic triage](HISTORICAL_DIAGNOSTIC_TRIAGE.md) records all 27 old failures/errors and explicitly identifies genuine current-interface defects already corrected alongside unverified scenarios.

### Review recorded-category action

Partial: a completed day can show a neutral comparison when at least three eligible previous recorded days and both raw-duration thresholds support it. The action states exclusions and uncertainty, opens Daily Summary, and refreshes after a Track History correction. Synthetic tests cover keyboard, themes, reduced heights, reload and unchanged unrelated records. The broader recommendation and visual requirements remain open.

### Linked confirmed-plan evidence

Targeted local implementation and synthetic browser verification: one finished session cannot confirm several plans, and conflicting, missing or duplicated activity references are flagged instead of guessed. A unique link and an independent explicit confirmation still count. Overview, Review and Daily Summary agree, including another day's competing plan. Browsing preserves the original records. Complete Today gates and native-device verification remain open.

### One-sided links and short life-area durations

Targeted synthetic browser evidence: a one-sided activity-to-plan reference remains inspectable but does not imply plan confirmation; an unambiguous forward link can count, while duplicate and conflicting links are withheld. Overview's short Fitness and Nutrition values no longer display zero minutes when Review and Track show positive seconds. Overnight and paused sessions, unchanged records and browser themes are covered; broader Today gates remain partial.

### Short elapsed, remaining and overlap values

Targeted synthetic browser verification: Overview no longer rounds a positive sub-minute day-boundary value or additional overlap to `0m`. Live text updates preserve focused controls, and 23-, 24- and 25-hour local days and a 200-millisecond overlap retain their raw accounting. Broader Overview visual, functional and browser gates remain partial.

### Agenda short-time and browser-prompt behavior

Targeted local browser coverage: short commitments and unscheduled windows show positive seconds, the next commitment and current window update without replacing focused controls on each tick, and scheduled states refresh at the boundary. Repeated local hours are labeled. The existing browser activation prompt shows seconds when needed, refreshes at an approaching start/end and rejects an expired Start action; no plan or activity is changed by viewing. Broader Agenda design and native-notification verification remain open.

Today and Plan Overview use the same read-only link validation for confirmation counts. Activity-only references remain inspectable rather than being treated as proof of completion. Conflicting or duplicated links are withheld and separately flagged in Today; remaining Insights and other cross-section checks are open.

### Confirmation-link validator availability

Today and Plan Overview share the read-only link validator. Plan's UI marks confirmation unavailable if linked evidence cannot be validated rather than presenting a definite zero. The existing manual-confirmation test now also checks the initial unconfirmed state; its post-save requirement is unchanged. Full Insights and other downstream confirmation semantics remain unverified.

### Agenda category icons

Targeted visual and browser evidence: Agenda reuses the existing Track glyph for a commitment's explicit or unambiguously recognized category, falling back to a calendar for ambiguous, marked synthetic or unavailable classification. It reads the original plan without modifying it and refreshes after classification changes. The [synthetic dark/light comparison](../../design/today/current/v1-comparison-agenda-category-icons.png) covers two commitment icons; complete Agenda visual and functional gates remain partial.

### Timeline category selection

Targeted local evidence: an absent category selection is cleared after date changes or explicit Track History classification edits, while a valid selection remains active. Synthetic tests cover both themes, empty and populated days, saved correction and reload, and preservation of original segments and unrelated records. The [scrolled chart comparison](../../design/today/current/v1-comparison-timeline-filter-reset.png) documents an additional state not shown by the reference. This targeted evidence alone did not pass a complete gate.

### Timeline category icons

Targeted local visual and browser evidence: recorded and planned map blocks use the existing category glyphs when the complete label fits, matching an element of the supplied reference. Explicit user categories take precedence; ambiguous and unclassified marked-example plans do not acquire a guessed icon. Keyboard and pointer access, unchanged geometry and records, short and crowded entries, mobile widths and both themes are checked in the synthetic [comparison](../../design/today/current/v1-comparison-timeline-category-icons.png). Other Timeline acceptance criteria remain open.

### Insights plan confirmation evidence

Targeted local model and browser checks now align the detailed Insights verified-plan count with Today and Plan for unique, conflicting, one-sided and explicitly reviewed links. If a needed validator is unavailable, the count is withheld. A synthetic [earlier secondary-report capture](../../design/insights/current/v1-plan-confirmations-dark.png) independently exposed an Other / review omission, subsequently corrected locally; no subsection gate is passed on this evidence.

### Insights Other / review integration

Targeted local evidence: the secondary category report includes Other / review, honors the shared classification and explicit choices, excludes supported marked examples and shows unavailable evidence instead of a fabricated zero. A category disclosure reaches entries outside the first five and opens the all-time filtered Track History for individual correction; totals refresh after save. [Dark](../../design/insights/current/v1-other-review-dark.png) / [light](../../design/insights/current/v1-other-review-light.png) synthetic scrolled captures include a targeted light-contrast correction. Other Insights calculations, primary visual design and complete cross-section gates remain open.

### Timeline functional gate

Passed on the local `af76160` revision after the selected Timeline requirements and synthetic interaction, gap-save, stale-boundary, overlap, precision, high-volume and clock-change regressions passed; the detailed test mapping is in the [acceptance matrix](SUBSECTION_ACCEPTANCE.md#timeline-functional-gate). The visual gate and broader integration/browser gate remain partial; Android and user acceptance remain unverified.


### Activity details and gap-entry visual implementation

Passed locally against the supplied details and add-activity board in both themes, with additional responsive and state captures listed in the [visual gate evidence](SUBSECTION_ACCEPTANCE.md#activity-details-and-gap-entry-visual-gate). The difference in browser-native time formats, the History action and gap-safety guidance are intentional. Device and user acceptance remain separate.

### Overview functional implementation

The Overview functional gate is passed locally for the specified clock, activity, time-accounting, day-part, commitment, task, progress and intelligence actions, with detailed evidence in the [acceptance matrix](SUBSECTION_ACCEPTANCE.md#overview-functional-gate). The [browser integration gate](SUBSECTION_ACCEPTANCE.md#overview-browser-and-integration-gate) also passed locally after cross-section, persistence, accessibility and repeated navigation checks. Its separate visual gate remains partial, and the precise cause of the earlier intermittent scenario is not declared permanently resolved.

### Agenda routine glyphs

Targeted local visual and browser evidence: routine rows share commitment icon classification and retain neutral icons for ambiguous, marked-example and unsafe-ID cases. The [scrolled comparison](../../design/today/current/v1-comparison-agenda-routine-icons.png) is not a complete Agenda visual or functional pass.
