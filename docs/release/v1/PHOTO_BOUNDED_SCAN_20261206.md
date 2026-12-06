# Bounded photo backup scan — 6 December 2026

The previous backup reader retrieved every IndexedDB photo before checking its 48 MB total. A new synthetic test reproduced that unbounded read with twelve five-million-byte photos; no personal records were used. This could create unnecessary memory pressure before refusing a large collection.

The candidate reads a single readonly transaction through a cursor, stopping immediately when the existing 48 MB or 5,000-photo bound is crossed. Invalid records still fail closed, and no backup file is requested or source record modified on refusal. The existing per-photo and archive checks remain.

The synthetic regression observes that both the browser and mocked Android paths stop after the tenth photo, never call the unbounded `getAll`, request no native save and keep all twelve originals. Existing tests also cover multipart saves, an 8 MiB photo, cancellation, concurrent changes, additive restore, old bridge refusal and late bridge readiness.

This does **not** remove the 48 MB collection limit, create a complete personal photo-backup solution, verify Android memory behavior or exercise a physical device. Keep originals. This separate candidate is not deployed merely because local tests pass.
