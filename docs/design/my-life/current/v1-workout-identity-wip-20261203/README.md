# Workout name and time — separate Fitness WIP, 3 December 2026

[Reference, dark and light comparison](reference-comparison.png) · [dark](dark.png) · [light](light.png). The supplied excerpt is from the [Fitness board](../../../release-v1/06_My_Life/Fitness_nutrition.png). Browser captures use synthetic records at 393 × 780.

Separate WIP [`f55552a`](https://github.com/Abdialin/lifeos-personal-fresh/commit/f55552a15d0c254d89c13d082e722b2e964ea9fa) adds optional user-entered workout name and local clock time to the existing canonical save, history and guarded edit flow. A manually entered time is descriptive; it does not invent a tracked interval. Linked timers retain their original times and reject a conflicting manual time. Synthetic both-theme tests covered ordinary and stale saves, linked timers, retained drafts, edit / history / reload, short browser viewports and related health / Fitness regressions.

The reference's individually editable exercise rows and New / From plan / Repeat flows remain incomplete; existing free-text details and exercise-plan access remain available. This WIP is not integrated or deployed, and neither Fitness acceptance nor Android device verification is claimed.
