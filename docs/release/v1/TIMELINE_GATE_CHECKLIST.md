# Today Timeline: development-gate checklist

**2026-12-02 03:04 UTC:** The [full GitHub browser workflow on `f390da4`](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46790872403) passed on its second attempt, including the Timeline accessibility step and all later steps. The [focused diagnostic](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46794007211) also passed eight unchanged repetitions, in addition to local repetitions and an earlier full workflow. The Browser gate is Passed again under the existing acceptance standard. The first attempt failed and the single timeout's cause remains unknown; this is a remaining intermittent-test risk, not a claimed fix. Android and user acceptance remain separate.

**2026-12-02 02:23 UTC:** The [focused GitHub diagnostic](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46794007211) passed the unweakened accessibility test eight times using the same Node, Playwright and Chromium versions as the failed runner. The exact application also passed twelve local focused repetitions across two browser versions. The failure has not reproduced and its cause is not established; one full-workflow retry is running. Browser remains Partial pending assessment of the complete results.

**2026-12-02 02:20 UTC:** Browser gate temporarily Partial while investigating the [full CI scroll-stability timeout](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46790872403) in the ordered-list accessibility test. The same test passed in the earlier full run and current focused run. Four exact-commit local repetitions passed with Chromium 151; five instrumented runs with GitHub's Chromium 159 and three with its Node 22 also passed. A focused CI diagnostic is running with unchanged assertions and failure geometry. No root cause or passing replacement full workflow has been established. The visual and function evidence below remains valid; Android and user acceptance remain separate.

Updated 2026-12-02 01:01 UTC. This checklist records the browser-development gates independently from Android verification and user acceptance. The supplied design is an illustrative target for structure, hierarchy, identity and intended behavior, not a requirement to copy sample numbers or make text unreadably small.

## Visual implementation — Passed

- [x] The [direct current comparison](../../design/today/current/v1-comparison-timeline-quick-items.png) shows the same hierarchy: selected date, 24-hour strip, four six-hour periods and Now, actual and planned lanes, time accounting and category legend. It uses synthetic records in dark and light 393 × 780 browsers. Different aspect ratio, real data, additional timer access and Preview identification are explicit.
- [x] The [reference-shaped lane comparison](../../design/today/current/v1-comparison-timeline-lane-wide.png) shows category colors and overlapping recorded activities with separate planned content. The plotted heights retain actual proportional durations. A [narrow running/paused example](../../design/today/current/v1-comparison-timeline-wide-font-paused-320.png) documents that short screens need scrolling.
- [x] Short blocks can have no label or an abbreviated label in the compact map; they are reachable by keyboard or touch in the ordered item list. The optional [expanded proportional map](../../design/today/current/v1-comparison-timeline-zoom.png) can show names such as the illustrative 20- and 25-minute activities, but may still truncate long overlapping names. This is an explicit departure from the reference's compact labels; no block duration is enlarged to make its label fit.
- [x] The legend uses a disclosure for additional categories in dense states and retains usable controls; typography, header controls, timer panel and some icon/card proportions differ from the illustration. These differences do not prevent the specified Timeline actions, accounting or access to short intervals under the user's clarified visual standard.

## Functional completeness — Passed locally

- [x] Six-hour selection, Now and date navigation, proportional recorded/planned/live/gap blocks, overlap lanes, activity details and actions, category colors and correction, and time accounting use current saved evidence. The [functional evidence](SUBSECTION_ACCEPTANCE.md#timeline-functional-gate) covers stale boundaries, overnight and local clock-change days; original records are preserved.
- [x] Unlogged intervals open the existing guarded manual-entry workflow, with full and partial logging and fresh-boundary checks. Short or overlapped entries have an ordered accessible alternative. Unknown intervals are not assumed to be distractions.

## Integration and browser verification — Passed locally

- [x] On application `589c511` / test revision `8e2bb16`, fresh local synthetic tests passed on 2 December: `today-timeline-reference-state.cjs` (reference-shaped overlaps, proportional geometry, accounting, categories and both themes); `today-timeline-quick-items.cjs` (ordered-item shortcut and focus); `today-timeline-accessibility.cjs` (recorded, planned, running, paused, unlogged, short and repeated-hour items, keyboard, contrast and reduced heights); and `today-timeline-now-hit.cjs` (mouse and simulated-touch selection at the current-time marker).
- [x] The existing [integration evidence](SUBSECTION_ACCEPTANCE.md#timeline-browser-and-integration-gate) includes gap saves and reload, Today/Track accounting, classification across sections, synthetic local-server sync and navigation. The [focused workflow on `8e2bb16`](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46779189401), runtime and mobile visual passed; its [full browser workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/46779189414) is still running at this update. Earlier failed full workflows remain failures.

## Separate release gates

- [ ] Native Android insets, system navigation, physical touch, keyboard and installed-app persistence.
- [ ] User acceptance after a safely isolated Preview is accessible.
