# Android target preparation — work in progress

The existing wrapper trusted only the protected original Preview. This isolated branch adds an explicitly selected build-time target for the separate synthetic Preview while keeping the original as the default. Only two exact HTTPS origins are permitted; arbitrary build values fail. Native message and file operations remain scoped to the chosen origin.

The existing application ID, package namespace and signing configuration are unchanged. The established CI workflow for a side-by-side signed Preview remains separate. No keystore was read or generated here and no APK was built, installed, signed or published. A future personal backend needs its own reviewed configuration; this branch does not authorize or perform a personal-data migration.

The compile-only workflow must pass for both targets before integration. Actual Samsung WebView system bars, keyboard, notifications, timers, offline recovery, signature and user acceptance remain unverified. Before a signed build, confirm the intended package, existing signing fingerprint, target environment and device-data preservation.

## Native isolation blocker

The existing native encrypted sync-token preferences, timer action state, alarm recovery and planned-notification preferences are scoped to the Android application package, not the web origin. Building the synthetic target over an existing package that contains personal state could expose or alter that state even though the WebView host changes. This workbench does not isolate those stores. **Do not assemble or install a synthetic-target APK into an existing personal or Preview package until a separate, reviewed native isolation and installation plan is verified.** A genuinely separate test package with the existing permanent signing arrangement may be an option, but package availability, update behavior, signing fingerprint and the user's authorization must be established before any build or installation. Physical notification, timer and backup behavior remains untested.
