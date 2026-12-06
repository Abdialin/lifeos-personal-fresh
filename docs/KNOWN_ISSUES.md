# Known issues and evidence gaps

## Relationships editor can be moved out of Settings

**2026-12-04 20:10 UTC:** Correction `c26fd25` is integrated and passes the deterministic local test and seven related files; synthetic port `82f274e` passes loopback. Exact CI and hosted verification remain open, and the live synthetic service is still affected.

At 2026-12-04 19:54 UTC, hosted synthetic testing reproduced the editor being moved into hidden Track history by a late legacy initializer. Deterministic WIP test `f273268` failed before the fix; WIP `6deb9f9` preserves Settings-owned panels and passes both-theme / two-size local tests plus seven related files. Integration, exact-commit CI and hosted recheck remain. No personal records were used. [Failure evidence](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/wip-synthetic-snapshot-20261204/docs/design/track/current/v1-relationships-hidden-20261204/README.md).

## Recent sample and habit-planning fixes need hosting

Application `5133df8` corrects a reproduced failed sample-seed rollback and a habit-plan changed-copy overwrite, and makes the Plan-to-Insights approval form visible. Focused local tests and synthetic authenticated loopback passed; exact CI and hosted verification remain open. The live synthetic service remains on earlier `7eb5e7b`. The retained approval form now supports light mode, but surrounding legacy report cards remain dark in light mode. Android confirmation dialogs, system navigation and user acceptance are unverified. [Evidence and current state](LIVE_PROGRESS.md).

## Shared tracking transaction needs changed-copy protection

**2026-12-04 16:59 UTC:** Guard `86449dc` passed focused and cross-section local synthetic checks; exact CI, corrected synthetic deployment and hosted verification remain open. Live synthetic `7eb5e7b` remains affected. [Live checkpoint](LIVE_PROGRESS.md).

On 4 December, synthetic test `c81523a` reproduced a legacy reviewed-gap action overwriting a separately changed browser mirror through the shared `trackingCommit` helper. WIP `a601d48` applies the existing recovery-copy preflight at that boundary; focused checks passed and a broad cross-section batch runs. The live service and older synthetic candidates remain affected. This is an application-wide data-safety blocker; the check is optimistic and cannot make an uncooperative older writer atomic. No personal or hosted data was used in the test. [Live checkpoint](LIVE_PROGRESS.md).

## Distraction classification needs changed-copy protection

**2026-12-04 16:59 UTC:** Guard `86449dc` passed focused and cross-section local synthetic checks; exact CI, corrected synthetic deployment and hosted verification remain open. Live synthetic `7eb5e7b` remains affected. [Live checkpoint](LIVE_PROGRESS.md).

On 4 December, offline synthetic test `bde3f99` reproduced distraction classification overwriting a changed browser workspace mirror. Guard WIP `0e3b1bd` passed focused local safety tests; integration, CI and hosted verification remain open. No personal or hosted data was used. The live synthetic service and staged candidates remain affected. [Live checkpoint](LIVE_PROGRESS.md).

## Gap and manual past saves need changed-copy protection

**2026-12-04 16:59 UTC:** Guard `86449dc` passed focused and cross-section local synthetic checks; exact CI, corrected synthetic deployment and hosted verification remain open. Live synthetic `7eb5e7b` remains affected. [Live checkpoint](LIVE_PROGRESS.md).

On 4 December, offline synthetic regression `e8492d1` reproduced a gap save overwriting a separately changed browser workspace mirror. Manual past activity uses the same save handler; its regression case was not reached because the gap assertion failed first. No hosted or personal data was used. The current service and staged synthetic candidate remain affected. Hold deployment while the shared entry path receives the existing recovery-copy preflight and failure handling, and verify normal / stale / uncertain saves. [Live checkpoint](LIVE_PROGRESS.md).

## Shared activity-details save can overwrite a changed browser copy

**2026-12-04 16:32 UTC:** Guard `c626212` passed focused and affected local synthetic checks. Exact-commit CI, corrected synthetic deployment and hosted verification remain open; live synthetic `7eb5e7b` remains affected. [Failure and limits](release/v1/ACTIVITY_REVIEW_CHECKPOINT_SAFETY_20261204.md).

On 4 December, offline synthetic regression `2ce6350` reproduced a category save overwriting a separately changed `lifeos-live-v1` mirror and replacing the recovery checkpoint. The shared handler also saves other reviewed activity fields and certain time corrections; it is reachable from Today, Track and other sections. The test used no personal data or hosted state. The current synthetic service and staged candidates remain affected. Hold deployment and personal-data use of the affected path until an existing recovery-copy preflight, failure handling and regression checks are implemented and verified. [Live checkpoint](LIVE_PROGRESS.md).

## Legacy activity relationships are inaccessible in examined paths

**2026-12-04 16:16 UTC:** Guarded editor `d53e894` passes local synthetic safety / mobile checks; exact CI and hosted verification remain open. The running synthetic service still has the older hidden editor. [Evidence](design/track/current/v1-activity-relationships-wip-20261204/README.md).

On 4 December, an offline synthetic probe found the existing descriptive parent / subactivity editor hidden in current Track and advanced Settings paths. The old navigation classifies the panel as Track but its CSS and moved parent require Settings. A source search found no replacement editor. Its legacy save handler uses first-match IDs and lacks a stale-form guard, so exposing it unchanged could modify an unintended record. Preserve existing relationship data; a safe accessible replacement and browser verification remain open. This does not imply that concurrent timers or interval accounting have failed. [Live checkpoint](LIVE_PROGRESS.md).

## Today category legend can lag a saved correction

**2026-12-04 15:46 UTC:** Focus-safe correction `b1756a9` passes the new cross-section / running-timer / keyboard-focus tests and twelve related local regressions. Timeline Functional passes locally, but Browser remains Partial pending CI and hosted verification; synthetic `7eb5e7b` remains affected. The original failure and the first immediate-redraw focus failure are preserved. [Evidence](design/today/current/v1-cross-section-clock-20261204/README.md).

A synthetic cross-section test on the currently deployed application assets changed a University activity explicitly to Fitness. The saved category, Today snapshot and tested downstream evidence updated, but the visible Timeline legend could still show University immediately afterward. The strengthened test failed on the autumn light case; an earlier dark capture showed the same stale legend. Periodic refresh may later correct it; the real-browser delay is not yet measured. No original record or duration was lost. At the time of discovery, Timeline Functional and Browser were Partial while a focused correction was prepared. [Live checkpoint](LIVE_PROGRESS.md).

## Slow hosted synthetic reloads through the managed browser connection

**Current synthetic status, 15:13 UTC:** Advisory preload hints are live on synthetic `7eb5e7b`; hosted recovery / reviewed-day / clock-edit checks passed with 16 managed-browser reloads of 2.987–4.155 seconds. [Evidence](design/performance/v1-preload-hosted-7eb5-20261204/README.md). The original failures remain failures, and direct-phone performance / cold-start availability remain unverified. No cache policy or original Preview was changed.

On 4 December, two unchanged hosted activity-editor checks failed at the 15-second reload timeout on synthetic `28e45fc`. A traced diagnostic retained the same functional assertions and completed four reloads in 16.788, 17.549, 18.760 and 17.624 seconds; each had 256 completed requests, one still-pending activity-intelligence script and no failed requests at DOM readiness. System-trust health / login returned 200 and the queried error-level app logs were empty. The precise cause is unproven; managed-proxy / many-asset latency is plausible, but direct Android loading has not been measured. Treat this as an open performance / availability concern, not a release-ready or device-verification pass. Test-only branch `codex/wip-synthetic-hosted-load-20261204` uses a 60-second reload ceiling while reporting any load above the original 15-second threshold; functional assertions remain in place. The original failed runs remain failures.

A single matching dark 393 × 780 disposable-loopback diagnostic reloaded in 2.106 seconds with the same 256 completed requests and no failures. The current HTML references 163 external scripts and 92 stylesheets; the synthetic server sends `Cache-Control: no-store, max-age=0` for application assets. Authenticated hosted responses for the HTML and Track script used Brotli compression and the same no-store directive. This supports an external connection / hosting contribution to the observed difference, but does not isolate the proxy, server or device and does not measure a phone. Do not enable caching or rearrange scripts without a versioning, stale-code and data-safety regression plan.

An isolated browser-only experiment with same-origin preload hints measured 19.131–21.290 second baseline readiness versus 3.338–3.599 seconds with hints in three pairs; synthetic records were unchanged. Application `d292495` integrates advisory hints without changing the original tags, script order or no-store policy. Focused and broader local cross-section checks passed, but exact CI, hosting and direct-device verification remain open. [Experiment](performance/ASSET_PRELOAD_EXPERIMENT_20261204.md).

## Older one-step forgotten-timer control not found in examined paths

A new reviewed earlier-finish route is integrated as `e448888`, passed all five exact-commit workflows and passes local / synthetic loopback checks. It preserves existing pause segments and unrelated running timers, rejects stale or inconsistent data, and records the prior timeline in the audit. Local synthetic and related Track / Today regressions passed in both themes. It passed the hosted synthetic reviewed-finish / mocked-bridge check on `69343fb`; actual Android behavior is unverified, and this does not establish that the old legacy control itself is accessible. [Local evidence](design/track/current/v1-forgotten-timer-recovery-wip-20261204/README.md).

A synthetic read-only navigation probe found the old `trackingRecoveryPanel` / `reviewForgotten` control hidden in the current Track tabs and advanced Settings path. The current UI can explicitly finish a long-running timer and then edit its end in Track History; [`track-forgotten-correction.cjs`](../tests/track-forgotten-correction.cjs) passed locally with pauses, edit audit, another running timer and reload preserved. That is a two-step workaround: between steps the saved end is the time of finishing. It does not establish that the original single-step route is accessible, nor native behavior. Continue auditing any other recovery entry points before claiming the old path restored; do not expose the legacy write handler without a safety review.

## Activity edits at clock changes — corrected on synthetic Preview

**Current status:** Application `0f48cb3` passed all five workflows and synthetic `28e45fc` passed hosted repeated / skipped-time, audit and reload checks; the hosted recheck on live `69343fb` also passed in both themes with synthetic server state unchanged. [Hosted evidence](design/track/current/v1-activity-clock-hosted-28e45fc-20261204/README.md). The original Preview has not been updated and its old behavior must not be assumed corrected. Native Android and user acceptance remain open.

**Historical investigation:** On `9278644`, synthetic Track History edits of a finished session silently saved the browser's default occurrence for repeated local `02:30` on the Stockholm autumn clock change, and normalized nonexistent `02:30` on the spring change to a different time. Both tests expected the original workspace to remain unchanged until the time is unambiguous and failed. The existing edit audit retained the previous synthetic segment, but that does not make the silent choice acceptable. The same editor is reached from Today details. At the time, clock-boundary edits were held pending correction; unchanged timestamp fields retained their original precision. No personal records were used. WIP [`76d22b6`](https://github.com/Abdialin/lifeos-personal-fresh/commit/76d22b6ff3d72e38f9ef706079e715de26e30871) passed the focused repeated / skipped-time guard and related local regressions; it was subsequently integrated as `0f48cb3`; the current status above records CI and hosted verification. [Screenshots and test detail](design/track/current/v1-activity-edit-clock-wip-20261204/README.md).

## Synthetic service wake delay — observed, cause unconfirmed

On 4 December at 11:36 UTC, health and login requests to the free synthetic service each timed out after 30 seconds without a response. Retries returned HTTP 200; Render reported the service live and returned no error-level application logs for the queried period. A free-service cold start is plausible but not proven. Allow time for the service to wake; do not treat this as a durable or always-available environment. The original Preview was not modified.

## Advanced Plan comparison weekday focus — corrected on synthetic Preview

**Current status:** `0f48cb3` passed all five workflows and synthetic `28e45fc` passed the hosted focus / values check. [Hosted evidence](design/plan/current/v1-advanced-compare-hosted-28e45fc-20261204/README.md). Native Android and user acceptance remain open.

**Historical investigation:** A synthetic probe of the retained advanced Plan comparison found keyboard / pointer selection dropped focus even though its selected-day recorded, planned and overlap values were correct. The local correction and regression in [`74c62e9`](https://github.com/Abdialin/lifeos-personal-fresh/commit/74c62e9f1b2ba04608d66266d87c64e748a58d0e) passed in both themes and reduced mobile viewports; related Plan and six-section tests passed. It was integrated in application `9278644` and rehearsed synthetic port `70c1d31`; the current status above records subsequent CI and hosted verification. [Triage](release/v1/HISTORICAL_DIAGNOSTIC_TRIAGE.md).

## Habits heading stability — corrected on synthetic Preview

**Current status:** `0f48cb3` passed all five workflows and synthetic `28e45fc` passed the hosted heading / draft check. [Hosted evidence](design/my-life/current/v1-habits-heading-hosted-28e45fc-20261204/README.md). The exact cause of the earlier intermittent CI failure remains unproven; Android and user acceptance remain open.

**Historical investigation:** The `d679747` [My Life Habits / Routines job](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47317801860/job/144989194385) failed `tests/my-life-habits-navigation.cjs`: after changing the reviewed date, the previously captured heading was no longer connected. The same job passed on `1cec8b7`, whose Habits code is the same, indicating a timing-sensitive failure; its exact cause is not yet proven. The focus-module refresh currently rebuilds its toolbar, which is a candidate mechanism under investigation. Final WIP `6325b05` corrects deterministic hazards: an unchanged refresh replaced the toolbar, a Habits update temporarily detached it, and changing optional actions could replace it again. Stronger both-theme tests, eight consecutive runs of the previously failing navigation test and Fitness / Nutrition / Hub cross-checks passed locally. The correction was integrated in `598b138`; the current status above records subsequent CI and hosted verification. The exact cause of the original intermittent CI failure remains unproven. No personal records were accessed.

## Calendar day selection focus — corrected on synthetic Preview

**Current status:** `0f48cb3` passed all five workflows and synthetic `28e45fc` passed the hosted selected-day focus / reachability check. [Hosted evidence](design/plan/current/v1-calendar-focus-hosted-28e45fc-20261204/README.md). Native Android and user acceptance remain open.

**Historical investigation:** On application `1cec8b7`, a synthetic browser probe selected a day from the Calendar week view. The day view opened, but rebuilding the calendar removed the focused control; the selected day did not retain keyboard focus. No saved records were changed. The historical diagnostic had required focus after day selection, so the observation demonstrated an accessibility defect rather than merely an obsolete selector. A correction was prepared separately in `/dev/shm/lifeos-mylife-areas-wip-20261204`, branch `codex/calendar-date-focus-wip-20261204`. Separate WIP [`76f5a02`](https://github.com/Abdialin/lifeos-personal-fresh/commit/76f5a02) transfers focus to the rebuilt day heading; both-theme keyboard / pointer / reduced-height and related Calendar / six-section tests passed locally. Its first expanded test failed because the Plan screen hides the global theme toggle; setup was corrected and the rerun passed. The current status above records subsequent CI and hosted verification. [Live checkpoint](LIVE_PROGRESS.md).

## Account profile and password management are not established

The active single-user browser authentication uses server-configured credentials and offers confirmation-protected sign-out; no in-app profile or password-change route was found. The separate opt-in account API is isolated from the existing workspace and its source explicitly lacks password reset and a reviewed PostgreSQL adapter. Do not enable it or migrate personal data as a shortcut. My Life Settings now exposes the existing sign-out and connection routes and says profile / password changes are unavailable in this view. A secure account-management design and its storage / migration review remain necessary before claiming those capabilities. [Subsection checklist](release/v1/MY_LIFE_AREAS_FRIENDS_SETTINGS_GATE_CHECKLIST.md).

## Synthetic hosted body-test timeout — harness weakness found, exact cause unproven

On synthetic `5152e89`, the first programmatic body-value test timed out on a second edit. An instrumented rerun passed and showed that the old harness clicked the editor while hidden in both themes. A [stronger visible-control test](https://github.com/Abdialin/lifeos-personal-fresh/commit/45fc00aa7835db7283bb0968bc2bd9f36044ea72) passed twice in both themes using actual browser clicks, with original precision retained and synthetic server state unchanged. No app defect was reproduced, but the timeout’s exact cause is not proven; preserve the original result and carry the stronger test into the next synthetic source port. This does not establish native Android behavior or personal-data safety.

**4 December, 00:55 UTC update:** The body unsupported-value correction and workout recovery safeguards passed all five `b27fe74` workflows and the relevant hosted checks on disposable synthetic `5152e89`. Older notes below remain as historical evidence.

## Body measurement edit could erase unsupported values — fixed locally, CI / hosting pending

On the current verification application, a synthetic measurement with an unsupported legacy weight was edited only for waist; the saved record replaced the unseen weight with `null`. [Failing WIP test](https://github.com/Abdialin/lifeos-personal-fresh/commit/82638b1). Application `c0e17ff` preserves unchanged values and refuses divergent or ambiguous body records during reviewed recovery; local and authenticated loopback tests passed. Fresh CI and synthetic-hosted verification are pending. Recovery conflicts require manual review. Preserve existing personal device data and backups; no personal records were accessed.

**21:10 UTC, 3 December update:** The previously reproduced Goals readiness, exercise-progress, weight-goal, workout / meal creation and Nutrition stale-write cases below passed the relevant local, five-workflow and authenticated synthetic-hosted checks on `31273ed` / `cdd3dec`. Their earlier headings and notes record the historical reproduction status, not the current deployment state. Raw plan / exercise backup bytes still require manual review; automatic restoration and fully atomic writes across uncooperative tabs remain unverified. Synthetic storage remains disposable, and native Android / personal-data safety are not established by these tests. [Evidence](release/v1/SYNTHETIC_HOSTED_VERIFICATION.md).

## Focused CI: Goals quantity review readiness race — fixed locally, CI / hosting pending

The `cc86b1a` [focused run](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47186248184) failed the cross-section quantity-evidence assertion: the legacy review showed a needs-review state rather than `4 / 20 pages`. A deliberately delayed calculator reproduced a genuine startup race. `31273ed` refreshes the legacy review on calculator readiness; the new test, unchanged cross-section test and related Goals regressions passed locally. Synthetic port `7996a26` passed authenticated rehearsal. The corrected focused workflow passed on `31273ed`; full CI and hosted verification remain pending. The original failed run is retained.

## Exercise-progress save could overwrite unsupported records — fixed locally, CI / hosting pending

A synthetic browser fixture showed that saving a new exercise-performance detail silently replaced an unsupported historical entry. Failing test [WIP `5ca64d5`](https://github.com/Abdialin/lifeos-personal-fresh/commit/5ca64d5784054b0b9f9b71d0132850f3c75a6d12) preserves the reproduction. Application `cc86b1a` guards the editor and related import, preserves raw recovery bytes and passed focused synthetic tests. Port `da74a7d` passed both-theme authenticated loopback rehearsal; current CI and hosted verification are pending. Automatic restoration of raw bytes is not implemented. No personal or hosted data was accessed; deployment remains held.

**19:18 UTC update:** Application `79b29b6` integrates locally passing safeguards for the workout / meal creation, Nutrition and example-utility risks below. CI and hosted verification are still pending; prior failure descriptions remain as reproduction evidence. Automatic exercise-plan recovery and fully atomic writes across uncooperative tabs remain unverified.

## Workout / meal creation may overwrite newer device data — reproduced; correction pending

Synthetic stale-device fixtures separately reproduced creating a workout or meal overwriting a newer body measurement in the legacy device mirror. The failing regressions are preserved on WIP [`f6a0797`](https://github.com/Abdialin/lifeos-personal-fresh/commit/f6a0797). No personal or hosted records were accessed. Preserve backups and avoid creating irreplaceable workout / meal records through these paths until the correction passes local, CI and hosted verification. Synthetic deployment is held.

## Water and Nutrition changes may overwrite newer device data — local correction under test

An intercepted synthetic water-log fixture reproduced overwriting a newer body measurement. The same unguarded persistence path is used by reusable meals and Nutrition settings. A local WIP applies the verified checkpoint to these actions and passes initial synthetic stale / duplicate / failed-write tests; it is not yet committed, integrated or hosted. Preserve device data and backups, and avoid relying on these actions for irreplaceable records until current verification completes.

## Example-data removal may overwrite newer device data — local correction under test

An intercepted synthetic fixture reproduced the older example-data removal utility replacing a newer measurement in the device mirror. A local WIP guards example add / remove as one checked health transaction, including duplicate IDs and uncertain writes; its focused synthetic test passed. It is not yet integrated or hosted. Do not use the example utility with irreplaceable data until verification completes.

## Weight-goal save could overwrite newer records — corrected locally, CI / hosting pending

A stale synthetic device fixture reproduced the existing editor overwriting a newer body measurement and dropping an unfamiliar field on the saved weight goal. The failing regression is preserved on WIP [`5252ef5`](https://github.com/Abdialin/lifeos-personal-fresh/commit/5252ef5). Application `e7c453f` now guards save and clear, preserves unfamiliar fields / drafts and passes local stale-workspace, stale-confirmation, failed / uncertain-write and reload tests. A synthetic port passed both-theme loopback and isolation checks. Current CI and hosted verification remain open; no personal or hosted records were used. Preserve device data and backups, and avoid weight-goal changes involving irreplaceable data until verified. Simultaneous uncooperative-tab writes are not proven atomic.

## Body trend counts examples and future values — local WIP correction

An intercepted synthetic fixture showed the existing body trend counting marked examples and a future measurement. WIP `5252ef5` excludes these, withholds ambiguous identities / invalid values and invalid goal progress, and passes its focused local trend and health-save checks. It is not integrated or deployed. Original saved entries remain accessible for review.

## Health history can hide or misdate invalid records — local WIP correction

Synthetic workouts and meals with missing dates were absent from the old history; an impossible date such as 30 February was displayed as a different day. WIP `4b61e69` retains them in a visible review group and leaves source records unchanged; its both-theme synthetic regression passed. This correction is not integrated or hosted, and the existing workout editor still cannot repair an invalid date. Preserve original records and backups.

## Precise body measurements cannot be edited — local WIP correction

An existing precise measurement such as 78.45 kg failed the old editor's 0.1 input step validation. WIP `ccb3aa9` accepts the precision without rounding and passed a both-theme real-route edit / reload test while retaining unfamiliar fields. It is not integrated or hosted.

## Exercise-plan local data can be lost on save or delete — fixed locally, CI / hosting pending

Synthetic tests reproduced three preexisting cases in `personal_exercise_plans_v95.js`: an unsupported plan disappears when adding another, two plans with the same ID disappear on one delete, and a newer tab’s plan is overwritten on a stale save. Application `3841f2b` passes synthetic safeguards locally; current CI and hosting remain pending. Raw exercise-plan bytes are included in recovery exports for review, but automatic restoration is not implemented and simultaneous uncooperative-tab writes are not proven atomic. Preserve original device storage and backups; avoid this editor for irreplaceable plans until the correction is verified.

## Insights category handoff hidden by My Life hub — corrected locally, CI / hosting pending

A synthetic user interaction from the legacy Insights category mix navigated to My Life while leaving the requested activity analytics hidden behind the new hub. `6b55ad6` explicitly opens the preserved detailed route; a failing-before / passing-after both-theme regression and the existing Goals cross-section check pass locally. Current CI and hosted verification remain pending.

## Fitness summary counts samples and future records — reproduced, open

A synthetic fixture with one real 60-minute workout, one marked 30-minute example and one future 35-minute entry showed 3 workouts / 125 minutes rather than the 1 workout / 60 minutes of current non-example evidence. Records were unchanged. The regression is preserved on the separate Fitness WIP; the [Fitness checklist](release/v1/MY_LIFE_FITNESS_GATE_CHECKLIST.md) records the visual and functional work. This is not yet corrected or deployed.

## Duplicate health-record IDs can cause multiple deletions — corrected locally, CI and deployment pending

`ee574c3` refuses ambiguous and stale health record mutations and passes targeted synthetic recovery tests locally; current GitHub and hosted verification remain open. Existing ambiguous IDs are preserved for review, not repaired. The currently hosted synthetic service does not contain this correction.

In the isolated verification code, deleting one body measurement, workout or meal when two saved records share the same identifier removes both matching records. Independent synthetic browser tests reproduced all three cases; no personal account, production data or existing Preview data was accessed. The body measurement editor also identifies edits only by ID and requires stale / missing-record review. [Failing regression on separate Fitness WIP](https://github.com/Abdialin/lifeos-personal-fresh/commit/9cd132cb85d2aa32b80322ec4d06a1581064a1d6). The My Life synthetic port is held until a guarded fix and appropriate regression / recovery verification pass. Do not use these delete / edit paths on ambiguous records; preserve existing backups.

## My Life overview example counts — corrected locally, current CI pending

A local synthetic fixture with one unmarked and one `source: development-seed` workout, meal and personal log showed two records for each in the My Life overview; the marked example entries should not become personal evidence. Both themes reproduced it and reload preserved all source records. The earlier overview filtered by date but not supported sample markers. This affected display calculations, not saved records. The integrated My Life batch filters supported markers and passes failing-before / passing-after synthetic regressions; current CI and deployment remain open. [Fixture, screenshots and next work](release/v1/MY_LIFE_HUB_GATE_CHECKLIST.md). Other evidence paths are not yet diagnosed.

## Legacy distraction report counts some examples — integrated, not yet hosted

A local synthetic model probe found that `LifeOSInsightsSuiteV94.distraction()` counts records marked `source: development-seed`, `isExample`, `developmentExample`, or `notes: Synthetic Preview test record` as ordinary distractions, although it excludes `seedBatch` and some other markers. It is used by older distraction reports; this does not change saved records. The current synthetic seed contains no distraction entries, but other workspaces may contain marked examples. The correction is integrated on `f8e3d43`, passed synthetic model / browser checks and all five workflows, and is deployed on the separate synthetic Preview as `f5179a4`. Historical personal workspaces and native-device behavior have not been directly verified. [Review checklist](release/v1/INSIGHTS_REVIEW_GATE_CHECKLIST.md).

## Habit editor draft during changed-evidence refresh — locally corrected

A local synthetic reproduction showed that when matching habit evidence changes and a foreground / visibility refresh runs, the habit review closes and an unsaved habit-form draft is discarded. The stored source record remained unchanged. A correction retains the connected editor and focus, refreshes and labels changed evidence, rejects stale or ambiguous habit edits, and preserves unknown definition fields. It passes the new both-theme synthetic regression and affected local habit / Today / My Life / six-section checks; GitHub and hosted verification are pending. Its definition check is not an atomic lock against uncooperative tabs. This is not proven to be the cause of the earlier intermittent CI failure. Avoid relying on an unfinished habit draft across background / foreground transitions in the currently deployed synthetic service until the fix is verified there.

## Older Insights panel startup — corrected in the synthetic Preview

The earlier synthetic Preview `a46fa0a` could render its older `lo94` review before goal data was ready and leave its goal cards empty until a later refresh. Application `0d60c36` passed all five GitHub workflows; its isolated synthetic port `0371a66` and the later live `9d48e51` passed unmodified authenticated hosted tests in both themes with the panel showing the real future-goal state and subsequent recorded progress. Synthetic server records remained unchanged; this does not establish behavior for every network timing, personal account or native Android device. The earlier hosted failures are retained in [testing](TESTING.md).

## Sync connection after browser reload

On 3 December, a disposable authenticated-server test saved a synthetic goal and its milestones to both local storage and the server. Reloading the original browser tab without opting to retain its sync token left the sync status disconnected; a subsequent synthetic task change stayed local and had not reached the server after 15 seconds. The acknowledged server revision remained recorded. The user must reconnect before relying on synchronization in this configuration. Tab-token preferences, automatic reconnection and native Android behavior require separate verification; this observation does not imply loss of the saved goal or activity history.

## Unplaceable ordinary plans

Agenda offers an explicitly confirmed time correction for a narrow class of uniquely identified, locally unlinked ordinary plans. Both times must be entered, and the original plan is preserved in its correction audit. Routine, recurring, externally linked, already audited and ambiguous plans remain read-only; links present only on other devices cannot be ruled out. Synthetic browser tests cover the supported path and recovery checks, not native or deployed behavior. The broader Agenda gates remain partial.

## Divergent saved copies

The local development build now stops saving and sync when it detects a mismatch between saved copies during routine confirmation, and retains divergent noncompact recovery copies on startup. The recovery bundle includes the canonical checkpoint and raw mirrors, but there is no verified in-app workflow to compare and merge all divergent copies automatically. They must be preserved and reviewed before choosing a recovery path. The checks are not an atomic lock across uncooperative tabs, and an already-started upload may still finish. This safeguard has synthetic browser coverage; it has not been deployed or verified on Android.

## Unplaceable scheduled routines

Today now preserves readable numeric-string timestamps as read-only routine entries and lists routines whose dates cannot be interpreted without assigning them to a day. It withholds affected Today plan counts, planned period totals and unscheduled windows rather than claiming completeness. There is no verified in-app repair for those dates; keep a recovery backup. Plan, Goals and Insights have not yet been comprehensively audited for these malformed schedule records and may omit them or show incomplete metrics. Do not treat this targeted Today safeguard as a cross-section data-integrity pass.

## Malformed routine logs

A null, undated or ambiguous personal-log entry is retained and makes the affected Today count or Plan recovery summary unavailable for review; Agenda warns that its visible log list may be incomplete. History and My Life now also withhold uncertain summaries; History offers the existing recovery export and explicitly warns that a requested browser download is not a verified backup. The History list still filters out non-object entries and cannot repair their identities or dates, so it must not be treated as complete. Keep existing backups and use a safe recovery review. Automatic repair, native backup verification and a complete integrity audit of other consumers remain open.

## Device-only notes

Private notes remain separate from activity backups and must be exported independently. Editing is unavailable in browsers without Web Locks, to avoid uncoordinated writes; support in the installed Android WebView is not yet verified. Updated tabs use the same lock and check the stored revision, but an older version or other writer that does not cooperate with the lock can still race. Unreadable data and uncertain saves require export and recovery review; the application does not automatically repair them.

## Android bottom navigation

The user's 25 November 2026 Android screenshots show the six-section bar floating above the Android navigation area and content visible beneath it. The exact installed build, navigation mode, insets and WebView viewport measurements have not been captured. `MainActivity.kt` uses `SOFT_INPUT_ADJUST_RESIZE`, disables decor fitting on API 30+, and applies system-bar/IME margins; Preview web code independently positions the bar from `visualViewport` and hides it for certain keyboard/modal states. Double accounting, stale viewport values, or another device-specific interaction are hypotheses, not established causes.

Next native investigation: collect device/API level, gesture versus three-button mode, keyboard state, WebView bounds, system-bar and IME insets, `innerHeight`, `visualViewport` height/offset, navigation bounds and final scroll clearance. Test both navigation modes, keyboard open/closed, all six sections and dialogs. Keep native changes for the later consolidated signed Preview release. Reduced-height browser tests are useful but cannot close this issue.

An intermittent browser load-order race could leave the existing Android settings shortcuts in a hidden Track panel and omit an older Focus shortcut. The web initialization now retries their placement when Settings and Focus become ready, with deterministic mocked-bridge coverage; the correction still needs its own GitHub run and physical-device verification. A separate delayed-load page error was traced to account-session cleanup after the Friends panel had detached. The older sharing refresh replaced the entire hub, detaching other Friends panels and discarding drafts. It now refreshes only its own content and preserves unfinished input; account cleanup also works if either panel has already detached. Synthetic tests exercise these paths without a real account or activity-record changes. This follow-up needs its own GitHub run.

## V1 design comparisons

In the isolated Preview browser, Track's light theme previously applied pale inactive navigation labels to a light navigation background. A targeted shell override now gives those labels readable contrast; synthetic browser checks cover selected and inactive labels and icons across all six sections and both themes. The [before/after comparison](design/track/current/v1-comparison-track-navigation-light.png) is browser evidence only. Native Android colors, insets and system navigation remain unverified.

The user supplied a V1 release package with individual Today Overview and Timeline targets, Track references, all five Plan targets, remaining-section references and supporting boards. They are indexed in `docs/design/release-v1/` and `docs/design/today/reference/`. Agenda and Review are represented on supporting boards rather than individual Today reference files. The original historical approval provenance remains unconfirmed. Reference availability does not establish visual or device acceptance; see `docs/design/today/COMPARISON.md` and the remaining sections’ comparisons.

Today Agenda's scheduled habit checklist can be operated inline. Saved routine logs are shown separately with links to the existing My Life logging form and history; the history can show additional records in batches of 12 in reverse saved order, with targeted light-mode contrast checks. Deletion refuses a changed record or missing/duplicated identifier; an in-app repair for affected identifiers is not yet available. Approved ideal-routine occurrences have a separate guarded checklist. Today can create, edit and explicitly remove weekly preferences and individually approve selected-day occurrences. Only a conservatively checked, locally unreferenced group of valid duplicate preference IDs can be explicitly reviewed for reassignment. Linked, malformed, pending-sync or otherwise ambiguous definitions remain blocked for recovery review; other devices and backups are not scanned. Agenda and Review remain longer than the supplied section-board designs. Their compact layout, full light-theme contrast and physical-device presentation need further work and review.

The Today details Move action is limited to finished, uninterrupted, uniquely identified activities. Activities with pauses or multiple segments use the existing detailed-edit path; activities linked to a workout, meal or habit are held for separate review to avoid silently desynchronizing linked dates. A coordinated editor for these linked records has not been implemented. Existing plans are intentionally not rescheduled when a recorded activity is moved. The guard checks the app's known relationships; unrelated imported schemas may use links it does not recognize.

## Storage

Preview startup reports SQLite and Render identifies the service as free. Local files can disappear on spin-down, restart or redeploy; no disk is visible in service metadata, and the service event query shows no disk changes since January 2026. The state before the `f9ab123` deploy and any resulting loss are unknown, as is the current protected workspace state. Further pushes to this auto-deploy branch need durable isolated Preview storage or a verified recovery backup and safe deployment procedure. The separate disposable staging PostgreSQL metadata lists expiry on 8 December 2026 at 06:15 UTC. The [storage runbook](PREVIEW_STORAGE_RUNBOOK.md) records the database proposal and unverified private cutover; no staging connection is assumed.

## Remaining evidence

Authenticated deployed-app behavior, real Samsung keyboard/gesture navigation, notification delivery, long-term background tracking, cross-device sync and user acceptance are not established by the offline browser suite. Some goal rules intentionally match a specific name/keyword; full taxonomy consistency across every historical analytics path remains to be audited.

On verification commit `fc37371a38c2145d61a8d874436b45fd66f1ca5c`, the UI workflow's non-gating historical V4 browser suite reported 6 failures and 21 errors across 31 tests; an earlier run reported 7 failures and 21 errors. The workflow continues after that diagnostic step, so its green conclusion does not mean those tests passed. Several assertions target older visibility and navigation, but each failure still needs triage before it can be dismissed or the release accepted; the focused current recovery and navigation tests do not establish every historical scenario.

The same diagnostic count, **6 failures and 21 errors**, was observed on application commit `5367157ee6709875522b031f3755349337095260` in [UI run 46091016196](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46091016196). The current Insights-to-Track shortcut has separate passing coverage, but the old test still expects the hidden legacy Track panel.

The [historical diagnostic triage](release/v1/HISTORICAL_DIAGNOSTIC_TRIAGE.md) records the first failure of each of those 27 cases and maps partial current-interface evidence. The new synthetic sync tests cover a read-only storage probe, uncertain acknowledgement and a two-browser stale-write conflict; they do not complete every historical scenario or establish live Preview recovery.

The optional starter-data correction and removal now refuse when an untagged saved record links to a generated record; this protects linked data instead of silently modifying, deleting or orphaning it. Review is required before that operation can proceed. The check recognizes ID-shaped links in the workspace; unrelated imported schemas may use relationships the app does not recognize.

An earlier nutrition module filled missing comparison targets at startup and marked the settings as illustrative. The automatic write has been removed in the current isolated changes. Existing settings are preserved, including that marker, because there is no per-field record of which values were originally supplied by the user. Marked values are identified as potentially illustrative in nutrition and Insights; the user can review them without the app silently deleting or replacing them.

On 27 November an authenticated local replica with its own disposable SQLite database verified login, guarded recovery, one partial gap, task synchronization and reload using synthetic records. This does not establish authenticated Render behavior or long-term persistence. The live six-section app has one shared workspace; the separate beta registration does not provide an isolated account for it. See `docs/DEPLOYMENT.md` before attempting any live seeding.

Today shares the global saved theme, and the floating timer avoids duplicating a visible matching same-day clock on Today Overview and Track Live. Its collapsed Today form is narrower on mobile, but it can still cover content on other views; overnight and different-session clocks remain visible because they carry distinct information. My Life's general progress panel no longer repeats in its subsections. Fitness/Nutrition heading and nutrition metric contrast has targeted light-mode tests, but the whole section's themes, navigation and V1 design remain incomplete.

Browser tests verify that the planned-reminder panel and Start now dock can be operated together in reduced viewports, and that skipped plans are not shown from the reminder queue. System-notification removal, locked-screen behavior and native Android layout remain device checks; the web test does not prove those behaviors.

In mobile browser tests the scheduled prompt is in the page flow across the six sections, and a return action appears after scrolling past it. Desktop positioning and native behavior have not been fully verified. The synthetic [Plan advanced-tools light capture](design/today/current/v1-scheduled-prompt-plan-light.png) also exposes low contrast in some existing advanced-tool headings and panels; the separate Plan light-theme gate remains open.

The fixed 90-minute threshold was removed from the Goals reading chart so unsupported targets do not produce fabricated percentages. Later Goals implementation and browser verification are recorded in the [acceptance matrix](release/v1/SUBSECTION_ACCEPTANCE.md); unsupported historical aggregates remain unavailable and native / user acceptance remain open. The earlier note that Goals development was incomplete is superseded by those assessed milestones, not by an assumption of release readiness.

All five supplied Plan reference images are now in `docs/design/plan/reference/`. Calendar, Tasks, Compare and Improve have new browser implementations and synthetic visual evidence; physical-device acceptance is pending. The narrow week calendar scrolls horizontally, and the full day requires vertical scrolling; its day headings remain visible and synchronized in browser tests. A clock-change day has a separate time scale when needed; its narrower activity blocks and accessible item list still need device review. Eligible future recurring occurrences can also be edited as a reviewed series; linked, nonuniform, malformed or ambiguous records remain guarded. [Calendar checklist](release/v1/PLAN_CALENDAR_GATE_CHECKLIST.md). Authenticated synthetic-hosted checks passed on their listed revisions; the original Preview and personal records were not changed.

Plan's task editor is an integrated sheet with browser coverage. It now supports a finite, explicitly reviewed daily / weekly / monthly task series; occurrences are independent and whole-series editing is not claimed. [Tasks checklist](release/v1/PLAN_TASKS_GATE_CHECKLIST.md). Completion remains available in the task list. Compare has labeled chart axes, data-based averages, factual insight cards and separate available ratios. Its ideal values use currently configured routines for past periods; historical ideal targets are not versioned. Native keyboard and insets have not been tested.

When a recurring activity's start or finish falls in a nonexistent or repeated local time during a clock change, the series preview rejects it and asks for another time. A choice between the two occurrences of a repeated local time is not yet offered; existing records are preserved.

The individually approved ideal-routine flow now also refuses a skipped or repeated start or finish and asks for an unambiguous time. Plan Compare reports the ideal as unavailable for a period containing an uncertain occurrence, and the advanced ideal preview excludes it with an incomplete-data notice. The legacy V57 three-view model also stops its dependent comparisons and recommendations when ideal time or recovery review is required, V40 withholds incomplete ideal totals, and the separate routine-proposal engine excludes uncertain times and blocks approval of partial results. Historical-pattern predictions and legacy rescheduling suggestions still construct local times independently and need a separate clock-change audit; these routine-specific checks do not certify those paths. No saved routine or existing plan is automatically changed by these guards.

Improve's duration checks disclose the history and thresholds used, rather than treating a named activity's duration as inherently abnormal. Recovery choices open the existing reviewed-commitment sheet after a commitment is selected, and require a preview and explicit in-app consent. This differs from the reference's single-screen arrangement. The browser visual gate passed against the illustrative reference; native and user acceptance remain open. A duration check is not evidence that a timer is wrong.

Explicit skipped, partial and full manual plan outcomes are available with in-app confirmation and audit. Partial amounts remain unknown and do not create tracked time; missing tracked time remains unverified rather than automatically missed. Local guarded-persistence and hosted synthetic confirmation / cancellation / undo / reload checks passed on their assessed revisions. [Improve checklist and evidence](release/v1/PLAN_IMPROVE_GATE_CHECKLIST.md). Native and user acceptance remain open.

If a plan in the review period has a missing or unsupported identifier, or shares its identifier with another plan, recovery review is deliberately unavailable and explains that a recovery backup and review of the affected records are needed. No records are removed or changed automatically; a safe in-app repair workflow for those plan identifiers has not been verified.

## Track V1 comparison

The History “This Week” filter and Review's “This Week” and “This Month” filters now use the local calendar week or month through today. The Review chart states when it displays only the latest portion of a month. These behaviors have synthetic browser regression coverage, including overnight portions and daylight-saving boundaries; they have not been verified on a device.

Track Live has a compact summary, controls for concurrent sessions, visible finish confirmation and quick starts connected to the existing timer. It does not show the reference's daily target percentage because an authoritative daily target has not been established. History now has day/week/month/year/all-time and custom date ranges, activity and category filters, sorting and a labeled stacked category chart. The reference's plan-coverage metric and tag filter still need supported data sources. Review now supports category and activity breakdowns and History drill-down, but its date navigation and layout still differ from the reference. Live, History, Review and Focus have received limited light-theme browser checks; other sheets still need complete light-theme and V1 visual verification. Focus setup and running controls use the existing timer and alert preferences, but the reference's distinct focus modes, cycles and automatic breaks are not implemented. Native permissions, alarm delivery and background behavior require device testing. See `docs/design/track/README.md` for visual comparisons.

Distraction Review now exposes individual classified activities, subtype correction and individually controlled active timers. The package provides a Track supporting board but no exact Distraction Review target; its visual and native-device acceptance remain open.

Timer settings now configure the existing reminder or explicitly approved automatic-finish guard. Guard checks depend on the app running and may be delayed while the browser or WebView is suspended; the existing engine records an inferred automatic end as estimated. Notification delivery, background behavior and the practical cutoff on Android have not been verified, so users should review their records rather than rely on a precise unattended cutoff.

## Insights category evidence

The detailed Insights V257 report formerly omitted `Other / review`, sometimes claiming no finished sessions despite saved ambiguous activities. The local correction includes the category, follows the shared classifier, exposes all categories through a disclosure and opens a filtered all-time Track History for individual review. It excludes supported example markers, reports missing analytics as unavailable and preserves a user-selected category. [Dark](design/insights/current/v1-other-review-dark.png) / [light](design/insights/current/v1-other-review-light.png) are synthetic scrolled browser captures; the light report's former dark-on-dark text is also corrected locally. The earlier [before capture](design/insights/current/v1-plan-confirmations-dark.png) remains historical evidence. Broader Insights category/date coverage, the primary V1 redesign, native verification and the complete integration gates remain open; Track History may include examples excluded from the report.
