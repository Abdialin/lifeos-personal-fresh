# Synthetic hosted Preview verification

Verified 2026-12-02 01:18 UTC. The dedicated free Render web service is [LifeOS Synthetic Testing](https://lifeos-synthetic-testing-preview.onrender.com), in the separate `LifeOS Synthetic Testing` workspace. Render reported deployment `dep-dc7n1f61egvs73955uf0` live on demo-only commit [`b8d5c7b76e346e54ac5f18e7e77e45addb3cf72c`](https://github.com/Abdialin/lifeos-personal-fresh/commit/b8d5c7b76e346e54ac5f18e7e77e45addb3cf72c). The user confirmed Hobby and no card on file; the service uses the free plan and automatic deployment is off. No production or existing Preview service was changed.

The dedicated launcher scrubs inherited database/account settings and creates a fresh temporary SQLite database. Demo credentials are separate from personal credentials and are not in this repository. The login identifies the service and warns against personal credentials; file-picker imports are disabled on this branch. Use synthetic data only. Free-service sleep or restart may delete server data; this is not durable storage or a backup.

Hosted checks passed: HTTPS health and synthetic login pages returned 200; authenticated synthetic data seed; disabled file inputs; an isolated synthetic task edit synced to this demo server and remained after reload; navigation through all six sections; Timeline item details. Eight mobile browser captures at 393 × 780 use synthetic sample records only:

| Today subsection | Dark | Light |
| --- | --- | --- |
| Overview | [dark](../../design/today/current/today-overview-dark.png) | [light](../../design/today/current/today-overview-light.png) |
| Timeline | [dark](../../design/today/current/today-timeline-dark.png) | [light](../../design/today/current/today-timeline-light.png) |
| Agenda | [dark](../../design/today/current/today-agenda-dark.png) | [light](../../design/today/current/today-agenda-light.png) |
| Review | [dark](../../design/today/current/today-review-dark.png) | [light](../../design/today/current/today-review-light.png) |

The environment's outbound proxy first refused Playwright's direct connection and then produced an untrusted proxy certificate in its bundled Chromium. The completed hosted Playwright interaction run used the proxy and `ignoreHTTPSErrors`; a separate Python HTTPS request succeeded using the environment's system certificate store. This does not verify the phone's certificate validation or native Android behavior. Server persistence after sleep/restart is expressly **not** claimed. Cold-start availability, physical touch, system navigation and user acceptance require the user's device. The reviewed-day marker subsequently requested by the user is not included in this deployed revision.
