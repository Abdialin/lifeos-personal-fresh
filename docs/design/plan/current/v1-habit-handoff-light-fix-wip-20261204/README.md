# Plan habit approval handoff — local synthetic WIP

Captured on 4 December 2026 through the actual Plan → Improve → advanced planning → Review proposal path. All records are synthetic and all network requests were intercepted. The form remains in the existing Insights reports; no plan is added until the existing explicit confirmation is accepted.

[Dark: form](approval-top-dark.png) · [dark: approval](approval-dark.png) · [light: form](approval-top-light.png) · [light: approval](approval-light.png). Browser viewports are 393 × 780 in dark and 320 × 480 in light. The earlier captures are preserved in adjacent `v1-habit-handoff-wip-20261204` and `v1-habit-handoff-final-wip-20261204` directories. The previously dark approval form now uses light colors in light mode; surrounding retained legacy report cards still use dark colors and remain a visual discrepancy.

The offline tests cover read-only review, keyboard focus, touch reachability above navigation, cancel / approve, reload, changed-copy refusal and cancellation of a delayed handoff after another user action. The separate save test covers missing verifier, rejected and uncertain checkpoints, duplicate IDs and retained records. These browser captures do not verify Android WebView confirmations, insets or device performance. Full CI and hosted verification remain separate.
