# Android target preparation — work in progress

The existing wrapper trusted only the protected original Preview. This isolated branch adds an explicitly selected build-time target for the separate synthetic Preview while keeping the original as the default. Only two exact HTTPS origins are permitted; arbitrary build values fail. Native message and file operations remain scoped to the chosen origin.

The existing application ID, package namespace and signing configuration are unchanged. The established CI workflow for a side-by-side signed Preview remains separate. No keystore was read or generated here and no APK was built, installed, signed or published. A future personal backend needs its own reviewed configuration; this branch does not authorize or perform a personal-data migration.

The compile-only workflow must pass for both targets before integration. Actual Samsung WebView system bars, keyboard, notifications, timers, offline recovery, signature and user acceptance remain unverified. Before a signed build, confirm the intended package, existing signing fingerprint, target environment and device-data preservation.

## Synthetic package isolation follow-up — 6 December 2026

The alternate synthetic build now has its own `com.lifeos.companion.beta.synthetic` release application ID (and `.preview` suffix for debug) and a distinct launcher label. The original beta ID, existing Preview workflow, default origin, namespace and signing configuration remain unchanged. No `sharedUserId` is declared. Android normally separates an application's private preferences, WebView data, keystore entries, notifications and pending intents by application identity; actual side-by-side behavior on a Samsung remains unverified. The synthetic target is for synthetic records only and must not be used for personal records.

The no-APK workflow compiles each target and checks the resolved merged-manifest application IDs independently, rejects unknown target names, and verifies that no APK was generated. Compile and static checks do not prove on-device token, timer, alarm, notification, backup or installation behavior. Confirm the selected exact package is absent from the device and verify the existing signing certificate before any installation. This preparation neither builds nor signs an APK and does not change the installed app.

## Authorized synthetic-only signed Preview preparation

The user requested a signed Android Preview. A separate workflow uses the existing GitHub signing-secret names without printing or exporting their values, fails before building if any are absent, and removes its temporary keystore on the runner. It asserts the synthetic release package ID and selected build-time origin, verifies the APK signature and publishes only the synthetic APK and public package/certificate/digest metadata as a short-lived GitHub Actions artifact. It does not publish to a store, change either established app ID, install anything on a device or alter Render.

The certificate must still be compared with the established signing arrangement, and the synthetic package's absence on the Samsung and its side-by-side behavior must be confirmed before installation. This APK is exclusively for the ephemeral synthetic service and is not a personal-data release. Artifact availability, actual device operation, durable storage and end-to-end personal synchronization are not established by this workflow.
