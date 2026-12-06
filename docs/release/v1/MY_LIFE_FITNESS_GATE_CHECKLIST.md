# My Life Fitness and body measurements — working acceptance checklist

**4 December, 00:55 UTC:** Visual, Functional and Browser development gates pass on `b27fe74` / synthetic `5152e89`. All five GitHub workflows and hosted Fitness, Hub and health checks passed; the stronger visible-control body edit check passed twice. An earlier programmatic body test timed out; its hidden-control weakness and unproven exact cause remain [documented](../../KNOWN_ISSUES.md). [Hosted screenshots](../../design/my-life/current/v1-fitness-hosted-5152e89-20261204/README.md). Native Android and user acceptance remain pending.

## Integration candidate — 3 December, 22:39 UTC

Separate branch [`9a60514`](https://github.com/Abdialin/lifeos-personal-fresh/commit/9a60514d662f25844b20893a68556ad0b7ae143f) combines the Fitness work with the shared body / workout recovery safeguards. [Fresh direct reference comparison and both-theme synthetic captures](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/mylife-fitness-integration-20261203/docs/design/my-life/current/v1-fitness-integrated-20261203/README.md) document material differences, including plan tabs, repeated library icons and scrolling to Save. Fourteen model cases, 28 focused model / browser scripts, the updated recovery checks and 246 linked assets passed locally; cross-section testing is running. This branch has not been integrated into the verification branch, CI-verified or hosted; no development, native or user gate is claimed yet.

At 23:23 UTC, Fitness Visual and Functional passed locally on `b27fe74` while Browser remained Partial; the later 00:55 checkpoint above supersedes that status. The reproduced running-timer focus shift is corrected locally. The [Fitness reference](../../design/release-v1/06_My_Life/Fitness_nutrition.png) and [functional specification](Prior_remaining_sections_spec.md) remain authoritative; the [current comparison](../../design/my-life/current/v1-fitness-plan-tabs-wip-20261203/README.md) documents remaining differences, including scrolling to workout Save and the use of real saved templates rather than illustrative prebuilt plans. Native Android and user acceptance remain open.

## Baseline and measurable gaps — 3 December, 16:44 UTC

[Populated synthetic dark](../../design/my-life/current/v1-fitness-baseline-20261203/dark.png) and [light](../../design/my-life/current/v1-fitness-baseline-20261203/light.png) were captured at 393 × 780 on application `ee574c3`. The page was 3,491 browser pixels tall. Compared directly with the reference's dedicated Fitness overview, the current screen has two navigation rows, repeated workout / body / history buttons, nested panels and a long dashboard. Its chart and summaries are not yet the reference-shaped compact overview; the two themes, labels and visible controls need a full acceptance check. This is browser evidence only.

A synthetic fixture containing one actual 60-minute workout, one 30-minute `development-seed` workout and one future 35-minute workout showed **3 records / 125 minutes** in the current seven-day Fitness summary; only **1 record / 60 minutes** is current non-example evidence. Original fixture records remained unchanged. The failing regression is preserved on [separate WIP `11cfa1d`](https://github.com/Abdialin/lifeos-personal-fresh/commit/11cfa1d8bbe4fbcacbc05f097d0246bdc23d610c). Future dates and example markers must be excluded consistently, ambiguous records must remain reviewable, and linked timers must not be double-counted. This is distinct from the corrected Hub overview counting and does not certify the Fitness subsection.

## Completion criteria

- [x] **Running timer:** Fitness controls stay in place and remain tappable during an active timer, preserving the timer and any workout draft in both themes and short viewports.

- [x] **Visual:** dedicated compact Fitness overview with reference hierarchy, informative actual weekly chart / summaries and useful routes to workout, history, body and progress; reduce duplicate navigation and nested panels while preserving the Hub and existing routes. Compare current and delivered synthetic mobile screenshots in dark and light, including empty and high-volume states.
- [x] **Evidence:** weekly sessions, duration and average from valid observed records with explicit unknowns; exclude marked examples and future records; preserve current classification and linked-session behavior without inventing data or inflating counts. Reuse the shared Goals / tracking calculation when appropriate; distinguish overlapping or unknown duration. Show progress only for a real applicable user goal.
- [x] **Workouts:** add, inspect, edit and explicitly delete individual workouts; group history by week / day; support linking a completed Track session without creating or duplicating tracked time. Preserve unknown legacy fields and reject duplicate / stale identities and unsafe storage changes.
- [x] **Body:** add, inspect, edit and explicitly delete dated measurements; present actual values, units and trends; preserve raw precision and unknown fields. Show a target only when the user has set one. Retain recovery and all original records.
- [x] **Reference features:** investigate existing exercise / training plan support and deliver real, appropriately scoped controls or document genuinely unavailable functionality; do not fabricate a library or plan. Preserve the existing editor, history and secondary settings until equivalent functionality is verified.
- [x] **Browser / integration:** synthetic tests for empty / populated / high volume, examples, future dates, ambiguous identities, linked / unlinked activities, historical dates, save failure / recovery, reload, both themes, narrow and reduced-height viewports, six-section navigation and unchanged unrelated records. Add meaningful regressions to CI and obtain hosted synthetic verification.
- [ ] **Native Android** and [ ] **user acceptance:** remain separate and pending a safe device test; browser screenshots do not establish either gate.

## Separate evidence WIP — 16:51 UTC

The failing-before [WIP `1200f41`](https://github.com/Abdialin/lifeos-personal-fresh/commit/1200f41a01df9168534b687aa41cb6f9b8945a57) uses shared Goals completed-session evidence. Its synthetic test passed the reproduced sample / future case, linked deduplication, paused and overnight segments, overlapping raw durations, unknown durations, duplicate IDs, missing links and immediate refresh after a confirmed deletion. This is a narrow local correction, not a visual, functional or browser gate pass. It remains separate while Hub CI and hosted verification are completed. Workout editing, the reference-shaped interface and complete regression / integration checks remain open.

## Reference-shaped overview WIP — 17:50 UTC

Separate [WIP `57518e5`](https://github.com/Abdialin/lifeos-personal-fresh/commit/57518e5af5b4b73a86b141b98b282e7a9c082fac) adds a compact Fitness overview with a real weekly count / known recorded duration, a valid user-defined session goal when available, and existing History, Body, Plans and workout routes. [Direct reference and both-theme synthetic captures](../../design/my-life/current/v1-fitness-overview-wip-20261203/README.md) include empty and ambiguous states. The current WIP tests passed evidence, goal and unknown states, 320 × 480 controls, both themes, workout editing / safety, identity, My Life navigation, Overview and six-section responsiveness. The separate guarded workout editor is on WIP `06f8c04`. This is not integrated, hosted or accepted; the existing history / body / plan interfaces, detailed reference screens, exercise library, high-volume and hosted / CI checks remain open.

## Body measurements and safety WIP — 18:09 UTC

Separate WIP `73c9635` has a compact body screen with individually dated values and existing editor / history / trend routes; [both-theme synthetic comparison](../../design/my-life/current/v1-body-measurements-wip-20261203/README.md) includes empty and ambiguous states. WIP `5252ef5` corrects the reproduced example / future trend miscount, and its focused trend, body-screen and existing health-save checks pass locally. These screens remain unintegrated, unhosted and unaccepted. The separate safety-only goal fix is integrated as `e7c453f`; its current CI / hosting remain open.

## History and measurement precision WIP — 18:22 UTC

`ccb3aa9` preserves precise body values through the existing editor; its failing-before / passing-after actual-route test covers both themes and reload. `4b61e69` retains workouts / meals with missing or invalid dates for review without normalizing or changing them; its targeted regression and affected body / workout / health checks passed. Invalid workout dates cannot yet be corrected in the editor. A dedicated history screen is uncommitted and undergoing its broader local checks. No Fitness acceptance gate is claimed.

## Progress-screen WIP — 3 December, 19:45 UTC

Separate WIP `93d2afb` (with readiness follow-up `f718b6a`) presents recorded weight by period, accessible dated values and self-reported exercise summaries without inventing the reference’s percentages or estimated series. Model and both-theme synthetic browser tests passed, including ambiguous / empty states, a saved measurement and reload, and reduced-height controls. [Reference comparison](../../design/my-life/current/v1-fitness-progress-wip-20261203/README.md). Navigation / history / plan regressions passed locally; the WIP is not integrated or deployed and no Fitness gate is passed.

## Measurement trends WIP — 3 December, 20:01 UTC

Separate WIP `6514929` adds selectable recorded weight, body-fat and waist trends, with accurate units / percentage-point changes, dated details and a compact actual exercise summary. Model and both-theme synthetic browser tests passed, including save / reload, ambiguous / empty states and short viewports; related Fitness / Body / Hub tests also passed. [Reference comparison and screenshots](../../design/my-life/current/v1-fitness-measurement-trends-wip-20261203/README.md). Fitness is not integrated or accepted.

## Exercise reference WIP — 3 December, 20:18 UTC

Separate WIP `bd18fbf` contains a 36-item reference across six groups, search, local favourites and explicit addition to an unsaved plan draft. Synthetic model / both-theme browser, plan handoff, stale / corrupt / uncertain favourite and recovery tests passed; related Fitness / plan / navigation / recovery regressions passed. Raw favourites are exported for review but are not automatically restored or cloud-synced. The reference board’s example counts and individual category icons differ. The status-text follow-up `2297173` passed its browser check. [Reference comparison and both-theme screenshots](../../design/my-life/current/v1-exercise-library-wip-20261203/README.md). The subsection is not integrated, deployed or accepted.

## Dedicated workout log WIP — 3 December, 20:32 UTC

Separate WIP `9cd674e` displays the existing canonical workout form on a compact dedicated screen while preserving its draft and restoring the same nodes on exit. Both-theme synthetic tests passed normal / stale / linked saves, timer preservation, reload, small viewport and existing Fitness / health / history / navigation paths. [Reference comparison](../../design/my-life/current/v1-workout-log-wip-20261203/README.md) records missing name, time, individual exercise rows and New / From plan / Repeat flows. This does not pass a Fitness gate.

## Workout identity WIP — 3 December, 20:44 UTC

Separate WIP `f55552a` adds optional user-entered workout name and local clock time to the existing save / history / guarded edit flow. Linked timers preserve their own timing and reject conflicting manual times. Both-theme synthetic normal / stale / linked / conflict, history / edit / reload, reduced viewport and related health / Fitness tests passed. [Reference comparison](../../design/my-life/current/v1-workout-identity-wip-20261203/README.md). Individually editable exercise rows and New / From plan / Repeat remain incomplete; Fitness is not integrated or accepted.

## Workout exercise details and recovery WIP — 3 December, 21:18 UTC

Separate WIP `436efad` / visual evidence `9fa25d6` stages collapsible exercise rows in the existing workout form and commits them with the guarded workout checkpoint. Both-theme browser tests cover invalid / stale saves, reload, editing, unknown values, draft-discard confirmation and 320 × 480 controls. A failing-before test reproduced a divergent backup losing newer workout details; the correction refuses unsafe or duplicate recovery copies and the focused / generic recovery tests passed. Missing-editor and unsupported-format tests preserve existing records; 246 linked assets and the isolated authenticated login / sync regression passed locally. [Reference comparison and screenshots](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/mylife-fitness-wip-20261203/docs/design/my-life/current/v1-workout-exercises-wip-20261203/README.md). The From plan / Repeat flows, full integration, current CI and hosted checks remain incomplete; no Fitness gate is passed.

## Workout plan and repeat WIP — 3 December, 21:32 UTC

Separate WIP `7590833` implements explicit draft-only New / From plan / Repeat, preserving unrelated fields, source plans, previous workouts and timers. Both-theme tests passed cancellation, stale / changed source, changed draft, empty / corrupt / duplicate / unverified states and save / reload; a 30-exercise fixture kept Save reachable at 320 × 480. [Reference comparison and screenshots](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/mylife-fitness-wip-20261203/docs/design/my-life/current/v1-workout-sources-wip-20261203/README.md). Focused workout / recovery and disposable authenticated login / sync passed; broader related checks continue. Device-local exercise-favourite backup / reviewed restore, Fitness integration, CI, hosted verification and all Fitness gates remain open.

## Exercise favourites reviewed recovery WIP — 3 December, 21:44 UTC

Separate WIP `4df23d9` / `dc49276` permits explicit export and selected restoration of exercise favourites from a preferences file or existing recovery bundle. Both-theme synthetic tests cover a real exported bundle, cancellation, stale and unknown identifiers, uncertain writes, unchanged activity history, existing plan preferences and the library. [Secondary-settings evidence](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/mylife-fitness-wip-20261203/docs/design/my-life/current/v1-favorites-recovery-wip-20261203/README.md). Favourites remain device-local unless manually transferred; recovery review is limited to 32 MiB. This is not integrated or hosted. High-volume history / measurement, complete visual comparison, consolidated CI and hosted verification remain open; no Fitness gate is passed.
