# Settings storage status — synthetic browser evidence

The Settings storage-health indicator was hidden after it moved from Track. WIP
commit `dc72249` restores it and refreshes the status without rewriting data.
The screenshots use an offline synthetic fixture; no personal records were used.

- [Dark, 320 × 480](settings-storage-health-dark.png)
- [Light, 393 × 780](settings-storage-health-light.png)

These captures document the corrected status in the current Settings interface,
not a comparison to an unavailable Settings reference and not native Android or
keyboard verification. Longer panels require scrolling; the fixed bottom
navigation is visible. `tests/settings-storage-health.cjs` exercises both themes,
compact and unreadable recovery copies, and delayed Settings initialization.
