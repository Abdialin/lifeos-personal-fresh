# Hosted synthetic six-section verification

Application `3dce6cf86be204705ab63960c2a769da3cd0695a` was served by isolated synthetic Render deployment `dep-dcal1avlk1mc73aljobg`. All sixteen Chromium navigation contexts passed: empty and synthetic-populated browser-local workspaces, dark and light themes, at 320 × 480, 360 × 640, 393 × 780 and 412 × 780. The test checked exact hosted asset bytes, selected six-section navigation, 44 px navigation targets, no horizontal overflow, classification examples, disabled imports, no browser exceptions and unchanged local/server records. Non-GET application API requests were blocked. The populated fixture includes synthetic activities, an overlapping session, a running timer, a commitment, a task and two goals; it does not populate every kind of LifeOS record.

The 48 screenshots are the populated first screen of each section at the four widths, not every subsection. Each link below pairs the supplied reference with the 393 px captures. Data, device chrome and viewport proportions differ, so these links support visual review but are not an automated proof of design equivalence.

| Section | Supplied reference | Synthetic dark | Synthetic light |
| --- | --- | --- | --- |
| Today | [Overview](../../../design/today/reference/Overview.png) | [393 px](six-dark-dashboard-393.png) | [393 px](six-light-dashboard-393.png) |
| Track | [Live tracking](../../../design/release-v1/02_Track/Live_tracking.png) | [393 px](six-dark-tracking-393.png) | [393 px](six-light-tracking-393.png) |
| Plan | [Overview](../../../design/release-v1/03_Plan/Overview.png) | [393 px](six-dark-schedule-393.png) | [393 px](six-light-schedule-393.png) |
| Goals | [Overview](../../../design/release-v1/04_Goals/Overview.png) | [393 px](six-dark-goals-393.png) | [393 px](six-light-goals-393.png) |
| Insights | [Release board](../../../design/release-v1/05_Insights/Release_board.png) | [393 px](six-dark-analytics-393.png) | [393 px](six-light-analytics-393.png) |
| My Life | [Release hub board](../../../design/release-v1/06_My_Life/Release_hub_board.png) | [393 px](six-dark-life-393.png) | [393 px](six-light-life-393.png) |

Additional actual-host synthetic tests passed for secure sign-in, independent sessions, logout revocation and copied-cookie refusal; optional notes and photo exports through a mocked native bridge; and a 63 MB mock-native photo export. These do not establish native Android, personal-data persistence, real-device backup or user acceptance. The independent [browser multipart / keyboard test](../hosted-browser-parts-3d-20261206/README.md) and [Plan/Goals timer and focus checks](../hosted-hold-3d-20261206/README.md) are recorded separately.

The same-fixture comparison with the previous hosted build found 4 of 48 screenshots with any pixel differences; the largest mean RGB difference was 0.0001114 on a 0–255 scale. [Comparison data](comparison-to-e0.json). This checks for changes from the previous build; it is not an automated comparison to the approved references.
