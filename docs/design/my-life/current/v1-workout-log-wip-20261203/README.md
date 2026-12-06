# Dedicated workout logging — separate WIP, 3 December 2026

[Reference, dark and light comparison](reference-comparison.png) · [dark](dark.png) · [light](light.png). The supplied excerpt is from the [Fitness board](../../../release-v1/06_My_Life/Fitness_nutrition.png). Browser captures use synthetic data at 393 × 780.

Separate WIP [`fc84bdd`](https://github.com/Abdialin/lifeos-personal-fresh/commit/fc84bdd396d7ebd8047b93437ca4ce7a35a1a4d8) moves the existing canonical workout form into a compact dedicated screen and restores the same nodes on exit. Focused both-theme tests cover retained drafts, linked finished timers without duplicate sessions, stale data, successful save / reload and reduced-height controls. Existing Fitness, health, editing, Hub and exercise-reference regressions passed locally.

Material gaps remain: the reference's named-workout field, optional time, editable per-exercise rows, and New / From plan / Repeat flows are not yet implemented on this screen. The current form records existing activity type, date, duration and free-text details, with optional linked timer and extra measurements. Do not call the Fitness section complete, infer missing exercise data or treat browser captures as Android verification. This WIP is not integrated or deployed.
