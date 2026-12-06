# Synthetic long-history refresh experiment — 6 December 2026

Status: isolated performance experiment; not deployed. It is based on synthetic checkpoint/backup candidate `3392edd8a55fb6a2907342a75807fec262e06ca9` and does not change saved data or the approved Track presentation.

A full 1,825-day synthetic browser profile showed repeated complete workspace copies and hidden history calculations among the costs of saving. The hidden workout picker itself took roughly 12 ms in one run and was not a useful target.

This change provides a defensive, independently cloned snapshot of only running and paused sessions to the existing one-second floating timer. Its selection follows the existing active-timer filter, and the previous full-workspace reader remains the fallback. Separately, a Today or Track manual save invalidates Track History and Review but rebuilds only the visible Track tab; opening History or Review still reads current records. No activity, timer, notification, date calculation or saved checkpoint is modified by these read-only changes.

In one local synthetic Chromium run with 14,602 sessions, eight calls to the prior full-workspace reader plus active filter took 32–38 ms each; the narrow snapshot took 0–1 ms and returned equal records. One full synthetic manual save was about 5.0 seconds versus about 5.6 seconds in a separate baseline run; this is not a controlled statistical comparison or an Android result. Large saves still take several seconds and remain a performance limitation.

Focused local browser tests cover active and paused timers, independent copies, fallback, pause/resume, Today gap save and History navigation, both themes, reduced viewports, multiple manual activities, stale and uncertain writes, History pagination and overnight timers. The full five-year test retains the original >7 MB threshold and was not shortened. Physical Android, notification delivery and long-term device performance remain unverified.
