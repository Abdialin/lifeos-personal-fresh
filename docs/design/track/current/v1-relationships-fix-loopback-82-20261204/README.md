# Relationships placement correction — synthetic loopback verification

Synthetic candidate `82f274e` includes the Settings-owned panel placement correction from application `c26fd25`. On a disposable local SQLite server, the relationship editor passed link, cycle refusal, unlink, reload and running-timer preservation in both themes at 393 × 780 and 320 × 480. Application API writes were blocked and synthetic server state was unchanged. A separate deterministic offline test forced the previously failing initializer order.

[Dark 393](relationships-dark-393.png) · [Dark 320](relationships-dark-320.png) · [Light 393](relationships-light-393.png) · [Light 320](relationships-light-320.png).

This is local browser evidence. The corrected candidate has not yet been deployed or verified on Android.
