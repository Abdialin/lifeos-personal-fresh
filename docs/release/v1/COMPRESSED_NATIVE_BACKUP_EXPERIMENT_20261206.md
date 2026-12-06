# Synthetic large Android-backup experiment — 6 December 2026

**Status: isolated experiment; not deployed, not a signed APK and not verified on Android.** The current synthetic Preview remains on application `da62b308465b32e1aedb6e871d6229ec86e761dc`. The earlier compressed-checkpoint experiment `9a33227ee2775cb385ce07a57f2aeb10611f06ee` passed its own exact-commit synthetic workflow.

The established Android bridge accepts at most 10,000,000 UTF-8 bytes and requires a user-selected file with native read-back confirmation. The experiment leaves that bridge, native code, package and signing untouched. When a recovery bundle is too large for the bridge, the web code proposes a versioned gzip/base64 JSON envelope. It verifies the complete round trip before requesting the existing bridge. The envelope prominently states that the backup is **unencrypted**; compression provides no secrecy. If the bundle remains too large, verification fails or the decoder is unavailable, no backup is claimed and original data remains in place.

An isolated Chromium test used a **mock** of the native messaging boundary with a full synthetic 1,825-day, >7 MB workspace. Its >15 MB recovery bundle was encoded below the unchanged 10 MB bridge limit, decoded independently by Python, reviewed and restored into a separate fresh browser, then reloaded. A running timer was paused for review. Separate reviewed exercise-details, favourites and challenge-history recovery paths are tested with the same compressed envelope. These are browser and simulated-bridge tests: they do not prove Android picker, native byte verification, keyboard behavior, device memory or Samsung performance.

The offline decoder uses only Python's standard library. It validates bounds and gzip integrity, never uploads data, refuses to overwrite an existing output, and creates a new file with private permissions. After the format is delivered and verified, an owner could run:

```text
python scripts/decode_compressed_recovery.py <private-compressed-backup.json> --output <new-private-recovery.json>
```

Keep both files private. A failure may leave a partial newly created output; do not rely on it. Recovery bundles do not include device-only notes and meal photos, and some preferences require separately reviewed restoration. Neither this decoder nor a simulated bridge is an off-provider backup schedule, secure backup destination, physical Android test or proof of browser/Android synchronization. Actual Android export, app restart, independently stored backup, import, native device verification and all remaining personal-release blockers must be resolved before claiming readiness.
