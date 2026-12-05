# Android readiness checkpoint — 5 December 2026

This is a source review only. No APK was built, installed, signed, published or verified on a device in this work. Browser viewport results do not establish native insets, keyboard, notification, background or Samsung behaviour.

## Existing configuration observed

- `android-companion/app/build.gradle.kts` specifies release application ID `com.lifeos.companion.beta`, version code 14 and version name `0.14-v248-today-aplus`. The debug build appends `.preview` to that application ID. The older `SIGNING_AND_SAFE_UPDATES_V238.md` describes a `.dev` debug suffix; this conflicts with the current source, so verify the exact artifact and installed package before using any historical instructions.
- The release signing configuration reads an existing externally supplied keystore and associated credentials only when all required environment values are present. The Android workflow has separate signed and disposable-build handling. The presence, identity, custody and certificate fingerprint of the permanent signing key were not inspected or verified here. Never create a replacement key, uninstall an existing app, clear app storage or assume a debug signature can update an installed package.
- `MainActivity.kt` currently hardcodes and trusts `https://lifeos-today-aplus-preview.onrender.com`, the protected original Preview, including the native message bridge and file picker. It is not configured to load the separate synthetic service. Building this source as-is would not produce a native wrapper for the current isolated synthetic Preview.
- Source includes native system-bar and IME inset handling for Android 11+, an origin-scoped WebView bridge, notification and exact-alarm paths, a foreground timer service and JSON file-picker handling. Their presence is not a pass for any physical-device acceptance criterion; older API levels and background restrictions also need review.

## Before any future signed Preview build

1. Establish an approved, synthetic-only target and review all URL, navigation, HTTP-authentication, bridge and import/export trust checks together. Do not silently redirect the installed personal-data app to a different backend or relax origin checks.
2. Verify the currently installed package, version and public signing-certificate fingerprint using the user's established trusted process. Reuse the same permanent key and application identity only when an in-place update is explicitly intended. Establish a safe version code and preserve device data.
3. Obtain the user's authorization for an APK build or installation; the earlier instruction was not to build an APK. Do not enable a workflow that builds one merely as a side effect of a web-only commit.
4. Verify the generated artifact's package and signature, then perform the staged Samsung checklist for both navigation modes, IME, safe areas, notification permissions/actions, offline and background timers, file export/import, app restart, and both themes. Record actual results separately from browser and CI checks.

The hosted SQLite synthetic Preview remains the fallback while PostgreSQL-backed full-app account isolation and private durable recovery are incomplete. This checkpoint does not approve any deployment, native release or personal-data migration.
