# My Life hub and overview — discovery checklist

This is read-only discovery during the preceding Insights History CI wait, not a change of section priority or a passed gate. The [supplied release hub board](../../design/release-v1/06_My_Life/Release_hub_board.png) and [Overview / Routines / Life Areas board](../../design/release-v1/06_My_Life/Overview_routines_life_areas.png) are the visual targets; the accompanying specification describes My Life's layout as proposed rather than an original historical screen. Example scores and values are illustrative and must not be treated as user data.

## Current evidence

Application `7e135fa` was viewed using only browser-local synthetic data. [Populated dark](../../design/my-life/current/v1-hub-baseline-20261203/populated-dark.png) / [light](../../design/my-life/current/v1-hub-baseline-20261203/populated-light.png) and [empty dark](../../design/my-life/current/v1-hub-baseline-20261203/empty-dark.png) / [light](../../design/my-life/current/v1-hub-baseline-20261203/empty-light.png) were captured at 393 × 780. The current screen exposes a large global header, a five-tab strip and a long overview rather than the reference's compact eight-entry hub and dedicated overview. The existing application already has functioning routines, fitness, nutrition, habits, friends, quick logging, charts and legacy settings that must remain reachable. No Android or user acceptance follows from these browser images.

A [direct hub comparison](../../design/my-life/current/v1-hub-baseline-stable-20261203/hub-comparison.png) uses the supplied reference beside the same populated fixture after the light-theme transition settled. The [first comparison](../../design/my-life/current/v1-hub-baseline-20261203/hub-comparison.png) is retained as historical evidence: it was captured during the theme transition and made the light-mode toggle appear darker than its settled state. A separate browser probe measured the toggle text / background contrast at approximately 8.12:1; this does not establish native contrast or other controls. [Settled dark](../../design/my-life/current/v1-hub-baseline-stable-20261203/populated-dark.png) / [light](../../design/my-life/current/v1-hub-baseline-stable-20261203/populated-light.png) and [empty dark](../../design/my-life/current/v1-hub-baseline-stable-20261203/empty-dark.png) / [light](../../design/my-life/current/v1-hub-baseline-stable-20261203/empty-light.png) preserve the full captures.

The active route coordinates `personal_visual_experience_v5.js`, `personal_life_navigation_v76.js`, `personal_goals_life_visuals_v6.js`, `personal_my_life_focus_v190.js`, `personal_habits_social_timer_v32.js` and existing panels / handlers. The navigation currently places habits under Routines and resolves pending route changes asynchronously. Existing cross-section actions address those routes; preserve them and editor drafts when adding dedicated entry points. This is a discovery map, not permission to remove old code.

## Reproduced sample-evidence defect

The populated fixture contained **one unmarked record and one `source: development-seed` record each** for workouts, meals and personal logs, all dated 26 November 2026 with distinct IDs. The current overview labeled “Recorded evidence” reported **2 workout, 2 meal and 2 routine records**, and its routine chart also showed 2; the expected count of non-example records is 1 for each. Both themes reproduced it. This is inconsistent with the example exclusions used by existing Insights and Goals evidence. Browser reload preserved every source record; no server or personal records were used. `personal_goals_life_visuals_v6.js` currently filters those overview arrays by date without excluding supported sample markers. The My Life batch needs a regression and a read-only evidence correction, not deletion or relabeling of records. Other My Life evidence paths require separate examination before claiming they have the same defect.

## Independent gates

| Gate | Status | Remaining work |
| --- | --- | --- |
| Visual implementation | Partial | Implement the compact hub, dedicated overview, module hierarchy and back navigation against the supplied references in both themes. Avoid fabricating a life-balance score or user progress shown only as an example. |
| Functional completeness | Partial | Provide working Overview, Routines, Fitness, Nutrition, Habits, Life Areas, Friends & Challenges and Settings entry points; preserve existing forms, drafts, editor / history / recovery paths and honest unavailable states. Correct example evidence and connect summaries / quick actions to real data. |
| Integration and browser verification | Partial | Synthetic empty / populated / marked-example / invalid states, focus and drafts, six-section and deep-link navigation, no record mutations on viewing, reload, short heights, touch targets and both themes; run relevant CI and isolated hosted checks. |
| Native Android | Not started | Actual safe areas, keyboard, gestures and notification behavior require a device. |
| User acceptance | Not started | Focused review follows safe deployment. |

## Next coherent batch after Insights

1. [x] Reproduce the marked-example issue in a dedicated failing regression covering all supported markers and unchanged source records; the separate `8e14bbb` WIP fixes the overview evidence locally. Integration, current CI and deployment remain open.
2. Build the reference-shaped hub and dedicated overview using existing destination handlers, preserving History, forms, settings, old deep links and back behavior. Keep unsupported scores / social functionality explicitly unavailable rather than invented.
3. Capture populated / empty mobile screenshots in both themes, compare with the supplied board, correct material discrepancies, then run focused and consolidated regressions. Do not pass a gate until the batch is integrated and its required evidence exists.

## WIP evidence correction — 3 December, 14:39 UTC

The isolated [My Life WIP `8e14bbb`](https://github.com/Abdialin/lifeos-personal-fresh/commit/8e14bbb) excludes supported example markers from the overview's workout, meal and routine counts without modifying source records. Its test failed on the previous source with 10 instead of 1 and passes after the change in both themes, including example-only data, a duplicate routine ID and reload. Existing My Life navigation / focus, six-section responsiveness and Goals reading checks passed locally. This is one functional correction only; the reference hub / overview, CI, hosted verification, Android and user acceptance remain open.
