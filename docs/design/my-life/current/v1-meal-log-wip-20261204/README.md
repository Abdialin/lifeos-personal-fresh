# Meal entry — synthetic work in progress

The Log Meal screen on the supplied [Fitness / Nutrition board](../../../release-v1/06_My_Life/Fitness_nutrition.png) is the visual reference. These captures use browser-local synthetic records at 393 × 780, not personal records. The populated example includes a separate running timer.

| State | Dark | Light |
| --- | --- | --- |
| Populated | [View](meal-dark-populated.png) | [View](meal-light-populated.png) |
| Empty | [View](meal-dark-empty.png) | [View](meal-light-empty.png) |

The dedicated screen adopts the reference's compact meal, date / time, optional nutrition details and primary save action. It moves the existing canonical form instead of copying it, preserving drafts, linked-timer validation and reusable-meal creation. The standard empty view keeps Save above the bottom navigation; smaller heights and a running timer can require scrolling. Loading a template leaves the eating time unknown until entered.

Material differences remain: the reference's individual meal-item rows and calculated item totals are not implemented; Food details currently uses the existing description and nutrient fields, and Saved meals opens the existing library. Individual meal history editing and full cross-section verification remain open. The approved global My Life header is retained. Both-theme synthetic tests covered actual save / reload, linked-timer preservation, reusable templates, draft navigation, recovery blocking and 320 × 480 button access. Browser captures do not establish native Android behavior or user acceptance. No Nutrition gate is claimed.
