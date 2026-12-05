# Synthetic Neon current-revision browser rehearsal — unverified checkpoint

Base application commit: `c870350bc7ffca6a73089f057e729d58cff95d84`. Apply the adjacent patch only to that exact tree in an isolated worktree. It adds a fixed, new synthetic database selection and a one-time branch, and expands the actual LifeOS browser test with a routine save, restart and fresh-device sync. The new synthetic Neon database had **not** been created at this checkpoint. The other synthetic databases and SQLite hosted fallback must not be reset or reused.

Local guard tests passed. The first local disposable-SQLite full-app run reached the final navigation but reported a browser exception; this is unresolved and the provider rehearsal must not run until diagnosed. A redacted local debug run was started. Do not treat this WIP or any skipped test as a pass. No credentials or personal records belong in this patch.
