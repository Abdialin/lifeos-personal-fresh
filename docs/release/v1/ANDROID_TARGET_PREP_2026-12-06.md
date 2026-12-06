# Android target preparation — work in progress

The existing wrapper trusted only the protected original Preview. This isolated branch adds an explicitly selected build-time target for the separate synthetic Preview while keeping the original as the default. Only two exact HTTPS origins are permitted; arbitrary build values fail. Native message and file operations remain scoped to the chosen origin.

The existing application ID, package namespace and signing configuration are unchanged. The established CI workflow for a side-by-side signed Preview remains separate. No keystore was read or generated here and no APK was built, installed, signed or published. A future personal backend needs its own reviewed configuration; this branch does not authorize or perform a personal-data migration.

The compile-only workflow must pass for both targets before integration. Actual Samsung WebView system bars, keyboard, notifications, timers, offline recovery, signature and user acceptance remain unverified. Before a signed build, confirm the intended package, existing signing fingerprint, target environment and device-data preservation.
