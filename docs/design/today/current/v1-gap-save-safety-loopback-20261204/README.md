# Gap and manual entry: synthetic recovery warnings

These captures show the warning and preserved synthetic draft after a browser copy changed while a gap or manual entry was open. The authenticated disposable-loopback test blocked API writes and confirmed that the changed copy, prior checkpoint and server state were retained. The images were captured after scrolling the save button clear of navigation; hit-testing also passed in both themes at 393 × 780 and 320 × 480.

- [Gap, dark](gap-dark.png) · [Gap, light](gap-light.png)
- [Manual entry, dark](manual-dark.png) · [Manual entry, light](manual-light.png)

This is browser failure-state evidence for candidate `e83414c`, not a full visual comparison, a durable backup or native Android verification. The existing Preview remains on an earlier revision until exact-commit CI and hosted checks are complete. [Gap safety and limitations](../../../../release/v1/GAP_SAVE_CHECKPOINT_SAFETY_20261204.md).
