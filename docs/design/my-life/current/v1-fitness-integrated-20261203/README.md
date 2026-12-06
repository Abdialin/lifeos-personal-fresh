# Fitness — integrated synthetic browser comparison

The supplied [Fitness and nutrition board](../../../release-v1/06_My_Life/Fitness_nutrition.png) is the illustrative visual reference. These 393 × 780 captures come from the separate conflict-resolved integration checkout, using synthetic browser-local data. They are not a native Android test or user approval.

| Screen | Dark | Light |
| --- | --- | --- |
| Fitness overview | [Populated](overview/fitness-dark-populated.png) · [empty](overview/fitness-dark-empty.png) · [needs review](overview/fitness-dark-ambiguous.png) | [Populated](overview/fitness-light-populated.png) · [empty](overview/fitness-light-empty.png) · [needs review](overview/fitness-light-ambiguous.png) |
| Log workout | [Dark](log/log-dark.png) · [with exercises](exercises/dark.png) | [Light](log/log-light.png) · [with exercises](exercises/light.png) |
| Exercise library | [Dark](library/library-normal-dark.png) | [Light](library/library-normal-light.png) |
| Saved training plans | [Dark](plans/plans-dark-populated.png) | [Light](plans/plans-light-populated.png) |
| Body measurements | [Dark](body/body-dark.png) | [Light](body/body-light.png) |
| Progress | [Dark](progress/progress-dark-populated.png) | [Light](progress/progress-light-populated.png) |
| Workout history | [Dark](history/workout-history-dark-populated.png) | [Light](history/workout-history-light-populated.png) |
| High-volume progress | [Dark](volume/progress-dark.png) | [Light](volume/progress-light.png) |

The overview, source tabs, exercise groups, saved-plan list, five body values and recorded trend follow the board's structure and mint / dark hierarchy. The light mode has no separate supplied reference and is assessed for consistency and legibility. The application retains the global My Life header, extra history access and explanatory safety text; Save on the workout form and some secondary actions require scrolling. The reference's category-specific exercise icons and separate My Plans / Library / Templates tabs are not reproduced: the app provides a 36-exercise reference and user-created, editable plan templates, without presenting illustrative plans as saved records. The reference's calorie and strength percentages are not invented. Date labels and a same-entry BMI explanation make the origin of measurements clear.

Focused synthetic tests cover empty, populated, ambiguous and high-volume data, linked timers, edit / delete consent, stale and unsupported records, backup review, both themes and reduced-height browser controls. This evidence is local to the integration branch; CI, hosted synthetic verification, native Android and user acceptance remain separate.
