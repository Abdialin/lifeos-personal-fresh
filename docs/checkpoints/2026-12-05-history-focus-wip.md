# Unverified LifeOS work checkpoint — 5 December 2026

This isolated preservation branch is based on application commit `756d9e734924edccf265d6b2e1a494f304f16d8d`. The tracked application on this branch is unchanged from that commit. The patch in this directory preserves subsequent uncommitted source, workflow and test edits, while new synthetic tests are stored at their intended paths. It is not a verified or deployable candidate.

To resume in a clean, disposable checkout of this branch, review and apply `docs/checkpoints/2026-12-05-history-focus-wip.patch` with `git apply --check` followed by `git apply`. Preserve the original workspace and other recovery checkpoints. Re-run pending tests and address any failures before committing application changes or deploying. The original workspace is not replaced by this branch.

A five-year synthetic browser run with the experimental changes opened, paged the full-history chart, saved and reloaded 14,602 synthetic sessions, 3,650 plans, 3,650 meals, 608 workouts and 1,825 habit checks. Its reported browser heap was high; a new memory measurement and lazy relationship-editor tests are pending. The 30-month synthetic paging test passed. Exact-commit CI, secure account integration and durable backups remain unverified. See `docs/LIVE_PROGRESS.md` on `codex/preview-storage-safety-20261127` for current status and external blockers.
