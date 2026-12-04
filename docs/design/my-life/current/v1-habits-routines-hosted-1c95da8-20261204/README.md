# Habits and Routines: hosted synthetic evidence

The [routine reference board](../../../release-v1/06_My_Life/Overview_routines_life_areas.png) and [supporting Habits board](../../../release-v1/06_My_Life/Alternative_board.png) are illustrative design targets. Compare them with the actual 393 × 780 hosted browser captures below and the earlier direct comparisons for [Habits](../v1-habit-list-wip-20261204/README.md) and [Routines](../v1-routine-icons-wip-20261204/README.md).

| Screen | Populated dark | Populated light | Empty dark | Empty light |
| --- | --- | --- | --- | --- |
| Routines | [dark](routines-dark-populated.png) | [light](routines-light-populated.png) | [dark](routines-dark-empty.png) | [light](routines-light-empty.png) |
| Habits | [dark](habits-dark-populated.png) | [light](habits-light-populated.png) | [dark](habits-dark-empty.png) | [light](habits-light-empty.png) |
| Recovery | [dark](recovery-dark-populated.png) | [light](recovery-light-populated.png) | [dark](recovery-dark-empty.png) | [light](recovery-light-empty.png) |

The hosted screens retain the compact sections, mint actions and card hierarchy of the supplied boards. Intentional differences include the synthetic-only banner, an active timer, inline Habit details, edit actions instead of routine schedule switches, and no unsupported physiological scores. Short screens may scroll. These captures use explicitly synthetic browser-local fixtures, not personal activity records.

On 4 December 2026, all five GitHub workflows passed on application `87718f6`. The separately authorized free Render service was deployed as `1c95da8`, deploy `dep-dc97ikuq1p3s73col0e0`. Authenticated hosted tests passed Habits, Routines, template creation, recovery, populated / empty states, both themes, reload and unchanged synthetic server state. Non-GET API writes were blocked. The active synthetic timer and unrelated task remained unchanged during confirmations. A pre-deployment snapshot succeeded on retry after the first attempt did not find the expected sign-in warning; a separate check confirmed the correct login page. System-trust health / login requests returned 200 and no error-level app logs were returned after deployment.

The hosted Chromium test used the managed proxy with certificate errors ignored. It does not verify direct-phone TLS, Android keyboard / navigation or user acceptance. Synthetic SQLite and browser data may reset; this is not a backup or a place for personal data. Previous screenshots and functional evidence are linked in the [acceptance checklist](../../../../release/v1/MY_LIFE_HABITS_ROUTINES_GATE_CHECKLIST.md).
