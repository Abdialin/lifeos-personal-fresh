# Reviewed activity save: synthetic safety evidence

These screenshots show the corrective warning after a synthetic browser copy changed while a category dialog was open. The selected Fitness value is an **unsaved draft**. The check confirmed that the changed copy, canonical checkpoint, original activity and concurrent timer remained intact; the separate disposable server state was unchanged and non-GET API requests were blocked.

- [Dark, 393 × 780](dark-393.png) · [Light, 393 × 780](light-393.png)
- [Dark, 320 × 480](dark-320.png) · [Light, 320 × 480](light-320.png)

Captured from authenticated disposable-loopback synthetic candidate `5dbe98f`, not the hosted service. This is functional failure-state evidence, not a full design comparison, native Android verification or proof of a durable backup. The original reproduction and remaining optimistic-concurrency limitation are described in [activity review checkpoint safety](../../../../release/v1/ACTIVITY_REVIEW_CHECKPOINT_SAFETY_20261204.md).
