# Water intake — synthetic work in progress

The Water Intake screen on the supplied [Fitness / Nutrition board](../../../release-v1/06_My_Life/Fitness_nutrition.png) is the visual reference. Captures use browser-local synthetic records at 393 × 780; these are not personal records or native-device evidence.

| State | Dark | Light |
| --- | --- | --- |
| Populated | [View](water-dark-populated.png) | [View](water-light-populated.png) |
| Empty | [View](water-dark-empty.png) | [View](water-light-empty.png) |
| Ambiguous water identifiers | [View](water-dark-duplicate.png) | [View](water-light-duplicate.png) |
| Unrelated meal records need review | [View](water-dark-meal-review.png) | [View](water-light-meal-review.png) |

The screen follows the reference's date selector, intake ring, user-selected goal, quick actions and reminder access. It also shows individual entries and explicit edit / delete controls so recorded values can be corrected safely. Missing intake is not assumed to be zero; percentage is withheld when the recorded total or target is incomplete. The implementation preserves original timestamp precision internally while displaying practical times.

Differences: the reference's illustrative glass icons and inline reminder settings are replaced by exact recorded-entry actions and a route to the existing reminder settings. The approved global My Life header and bottom navigation remain. Real reminder behavior, native keyboard / gesture areas and user acceptance are not established by these browser captures. This is part of the incomplete Nutrition subsection; no acceptance gate is claimed.

Local browser tests exercised both themes, 320 × 480 touch access, separate handling of damaged meal and water data, draft navigation, explicit cancellation and deletion, stale changes, retrospective entries, reload and preservation of unrelated records. Additional regression results and integration remain tracked in the [Nutrition checklist](../../../../release/v1/MY_LIFE_NUTRITION_GATE_CHECKLIST.md).
