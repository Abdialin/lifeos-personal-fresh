# Personal backup and recovery: current limitations and procedure

Updated 2026-12-06 05:21:36 UTC. This is a **draft procedure for a future verified personal installation**, not evidence that personal storage or native Android recovery is ready. The isolated synthetic Preview must never be used for personal records. Do not clear application data, reinstall, replace a database or migrate personal records merely to test these instructions.

## Synthetic off-provider round trip — 2026-12-06 09:12 UTC

A five-year **synthetic** workspace and opt-in notes backup was encrypted locally, uploaded to an owner-only connected Drive, downloaded, integrity-checked and restored to a fresh Chromium profile. [Evidence and limitations](https://github.com/Abdialin/lifeos-personal-fresh/tree/codex/v1-hosted-bfb-evidence-20261206/docs/release/v1/synthetic-drive-backup-20261206). Its test-only passphrase is temporary. This does not establish a durable personal backup schedule, independently retained personal recovery keys, database restoration, photo recovery or physical Android behavior.

## Optional notes recovery update — 2026-12-06 09:01 UTC

The synthetic candidate `b6f322e7d947402f96060f0687b13f52385a9162` offers an **unchecked-by-default** choice to include this device's private notes in its unencrypted workspace recovery file. Notes are not restored automatically with the workspace: the separate notes view requires a reviewed, additive import that retains existing notes and conflicts. The full five-year synthetic round trip passed in browser and with a mock Android bridge. Keep originals: this does not verify physical Android export/import, off-provider storage, or photo recovery. Synthetic Preview imports remain disabled and the service is not personal storage. Earlier text below describing notes as always excluded is historical; exclusion remains the default.

## Synthetic candidate update — 2026-12-06 08:24 UTC

The isolated synthetic Preview now runs `3392edd8a55fb6a2907342a75807fec262e06ca9`. Its optional compressed checkpoint and compressed recovery envelope passed a five-year synthetic browser round trip; a mock native bridge produced a roughly 3.1 MB recovery file that an independent local Python decoder and fresh browser could read. The existing native bridge enforces a **10,000,000-byte UTF-8 limit**, not a 10,000,000-character limit. The envelope is not encrypted, and a backup too large after compression is refused. This remains browser/mock evidence: no personal migration, physical Android export, durable external copy, or complete native photo backup has been verified. Keep original devices and files. Earlier references below to deployment state or the former bridge limit are historical.

## What needs separate copies

- **Workspace recovery JSON:** activities and timers, plans, tasks, goals, workouts, meals, measurements, habits and related workspace records. The file may contain private health and activity data and is not encrypted. The browser requests a download but cannot prove it was saved. The Android bridge must explicitly confirm a save; its present workspace export has a 10,000,000-byte limit and has not been physically verified in this release candidate.
- **Private notes:** these are device-local and not in the workspace file. In My Life → Routines → Private notes, use **Export JSON** and verify the downloaded file. The reviewed **Add missing notes** import is additive; conflicting or unidentified notes remain for manual review. Browser coordination support and native behavior still need verification on the actual device.
- **Device meal photos:** these are not in the workspace or notes files. Settings → Cloud sync → Offline recovery & diagnostics → **Device meal photo backup** has a separate browser export and reviewed restore of missing photos. Browser archives support up to 48 MB of photos. Export is currently unavailable in the Android app; keep the original device and photos. Native recovery is not verified.
- **Personal preferences:** **Export preferences JSON** is a separate manual export for settings such as notification choices, durations, exercise favourites and representable exercise plan templates. Review each imported group carefully: selecting a group can replace its current device settings. Unsupported local fields may require keeping the original device and raw recovery bundle.
- **Exercise details:** the workspace recovery JSON contains the raw device-local exercise-detail bytes, but does not restore them automatically. Candidate `38cfe12727c0c0b1ba121fe1ef4f16d7cf6ca132` adds a separate reviewed import under **Recover or move exercise details** after the related workouts are restored. It imports only explicitly selected, representable details with an unambiguous matching workout ID and date; existing, unmatched, duplicate or unsupported details remain untouched. That candidate has not yet been deployed at the time of writing, and the synthetic Preview disables imports. Exercise plans and other local-only groups may still need separate recovery.

## A practical private routine

After a verified personal installation is available, make a workspace export and the separate device-only exports after significant changes and at a regular interval appropriate to usage, such as weekly. Keep more than one dated copy, including one encrypted copy outside the hosting provider. Check that each file exists, can be opened locally and has plausible records; never upload personal backups to a public GitHub repository, public workflow artifact or this synthetic Preview. A possible starting retention is four weekly and three monthly copies, adjusted to the user's needs. There is currently no verified automatic off-provider backup schedule.

## Restore only after reviewing both copies

1. Preserve the source device and its original files. On the destination, first export and verify its current workspace backup, even when it appears empty. Never delete or overwrite a database to perform this review.
2. Open Settings → Cloud sync → Offline recovery & diagnostics and choose the workspace recovery file. Inspect the proposed merge and warnings before confirming the existing backup checkbox and the restore action. The verified browser workflow performs a local reviewed merge and does not silently upload it to the server. Running timers from a recovery file may be paused for duration review.
3. Restore notes, device photos, preferences and eligible exercise details separately using their reviewed controls. Do not replace current settings or accept a conflict without checking what will change. Keep the original files for any unsupported or unrecognized data.
4. Check representative activities, dates, plans, goals, workouts, meals and habits after reload. Review server and device copies before any synchronization or migration. A successful browser test is not evidence that Samsung file pickers, Android background behavior, or every local-only data type has been verified.

The tested synthetic round trip covered representative workspace record groups and unknown fields. It did not establish a complete personal backup, off-provider storage, automatic restoration of every local-only group, or physical-device recovery.

## Synthetic deployment update — 2026-12-06 05:56 UTC

The reviewed exercise-details bundle reader in `38cfe12727c0c0b1ba121fe1ef4f16d7cf6ca132` is deployed to the isolated synthetic Preview. File imports are deliberately disabled there. The real bundle import was exercised only in isolated local/CI synthetic tests. This is not a complete independent personal backup or proof of recovery on Render PostgreSQL or Android.
