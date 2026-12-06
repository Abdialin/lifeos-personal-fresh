# My Life hub and overview — acceptance checklist

**4 December, 00:55 UTC:** Visual, Functional and Browser development gates pass on `b27fe74` / synthetic `5152e89`. All five workflows and hosted Fitness, Hub, health and repeated visible-control body checks passed. An earlier programmatic body-test timeout and its unproven exact cause remain [documented](../../KNOWN_ISSUES.md). [Hosted screenshots](../../design/my-life/current/v1-hub-hosted-5152e89-20261204/README.md). Native Android and user acceptance remain pending.

**Historical safety assessment, 3 December 22:31 UTC:** `bb92754` refuses ambiguous / duplicate workout identifiers and differing historical backup fields; numeric / missing / mixed-ID, divergent-record, safe restore and Hub tests passed locally using synthetic data. Visual and Functional pass locally, Browser remains Partial pending this commit's CI and hosted verification. Device and user acceptance remain open. [Live checkpoint](../../LIVE_PROGRESS.md).

The first section below records historical discovery; the local Visual and Functional assessments at the end supersede its original gate statuses. The [supplied release hub board](../../design/release-v1/06_My_Life/Release_hub_board.png) and [Overview / Routines / Life Areas board](../../design/release-v1/06_My_Life/Overview_routines_life_areas.png) are the visual targets; the accompanying specification describes My Life's layout as proposed rather than an original historical screen. Example scores and values are illustrative and must not be treated as user data.

## Current evidence

Application `7e135fa` was viewed using only browser-local synthetic data. [Populated dark](../../design/my-life/current/v1-hub-baseline-20261203/populated-dark.png) / [light](../../design/my-life/current/v1-hub-baseline-20261203/populated-light.png) and [empty dark](../../design/my-life/current/v1-hub-baseline-20261203/empty-dark.png) / [light](../../design/my-life/current/v1-hub-baseline-20261203/empty-light.png) were captured at 393 × 780. The current screen exposes a large global header, a five-tab strip and a long overview rather than the reference's compact eight-entry hub and dedicated overview. The existing application already has functioning routines, fitness, nutrition, habits, friends, quick logging, charts and legacy settings that must remain reachable. No Android or user acceptance follows from these browser images.

A [direct hub comparison](../../design/my-life/current/v1-hub-baseline-stable-20261203/hub-comparison.png) uses the supplied reference beside the same populated fixture after the light-theme transition settled. The [first comparison](../../design/my-life/current/v1-hub-baseline-20261203/hub-comparison.png) is retained as historical evidence: it was captured during the theme transition and made the light-mode toggle appear darker than its settled state. A separate browser probe measured the toggle text / background contrast at approximately 8.12:1; this does not establish native contrast or other controls. [Settled dark](../../design/my-life/current/v1-hub-baseline-stable-20261203/populated-dark.png) / [light](../../design/my-life/current/v1-hub-baseline-stable-20261203/populated-light.png) and [empty dark](../../design/my-life/current/v1-hub-baseline-stable-20261203/empty-dark.png) / [light](../../design/my-life/current/v1-hub-baseline-stable-20261203/empty-light.png) preserve the full captures.

The active route coordinates `personal_visual_experience_v5.js`, `personal_life_navigation_v76.js`, `personal_goals_life_visuals_v6.js`, `personal_my_life_focus_v190.js`, `personal_habits_social_timer_v32.js` and existing panels / handlers. The navigation currently places habits under Routines and resolves pending route changes asynchronously. Existing cross-section actions address those routes; preserve them and editor drafts when adding dedicated entry points. This is a discovery map, not permission to remove old code.

## Reproduced sample-evidence defect

The populated fixture contained **one unmarked record and one `source: development-seed` record each** for workouts, meals and personal logs, all dated 26 November 2026 with distinct IDs. The current overview labeled “Recorded evidence” reported **2 workout, 2 meal and 2 routine records**, and its routine chart also showed 2; the expected count of non-example records is 1 for each. Both themes reproduced it. This is inconsistent with the example exclusions used by existing Insights and Goals evidence. Browser reload preserved every source record; no server or personal records were used. `personal_goals_life_visuals_v6.js` currently filters those overview arrays by date without excluding supported sample markers. The My Life batch needs a regression and a read-only evidence correction, not deletion or relabeling of records. Other My Life evidence paths require separate examination before claiming they have the same defect.

## Independent gates

| Gate | Status | Evidence / remaining work |
| --- | --- | --- |
| Visual implementation | Passed locally | [Direct comparison](../../design/my-life/current/v1-overview-routine-20261203/overview-comparison.png) and [both-theme captures](../../design/my-life/current/v1-overview-routine-20261203/README.md) preserve the illustrative hierarchy, hub, period controls, factual chart and quick actions. Unsupported wellbeing scores are not invented. |
| Functional completeness | Passed locally | `c0e17ff` preserves unsupported / precise values and refuses unsafe body recovery copies; local and authenticated loopback tests passed. |
| Integration and browser verification | Passed | `b27fe74` passed all five workflows; synthetic `5152e89` passed hosted Hub, Fitness, health and repeated visible-control body checks. The earlier test timeout remains documented. |
| Native Android | Not started | Actual safe areas, keyboard, gestures and notification behavior require a device. |
| User acceptance | Not started | Focused review follows safe deployment. |

## Next coherent batch after Insights

1. [x] Reproduce the marked-example issue in a dedicated failing regression covering all supported markers and unchanged source records; the separate `8e14bbb` WIP fixes the overview evidence locally. Integration, current CI and deployment remain open.
2. Build the reference-shaped hub and dedicated overview using existing destination handlers, preserving History, forms, settings, old deep links and back behavior. Keep unsupported scores / social functionality explicitly unavailable rather than invented.
3. Capture populated / empty mobile screenshots in both themes, compare with the supplied board, correct material discrepancies, then run focused and consolidated regressions. Do not pass a gate until the batch is integrated and its required evidence exists.

## WIP evidence correction — 3 December, 14:39 UTC

The isolated [My Life WIP `8e14bbb`](https://github.com/Abdialin/lifeos-personal-fresh/commit/8e14bbb) excludes supported example markers from the overview's workout, meal and routine counts without modifying source records. Its test failed on the previous source with 10 instead of 1 and passes after the change in both themes, including example-only data, a duplicate routine ID and reload. Existing My Life navigation / focus, six-section responsiveness and Goals reading checks passed locally. This is one functional correction only; the reference hub / overview, CI, hosted verification, Android and user acceptance remain open.

## Local assessment — 3 December, 16:05 UTC

Integrated application `21c2d2f` matches WIP application `b67b2f7` / screenshot commit `77d3ee1`. It keeps the reference's compact two-column hub and Overview structure while showing actual saved workouts, meals, habit checks and routine records. The period controls, weekly recorded-entry chart, existing editors, connected summaries and guarded scheduled-routine start are functional. The reference's illustrative life-balance percentages have no approved calculation and are deliberately not fabricated. Header typography, icons and extra recovery / evidence context differ; secondary details require scrolling. [Current reference comparison](../../design/my-life/current/v1-overview-routine-20261203/overview-comparison.png) · [routine picker and both-theme states](../../design/my-life/current/v1-overview-routine-20261203/README.md). This local visual pass follows the user's illustrative-reference standard, not pixel perfection.

`my-life-overview-model.cjs`, `my-life-overview-connected.cjs`, `my-life-overview-browser.cjs`, `my-life-hub-example-evidence.cjs`, `my-life-overview-habit-identity.cjs`, `my-life-start-routine.cjs`, `my-life-hub-navigation.cjs`, `my-life-subsections.cjs`, `my-life-navigation-race.cjs`, `six-section-responsive.cjs`, Today planned-start / link safety, Track timer and `authenticated-isolated-v1.cjs` passed in the local WIP / integration checks where relevant; 244 linked assets were served. A 768 px desktop navigation scroll defect and a sticky-tab menu obstruction were reproduced and corrected before the final checks. The 393 × 780 geometry test also verifies all four primary quick actions above the navigation; shorter viewports scroll. A recovery-blocked fixture withholds provisional-empty summaries and keeps the existing export warning visible. No Android or user acceptance follows from these browser results.

At this 16:05 checkpoint Browser remained Partial until the integration commit's GitHub workflows and an authenticated isolated synthetic deployment passed; see the 00:55 update above. Fitness, Nutrition, Habits / Routines, and custom Life Areas / Friends / Settings retain separate incomplete acceptance rows; this hub pass does not certify them.

## Safety correction required — 3 December, 16:17 UTC

The 16:05 local Functional assessment is superseded by a new synthetic reproduction: a delete action on one of two body measurements, workouts or meals sharing an ID removed both matching records. The original personal account and production were not accessed. The failing regression is preserved on [Fitness WIP `9cd132c`](https://github.com/Abdialin/lifeos-personal-fresh/commit/9cd132cb85d2aa32b80322ec4d06a1581064a1d6). This is a preexisting linked-editor defect, but because the hub exposes those editors its Functional gate is Partial until safe identity / stale-record handling and relevant tests pass. The current synthetic port is held from deployment pending the fix.

## Safety correction integrated — 3 December, 16:37 UTC

Application `ee574c3` corrects the reproduced duplicate-ID deletion and stale measurement edit paths. The synthetic regression covers string / numeric ID collisions, empty IDs, explicit confirmation / cancellation, ordinary and stale changes, persistence, rejected / uncertain writes, existing activity preservation and both themes; prior records with ambiguous IDs are not altered or automatically repaired. My Life navigation, detailed routine recovery assertions, tracking recovery and six-section responsive checks passed locally. The earlier full / focused workflows failed at the old direct My Life detail route; corrected tests retain all recovery assertions and also check the new Overview evidence warning. Five current workflows and hosted verification remain pending; the live synthetic service has not received this change.

## Exercise-plan safety integrated — 3 December, 17:32 UTC

The previously reproduced unsupported, duplicate-ID and newer-tab overwrite cases now fail closed on `3841f2b`. Synthetic tests also verify ordinary changes, unknown-field preservation, failed / uncertain saves, cancellation, raw recovery export, preference import / upload review and reload. Existing preference, exercise-transfer, legacy-mirror and reviewed-recovery tests passed locally. Recovery export contains raw plan bytes for manual review; no automatic restoration or atomic protection against uncooperative simultaneous tabs is claimed. CI and hosted verification remain open.

## Weight-goal safety blocker — 3 December, 18:00 UTC

A synthetic fixture reproduced the existing weight-goal save replacing a newer measurement in device storage and removing an unfamiliar goal field. The failing test is preserved in [WIP `5252ef5`](https://github.com/Abdialin/lifeos-personal-fresh/commit/5252ef5). Hub Functional is Partial and its deployment is held while the editor is guarded and verified. No personal or hosted data was used.

## Weight-goal safeguard integrated — 3 December, 18:09 UTC

Application `e7c453f` preserves unfamiliar goal fields, guards save / clear with the existing checkpoint, refuses stale changes and retains failed drafts. Ordinary save / reload, cancellation / clear, stale and uncertain cases, existing health / navigation and recovery tests passed locally. The synthetic port `5e8ecd6` passed isolation and both-theme authenticated loopback checks. Current CI and hosted verification remain open.

## Workout / meal creation blocker — 3 December, 18:37 UTC

Independent synthetic fixtures reproduced workout and meal creation overwriting a newer body measurement in device storage. Failing-before tests are preserved on [WIP `f6a0797`](https://github.com/Abdialin/lifeos-personal-fresh/commit/f6a0797). Hub Functional is Partial and deployment is held. No personal or hosted records were used.

## Nutrition and example utility safety — 3 December, 19:07 UTC

Synthetic water logging and example removal also reproduced stale-device overwrites. The local WIP guards the related Nutrition and example actions; initial focused checks pass. The verification / synthetic ports are being updated and require fresh CI and hosting. Hub Functional remains Partial. No personal or hosted data was used.

## Consolidated safety batch — 3 December, 19:18 UTC

Application `79b29b6` and synthetic port `43af834` preserve newer data through tested workout / meal creation, Nutrition changes and example utilities. Focused local and authenticated loopback tests passed; current CI and hosted verification are pending. Visual and Functional pass locally; Browser remains Partial. No Android or user acceptance is implied.

## Exercise-progress safety blocker — 3 December, 19:20 UTC

An intercepted synthetic test reproduced the existing exercise-progress editor replacing an unsupported historical entry when adding a new one. [Failing WIP test](https://github.com/Abdialin/lifeos-personal-fresh/commit/5ca64d5784054b0b9f9b71d0132850f3c75a6d12). Deployment is held and Functional returns to Partial until its store, raw recovery, stale / duplicate handling and tests are corrected.

## Exercise-progress safeguard integrated — 3 December, 19:34 UTC

Application `cc86b1a` and synthetic port `da74a7d` passed affected local browser / unit / recovery checks and an authenticated both-theme synthetic rehearsal. Unsupported and stale data remains reviewable, uncertain writes are not rolled back automatically, and exact raw exercise bytes are included in recovery export. CI and hosted verification remain open; automatic restoration and simultaneous uncooperative-tab atomicity are not established.

## Hosted gate passed — 3 December, 21:10 UTC

Application `31273ed` passed the [full browser](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47189960128), [focused](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47189960152), [runtime](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47189960300), [mobile](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47189960297) and [presentation](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47189960134) workflows. Synthetic deployment `cdd3dec` passed seven authenticated Hub / routine / health / plan / weight-goal / creation / exercise-progress / Goals-readiness checks in both themes, with unchanged server records and non-GET API writes blocked. [Hosted captures](../../design/my-life/current/v1-hub-hosted-cdd3dec-20261203/README.md) · [local reference comparison](../../design/my-life/current/v1-overview-routine-20261203/overview-comparison.png). Fitness and other My Life rows remain incomplete. Automatic restoration of raw plan / exercise data and atomicity across uncooperative tabs are not established. No native or user acceptance is claimed.

## Body-value preservation blocker — 3 December, 21:56 UTC

Synthetic tests on the verification application and [Fitness WIP `82638b1`](https://github.com/Abdialin/lifeos-personal-fresh/commit/82638b1) reproduced an unsupported historical weight becoming `null` after changing only a waist measurement. No personal records were used. The existing editor needs to preserve unchanged raw values, including precision, and retain stale / failed-write protections before Functional and Browser can pass again. The current synthetic deployment contains the older behavior and remains synthetic-only.

## Body-value safeguard integrated — 3 December, 22:08 UTC

Application `c0e17ff` preserves unchanged raw values and permits deliberate corrections; reviewed recovery refuses divergent, duplicate or ambiguous body records instead of silently losing or duplicating them. Failing-before / passing-after synthetic tests, health / creation / recovery and Hub regressions passed locally. Synthetic port `2c18552` passed isolation and both-theme authenticated loopback checks. Current CI and hosted verification are pending. Conflicting or ambiguous recovery copies require manual review; no personal records were accessed.
