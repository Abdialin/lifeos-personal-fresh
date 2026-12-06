# Habit-plan approval — authenticated synthetic loopback

On 4 December 2026, synthetic candidate `1bcdfa8` passed a disposable authenticated loopback rehearsal in dark 393 × 780 and light 320 × 480 browser viewports. [Dark](habit-plan-dark.png) · [light](habit-plan-light.png). The retained approval form now uses light colors in light mode; surrounding older report cards remain dark, a known visual difference.

The test followed Plan → Improve → advanced planning → Review proposal, declined and then approved a normal synthetic proposal, reloaded without duplication, and separately refused a newer-copy conflict. The server's synthetic state remained unchanged and all non-GET API writes were blocked. Asset hashes matched the local candidate. The server used an isolated temporary SQLite database and demo credentials; no personal or hosted records were accessed. This does not establish hosted behavior, device performance, native Android confirmation or user acceptance.
