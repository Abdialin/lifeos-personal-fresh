# Fitness overview — synthetic local WIP comparison, 3 December 2026

The supplied [Fitness and Nutrition reference board](../../../release-v1/06_My_Life/Fitness_nutrition.png) is the visual authority. Its first phone shows Fitness Overview; numbers and activities are illustrative. These screenshots are browser captures at 393 × 780 using synthetic data on separate WIP application [`57518e5`](https://github.com/Abdialin/lifeos-personal-fresh/commit/57518e5af5b4b73a86b141b98b282e7a9c082fac). They are not a hosted deployment, native Android verification, user approval or a complete Fitness acceptance.

| Supplied reference | Draft dark | Draft light |
| --- | --- | --- |
| [Open full reference board](../../../release-v1/06_My_Life/Fitness_nutrition.png) | ![Populated dark Fitness overview](fitness-dark-populated.png) | ![Populated light Fitness overview](fitness-light-populated.png) |

Additional states: [dark empty](fitness-dark-empty.png), [light empty](fitness-light-empty.png), [dark ambiguous](fitness-dark-ambiguous.png), [light ambiguous](fitness-light-ambiguous.png). No personal records are shown.

The draft follows the reference's compact weekly summary, ring, chart and three routes, and places the primary controls above browser navigation at this tested size. The reference has an exercise library, calorie figure and separate progress, body and training-plan screens; the draft instead shows only known duration and links to existing editors / history. Its chart counts qualifying completed activity records, rather than inventing workout details. It withholds ambiguous evidence and shows a goal only when a valid user-defined weekly session goal exists. The current History, Body and Plans destinations still use existing longer interfaces, and the exercise library / detailed training-plan reference screens are not complete. Layout, icons and wording are not pixel-identical. These are material remaining differences; no Fitness visual or functional gate is claimed.

Local regression on this WIP passed the Fitness evidence model and UI, guarded workout editing, health-save safety, identity handling, My Life navigation and Overview, subsection navigation and six-section responsive checks. This evidence does not cover current integration CI or an authenticated hosted deployment.
