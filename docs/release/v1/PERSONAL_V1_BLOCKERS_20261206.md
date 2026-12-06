# Personal V1: remaining release blockers

Updated 2026-12-06 06:33 UTC. This is the current personal-release scope, not a new feature list. The previous subsection matrix reports **74/75 development gates**; native and user acceptance are separate and the count does not establish personal release readiness.

## Mandatory before relying on personal records

1. **Browser storage capacity and data integrity.** An unmodified app with a several-year synthetic history exceeded Chromium's local-storage quota. The app refused the failed save and retained the previous checkpoint in targeted tests, but a reliable multi-year solution is not integrated. A compression experiment passed only with a test-only adapter; its migration, old-tab behavior, rollback, Android and performance are unverified. Do not enable it for personal data.
2. **Durable personal database and recovery.** The current [synthetic Preview](https://lifeos-personal-v1-synthetic-verified.onrender.com) uses ephemeral SQLite and may reset. A separate Render Starter web service plus PostgreSQL has been proposed at up to approximately $13.30/month in additional charges, excluding taxes or unusual usage; the user has not yet approved those paid resources. No personal data has been migrated. Render PostgreSQL, persistence across redeployments, and restoration have not been verified for a personal service.
3. **Independent backups and full recovery.** Workspace JSON, private notes, device photos, preferences and some exercise details use separate export/recovery paths. Native photo export and complete independent off-provider restoration are not established. Keep existing devices and backups; never use the synthetic Preview as a personal backup. See [the draft recovery procedure](PERSONAL_BACKUP_RECOVERY.md).
4. **Personal authentication and device synchronization.** Single-user sign-in, session revocation and concurrent synthetic writes have focused browser/SQLite and disposable PostgreSQL evidence. A personal Render-backed account, practical credential recovery, browser-to-Android synchronization, offline conflict handling and reconnect behavior need end-to-end verification against the actual personal configuration. Experimental multi-account features remain disabled.
5. **Safe Android delivery and physical acceptance.** The existing wrapper's stored token, timer and notification state are package-scoped. The synthetic-target preparation must not be installed over a package containing personal state. Confirm a safe side-by-side installation plan and the existing permanent signing arrangement before a signed Preview. No APK has been built in this recovery session, and no Samsung keyboard, system-bar, notification, background or offline behavior has been physically verified.
6. **Consolidated release verification.** Application `7b8dfee8e069c2a4539c4c0e01a2af8d35e48b8b` passed its [full browser workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47615565969), other exact-commit CI and hosted synthetic checks and remains deployed. Classification candidate `da62b308465b32e1aedb6e871d6229ec86e761dc` is locally tested, with its exact-commit workflows running; personal-release and device verification remain open. The old V4 diagnostic remains at 6 failures / 24 errors in 31 tests, with many retired selectors and incomplete scenario equivalence; its non-gating workflow conclusion is not a pass. A prior My Life navigation failure passed retry but remains unexplained. Preserve original evidence.

## Not required for the immediate personal V1

- Recovering or upgrading the expiring historical staging database: the user explicitly waived this.
- New multi-account architecture, social features, speculative improvements, or new hosting-provider evaluations.
- Production deployment, new signing identity or unrelated redesigns.

## Preserved development work

The original workspace remains untouched and is still full. Tracked unpublished changes are saved in [the recovery patch](../../recovery/original-worktree-28f6c-20261205.patch); a private archive of the original unpublished files exists only in temporary recovery storage and is not a durable backup until downloaded. Source changes are pushed on isolated candidate branches. [Current checkpoint](../../LIVE_PROGRESS.md).
