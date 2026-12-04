# Water intake — corrected synthetic captures

These 393 × 780 browser captures use synthetic data and supersede the [earlier Water WIP captures](../v1-water-screen-wip-20261204/README.md). A later visual review found that legacy My Life content could appear below the new Water and meal-entry screens. The corrected WIP hides that content in both panes and regression tests now check the legacy tabs and overview are hidden.

| State | Dark | Light |
| --- | --- | --- |
| Populated | [View](water-dark-populated.png) | [View](water-light-populated.png) |
| Empty | [View](water-dark-empty.png) | [View](water-light-empty.png) |
| Ambiguous water identifiers | [View](water-dark-duplicate.png) | [View](water-light-duplicate.png) |
| Unrelated meal records need review | [View](water-dark-meal-review.png) | [View](water-light-meal-review.png) |

The supplied [Fitness / Nutrition board](../../../release-v1/06_My_Life/Fitness_nutrition.png) remains the reference. Other stated differences, data-safety behavior and pending native / user verification are described in the earlier comparison. Nutrition remains incomplete and no acceptance gate is claimed.
