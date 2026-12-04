# Fitness — hosted synthetic evidence

These 393 × 780 captures are from the isolated synthetic Render service on application tree [`b27fe74`](https://github.com/Abdialin/lifeos-personal-fresh/commit/b27fe748b834100cd72310d120f1e7cae253), synthetic deployment [`5152e89`](https://github.com/Abdialin/lifeos-personal-fresh/commit/5152e896f8807b345e2ed8d59db06a15b8219ee1). All records were generated in the browser for the tests; no personal records were used. The [approved Fitness / Nutrition reference](../../../release-v1/06_My_Life/Fitness_nutrition.png) and [direct local comparison](../v1-fitness-plan-tabs-wip-20261203/README.md) remain the visual authority.

| Screen | Dark | Light |
| --- | --- | --- |
| Fitness, populated | [View](fitness-dark-populated.png) | [View](fitness-light-populated.png) |
| Fitness, empty | [View](fitness-dark-empty.png) | [View](fitness-light-empty.png) |
| Body measurements | [View](body-dark-populated.png) | [View](body-light-populated.png) |
| Training plans | [View](plans-dark-populated.png) | [View](plans-light-populated.png) |
| Exercise library | [View](library-dark-populated.png) | [View](library-light-populated.png) |
| Log workout | [View](workout-dark-populated.png) | [View](workout-light-populated.png) |

All five GitHub workflows for `b27fe74` passed. The hosted Fitness test passed in both themes for populated / empty evidence, plan tabs, active timers, workout save / history / reload, library and body routes; synthetic API writes were blocked and server state remained unchanged. A separate body-value hosted test initially timed out on a second edit. An instrumented rerun found that the original harness invoked a hidden control; a [stronger visible-control test](https://github.com/Abdialin/lifeos-personal-fresh/commit/45fc00aa7835db7283bb0968bc2bd9f36044ea72) passed twice with real browser clicks in both themes. The original timeout's exact cause is not proven. The independent Hub and health checks also passed in both themes.

The Library remains the existing 36-exercise reference, Templates are user-saved plans, and the workout Save action may require scrolling. Browser checks do not establish native Android safe areas, keyboard, gestures or user acceptance. The service is disposable and must not be used for personal records.
