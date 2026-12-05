# Unverified LifeOS history and integration checkpoint

This branch preserves work in progress based on application commit `756d9e734924edccf265d6b2e1a494f304f16d8d`. It is not a deployable application commit. Production, the original Preview, staging and the SQLite synthetic fallback were not modified.

To restore into a separate clean checkout of that exact commit, run `git apply --check docs/checkpoints/2026-12-05-history-focus-wip.patch` and only then apply that patch. The seven added files in this branch are also required; copy them from this branch. Preserve any pre-existing workspaces.

The patch contains long-history rendering and pagination, the Insights report handoff, Overview focus restoration, existing test-path corrections, and targeted CI wiring. The accompanying synthetic performance note records measurements and open limits. A five-year synthetic browser exercise and six-section responsive checks passed locally. The initial local clock-change editor regression failed because it expected a legacy history filter to have been changed by the new Track view; a revised check explicitly exercises the legacy filter and is awaiting its final result. Exact-commit CI, hosted verification, Android verification, production data backup and the full account gate remain outstanding. Review the current live progress document and test results before promoting any changes.
