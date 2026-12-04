# Synthetic startup observation — 4 December 2026

The earlier live synthetic deployment `7eb5e7b` was measured while the consolidated candidate awaited CI. This is two observations, not an Android benchmark or proof that intermittent slow loading has been resolved. Browser Chromium used the managed proxy and ignored certificate errors; separate system-trust health / login requests returned 200. Each fresh context used automatically seeded synthetic records, blocked non-GET application API writes, and reported no browser page errors.

| Viewport / theme | Sign-in to ready | Reload to ready | Reload response start | Reload DOM content loaded | Resources observed |
| --- | ---: | ---: | ---: | ---: | ---: |
| 393x780 / dark | 4876 ms | 3217 ms | 180 ms | 3145 ms | 250 |
| 320x480 / light | 3465 ms | 3099 ms | 190 ms | 3033 ms | 250 |

Ready means `lo-ca-ready` and the read-only workspace API were present. The browser had not recorded the load event when measured, so these are not complete-page load times. On these two warm-service runs, the five longest observed same-origin resources took approximately 2.5 seconds each; that alone does not identify a bottleneck. Previous hosted reloads of approximately 16.8–18.8 seconds remain unexplained.

The reproducible measurement script is on the non-deploying [WIP branch](https://github.com/Abdialin/lifeos-personal-fresh/commit/54024c0669f542c7aedf74c2d2102126ea71b772); the local sanitized raw log is `/workspace/LifeOS_synthetic_startup_20261204_1911.log`. No personal data, account credentials or sync token are included in this document. Repeat on the consolidated synthetic deployment before comparing; test on a real phone separately.
