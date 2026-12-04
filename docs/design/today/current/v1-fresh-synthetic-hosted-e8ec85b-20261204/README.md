# Fresh synthetic Preview check — 4 December 2026

These captures come from a new browser context against the separate synthetic-only Render service at deployed commit [`e8ec85b`](https://github.com/Abdialin/lifeos-personal-fresh/commit/e8ec85b7a30f32b4bf8494069a4937aa03d2c384). Unlike the controlled-fixture checks, no activity data was injected by the test: the Preview's own first-launch bootstrap created the sample records. No personal data or credentials appear in these images.

The [hosted verifier](../../../../../scripts/verify_synthetic_fresh_launch_hosted.cjs) passed in both themes at 393 × 780 and 320 × 480 browser pixels. It confirmed the sample marker, six sample activities including the running Reading timer, sample tasks, disabled file imports, reviewed-day mark / reload / undo, preserved activity and task records, and unchanged synthetic server state. Non-GET application API writes were blocked. The images below show 393-pixel views.

| View | Dark | Light |
| --- | --- | --- |
| Fresh Overview | [Capture](fresh-overview-dark.png) | [Capture](fresh-overview-light.png) |
| Day marked reviewed | [Capture](fresh-reviewed-dark.png) | [Capture](fresh-reviewed-light.png) |

This is browser evidence, not native Android verification, user acceptance, a complete backup or proof of durable personal storage. The service may reset.
