# Hosted synthetic Settings timer — before and after

| Browser viewport | Before | After |
| --- | --- | --- |
| Dark, 320 × 480 | [38cfe12](before-dark.png) | [7b8dfee](after-dark.png) |
| Light, 393 × 780 | [38cfe12](before-light.png) | [7b8dfee](after-light.png) |

Before: the floating timer covered part of a lower Settings control or its surrounding text. After: the same timer stays visible in a sticky row, and selected recovery controls remain reachable while scrolling. The scroll positions are not identical; the captures illustrate the obstruction and corrected layout, not a pixel comparison. They contain synthetic data only. Synthetic-service file imports remain disabled.

The hosted application matched the tested source hashes, and both-theme hosted tests checked the timer row and control hit targets with API writes blocked and unchanged synthetic server state. Local and GitHub tests additionally exercised pause, resume, existing timer navigation and reduced-height/desktop browser states. This evidence does not establish Android keyboard, system-bar, notifications or physical-device behavior.
