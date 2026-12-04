# Synthetic Preview sample-save feedback — local WIP

Captured on 4 December 2026 with an empty synthetic workspace and all browser requests intercepted. A rejected sample checkpoint shows a readable status while retaining the unchanged workspace and recovery copies. The application was viewed at 393 × 780 and 320 × 480 browser pixels; these are not Android device screenshots. There is no separate approved mockup for this failure state.

[Dark](ui-dark.png) · [light](ui-light.png) · [narrow dark](ui-narrow-dark.png) · [narrow light](ui-narrow-light.png). The first capture put the message inline with the button; the corrected version places it on its own line for narrow screens. Earlier captures remain in the adjacent `v1-seed-rollback-wip-20261204` directory.

The regression also exercises cancellation, rejected writes, a normal complete save / reload and a write-then-error with its recoverable journal and retry refusal. No hosted or personal data was used. Full CI and hosted verification are separate.
