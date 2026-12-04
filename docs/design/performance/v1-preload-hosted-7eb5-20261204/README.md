# Synthetic hosted preload and recovery verification — 4 December 2026

The separate free [synthetic Preview](https://lifeos-synthetic-testing-preview.onrender.com) is live at synthetic commit `7eb5e7b`, Render deploy `dep-dc9dettg1s2s73b4h5q0`. Application `d292495`, whose assets are ported into this synthetic tree alongside its synthetic bootstrap, passed all five GitHub workflows. This service is disposable and must not be used for personal records.

Authenticated hosted synthetic checks passed in dark and light themes at 393 × 780 and 320 × 480 browser pixels. They exercised reviewed earlier timer finish with repeated-clock choice, audit, reload and a mocked timer bridge; reviewed-day mark, reload, undo and running-timer preservation; and activity-edit repeated / skipped clock handling, audit and reload. Synthetic server state remained unchanged and non-GET API writes were blocked. The screenshots below use synthetic names and values:

- Reviewed day: [dark](reviewed-day-dark.png) · [light](reviewed-day-light.png).
- Reviewed timer finish: [dark](timer-recovery-dark.png) · [light](timer-recovery-light.png).
- Activity clock edit: [dark](activity-clock-dark.png) · [light](activity-clock-light.png). The editor captures are scrolled to the occurrence control and do not claim a new full-screen reference design.

Sixteen logged reloads across the three checks took **2.987–4.155 seconds** through the managed Chromium / proxy environment. Earlier hosted reloads on `69343fb` were approximately 18–19 seconds in the shared-editor recheck; the original two 15-second timeout failures on `28e45fc` remain failures. These observations do not establish direct-phone speed, cold-start reliability, native Android behavior or user acceptance. The app retains its original script tags, execution order and no-store policy; the change adds advisory same-origin preload hints.

System-trust health and login requests returned HTTP 200 with the synthetic-only login warning; the queried error-level application logs since deployment were empty. The first snapshot attempt did not see that warning in its browser; direct requests showed it present and a retry saved an owner-only synthetic snapshot. The cause of that first failure is unproven. The first hosted-test command then failed before opening a browser because the local test-credentials-file setting was omitted; the corrected command produced the results above. Hosted Chromium used the managed proxy with its certificate-check override, so direct-phone TLS is not established.
