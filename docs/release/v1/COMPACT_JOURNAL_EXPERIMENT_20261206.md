# Synthetic compact-journal experiment — 6 December 2026

Status: isolated experiment; not deployed and not a solution to browser storage quota.

This change avoids copying the full replacement value at each level of an existing format-2 journal delta until a replacement is actually needed. It does not change the stored format, introduce compression, move data, or modify original records. A deterministic 1,000-workspace synthetic regression corpus checks byte-identical deltas against the previously shipped implementation, round trips, unknown fields, and source immutability. Unusual unsupported keys and non-JSON data are checked to fail closed. Existing recovery, stale-tab, uncertain-write and persistence tests remain applicable.

An isolated browser run with a test-only storage shim retained the full 1,825-day, approximately 14,602-session and 29,200-event synthetic scenario. It navigated all sections, opened the oldest history, saved a manual activity once and reloaded without losing the fixture. The shim is not part of this application change and cannot establish that the normal application can save this dataset. The unmodified browser storage still cannot reliably accommodate the approximately 7.4 MB checkpoint. The full save remained approximately 5.4 seconds in this one synthetic run, so an end-to-end performance improvement has not been demonstrated.

A separate synthetic journal-only benchmark showed smaller CPU times, but it does not measure a complete application save, Android WebView or a real user's data. More representative benchmarking and full exact-commit regression are needed before considering deployment. Until a separate capacity-safe storage design is implemented and verified, several years of personal data cannot be treated as release-ready.
