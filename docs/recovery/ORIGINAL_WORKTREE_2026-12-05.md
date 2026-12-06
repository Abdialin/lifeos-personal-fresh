# Original workspace preservation — 5 December 2026

Original path: `/workspace/lifeos-personal-fresh`. Original local HEAD: `28f6c122c41e98a38dd47cf9aa70a0554ea3729d`. The workspace was full; no reset, deletion, cleanup or overwrite was performed.

The adjacent patch is the exact read-only `git diff` of the three modified tracked files: the subsection acceptance matrix, `lifeos_unified_analytics.js`, and `tests/activity-averages.cjs`. Its analytics/test changes are present and extended in application candidate `3eed885d7cd9d0f22bec845536cdaa9f910bdd5f`; the patch is retained for audit/recovery against the original base, not for blind application to the candidate.

The following untracked directories remain in the original workspace: `plan-verification/` (about 2.2 MiB), `today-verification/` (about 3.3 MiB), `visual-results/` (about 17 MiB), `__pycache__/` and `scripts/__pycache__/`. Their contents were not deleted. They have not yet been independently archived or cleared for public publication; screenshots may contain private information. Preserve the environment until their contents can be safely inventoried and copied to an appropriate location.

The latest candidate and its CI evidence reside on GitHub independently of this old workspace. GitHub-hosted runners are available for clean builds and browser tests.
