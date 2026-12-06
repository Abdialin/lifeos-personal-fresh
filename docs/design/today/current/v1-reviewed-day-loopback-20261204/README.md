# Reviewed-day marker — synthetic loopback evidence

Captured on 4 December 2026 at 393 × 780 browser pixels using a new disposable authenticated loopback server. The active timer and task are synthetic. [Dark](reviewed-day-dark.png) · [light](reviewed-day-light.png).

The user selected a reversible **Mark day reviewed** action. The test marks the selected day, reloads, undoes the marker and reloads again. The same running timer, task and server state remain unchanged; non-GET API requests are blocked. Both themes and 320 × 480 / 393 × 780 viewports passed. The marker's model, browser and sync steps also passed in the ongoing `9278644` GitHub browser workflow.

The test-only synthetic candidate `830cbf0` contains the hosted verifier and matching synthetic application assets. These are loopback captures, not evidence of a deployment, native Android behavior or user acceptance. The [Today Review checklist](../../../../release/v1/REVIEW_GATE_CHECKLIST.md) contains the broader reference comparison and failure / recovery tests.
