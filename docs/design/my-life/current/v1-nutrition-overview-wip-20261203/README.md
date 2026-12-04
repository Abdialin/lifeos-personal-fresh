# Nutrition Overview — synthetic work in progress

The supplied [Fitness / Nutrition design board](../../../release-v1/06_My_Life/Fitness_nutrition.png), especially the Nutrition Overview, is the visual reference. These 393 × 780 browser screenshots use only generated sample records; the figures on the board and in these fixtures are illustrative. They do not establish native Android behavior or user acceptance.

| State | Dark | Light |
| --- | --- | --- |
| Populated with a running activity | [View](nutrition-dark-populated.png) | [View](nutrition-light-populated.png) |
| Empty | [View](nutrition-dark-empty.png) | [View](nutrition-light-empty.png) |
| Partial nutrient values | [View](nutrition-dark-partial.png) | [View](nutrition-light-partial.png) |
| Example targets requiring review | [View](nutrition-dark-example.png) | [View](nutrition-light-example.png) |
| Ambiguous duplicate records | [View](nutrition-dark-ambiguous.png) | [View](nutrition-light-ambiguous.png) |

The new Overview follows the reference's compact calorie ring, macro rows, three summary cards, today's meals and primary action. It preserves the existing My Life navigation and live timer. Incomplete values show their coverage; absent intake remains unknown; illustrative goals are labeled; duplicate records withhold the aggregate. Automated touch-target and bottom-navigation checks also run at 320 × 480.

Material differences remain. Intake, Targets, Trends and Water currently open existing controls rather than dedicated reference-matched screens; meal rows route to history instead of individual details; no multi-day chart is shown here. The header and running timer retain approved global navigation. The lower Log meal button requires scrolling when a live timer is present, while the header action remains accessible. Compare with the [legacy baseline](../v1-nutrition-baseline-20261203/README.md) and [remaining acceptance checklist](../../../../release/v1/MY_LIFE_NUTRITION_GATE_CHECKLIST.md). No Nutrition acceptance gate is claimed by this WIP.
