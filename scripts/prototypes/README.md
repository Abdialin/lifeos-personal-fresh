# Synthetic-only multi-year checkpoint experiment

These files are test instruments, not application code. They are never loaded by `index.html`, the server or Android. The temporary storage adapter overrides `Storage.prototype` only inside synthetic Playwright contexts explicitly marked `__LIFEOS_SYNTHETIC_LARGE_TEST__`. Do not deploy or enable it for real data.

The full-size synthetic scenarios retain 1,825 days and a minimum 7,000,000-byte workspace. One exercises all sections, earliest accessible history, an unlogged-interval save, reload and refusal by an older client. Another uses a fresh temporary SQLite server with random per-run credentials and two isolated browser contexts to exercise synchronization and an offline conflict. They contain no personal records and do not connect to a hosted application.

A successful experiment shows only that a test shim can handle these synthetic scenarios. It does not fix the actual application's local-storage limit, establish safe migration, guarantee old-tab behavior for a production codec, validate private recovery or prove native Android performance. The shipped application still uses its existing checkpoint format. A deployable capacity solution needs real application integration, lossless upgrade and rollback, backup/recovery, quota and corruption handling, concurrent tabs, server limits, offline sync, and device verification.

The browser harnesses require `playwright@1.65.2`, `pako@2.1.0`, Chromium and Python 3. Run only on an isolated local or CI environment using synthetic data:

```
node tests/synthetic-large-history-app-probe.cjs
node tests/synthetic-large-history-sync-probe.cjs
```
