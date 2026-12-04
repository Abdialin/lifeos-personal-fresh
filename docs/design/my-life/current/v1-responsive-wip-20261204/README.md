# My Life: responsive synthetic comparison

The supplied [Life Areas board](../../../release-v1/06_My_Life/Overview_routines_life_areas.png) and [Friends and Settings board](../../../release-v1/06_My_Life/Release_hub_board.png) are illustrative references. The 393 × 780 comparisons and detailed limitations are in [Life Areas](../v1-life-areas-wip-20261204/README.md), [Friends](../v1-friends-tabs-wip-20261204/README.md) and [Settings](../v1-settings-wip-20261204/README.md). These captures contain only synthetic records.

| View | 360 dark | 360 light | 412 dark | 412 light |
| --- | --- | --- | --- | --- |
| Life Areas | [capture](areas-dark-360.png) | [capture](areas-light-360.png) | [capture](areas-dark-412.png) | [capture](areas-light-412.png) |
| Friends | [capture](friends-dark-360.png) | [capture](friends-light-360.png) | [capture](friends-dark-412.png) | [capture](friends-light-412.png) |
| Settings | [capture](settings-dark-360.png) | [capture](settings-light-360.png) | [capture](settings-dark-412.png) | [capture](settings-light-412.png) |

The responsive fixture checks both themes, no horizontal overflow, 44-pixel primary controls, unobstructed hit targets and unchanged synthetic records. Its first run timed out on an incorrect Friends test selector; the corrected selector passed. Reviewing the light capture revealed a dark legacy navigation strip; a scoped light surface was applied and the responsive, Settings, Friends and Workout checks were rerun. Native Android system bars, keyboard and physical touch are not established by these captures.

Life Areas retains the reference's area / progress / management structure with explicit associations and evidence. Friends retains legacy section navigation and shows local-only challenge and sharing facts instead of the reference's illustrative live friends and leaderboard. Settings uses the reference's compact rows and adds advanced tools; account profile / password editing and version / help details remain unavailable. These are material product limitations, not invented features. The 360 / 412 captures use the same synthetic records at a 780-pixel browser height; short-height hit testing is covered separately.
