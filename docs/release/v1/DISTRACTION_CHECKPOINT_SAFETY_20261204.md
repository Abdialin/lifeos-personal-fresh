# Distraction classification: checkpoint safety

Offline synthetic regression `bde3f99` reproduced the existing distraction-classification handler replacing a separately changed browser workspace mirror. It did not contact a hosted service or use personal records. The handler is reachable through Track review and the older accountability view.

The candidate validates the selected activity identity, checks the existing canonical checkpoint / workspace mirror / journal / sync metadata before mutation, refuses to save when verification is unavailable, and pauses further saves when the result or read-back is uncertain. It preserves activity intervals and keeps unknown time separate from distractions.

Changed-copy refusal passed in both themes. Normal classification / reload, original intervals and concurrent timer, rejected / uncertain checkpoint, missing verifier and failed read-back checks passed locally. The prior failing test remains preserved. Related existing Track / Today tests and exact-commit CI still need assessment. These optimistic preflight checks cannot make older or uncooperative tabs atomic, establish durable backups, or verify Android.

**Integrated local verification, 16:59 UTC:** The combined guards are on application `86449dc`. Focused cases and a 23-file cross-section / recovery batch passed; Plan reminder, reviewed-day, identity and gap checks were rerun after the final neutral-message adjustment and passed. Exact CI and hosted synthetic verification remain open. Earlier failing tests remain failures on their original revisions.
