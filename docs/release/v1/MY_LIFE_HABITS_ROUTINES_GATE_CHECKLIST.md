# My Life — Habits and routines development gate checklist

**Status: work in progress. No Habits / routines development gate has passed.** Native Android verification and user acceptance remain independent gates. Reference: [My Life routines board](../../design/release-v1/06_My_Life/Overview_routines_life_areas.png) and supporting [Habits board](../../design/release-v1/06_My_Life/Alternative_board.png). The board values are illustrative.

## Visual implementation

- [x] Capture the initial synthetic entry and correct the unrelated analytics panel preceding Habits; retain its established navigation route.
- [x] Build compact Habits rows, explicit completion controls and progressive detail disclosure; [both-theme comparison and remaining differences](../../design/my-life/current/v1-habits-overview-wip-20261204/README.md).
- [x] Show a read-only weekly consistency grid with accessible labels and honest unknown / example / review states.
- [ ] Complete dedicated routine Today, Schedule, Templates and detail presentation; compare populated and empty captures in both themes with the reference. The Today / Schedule work-in-progress refreshes changed evidence without losing focus and offers a read-only handoff for linked / uncertain routines; [both-theme synthetic review captures](../../design/my-life/current/v1-routines-review-wip-20261204/README.md). A [confirmation summary and planning-details sheet](../../design/my-life/current/v1-routines-summary-wip-20261204/README.md) use saved evidence and withhold ambiguous percentages. [Schedule comparison](../../design/my-life/current/v1-routine-schedule-wip-20261204/README.md) shows the direct guarded preference editor; its Edit actions intentionally differ from the reference switches.
- [ ] Review remaining Habits differences: filters and lifecycle support, category icons, editor / details, density, long names, and small / reduced-height viewports.

## Functional completeness

- [x] Preserve create / edit, opt-in automatic matching, manual checks, linked evidence and history. Guard reviewed definition updates and stale delete / completion actions; keep existing completion records on deletion.
- [x] Exclude marked examples and withhold conflicting records from the 28-day card summary; weekly history uses the current definition for older dates and identifies that limitation.
- [ ] Complete and verify Today routine checklist, saved schedule definitions, reusable routine templates and their editing; use the existing planned-routine engine and approval flow. WIP templates support create / edit / archive / restore and a guarded Plan handoff; reviewed occurrences can attach a template snapshot and save individual manual step checks without altering the plan or tracked time. [Template evidence](../../design/my-life/current/v1-routine-templates-wip-20261204/README.md) and [checklist comparison and verification](../../design/my-life/current/v1-routine-checklists-wip-20261204/README.md). Users can add and rename occurrence-specific steps without resetting checks, or remove a step with confirmation. Weekly preference rows now open the existing guarded editor directly; broader schedule management uses existing Today / Plan tools and still needs consolidated verification.
- [ ] Verify prayer / Quran, sleep and recovery workflows against actual saved evidence, without inventing health data. A read-only Sleep screen uses tracked Sleep-classified intervals, with separate access to routine logs; recovery / heart-rate / sleep-quality data remain unavailable in this view. [Sleep comparison](../../design/my-life/current/v1-sleep-recovery-wip-20261204/README.md). A separate [Prayer / Quran evidence view](../../design/my-life/current/v1-prayer-quran-wip-20261204/README.md) reads explicit manual logs and keeps Track records separate; final integrated / hosted verification remains open.
- [ ] Verify Habits frequency, start date, target / units, auto-confirm consent, quantity / avoidance manual checks, history, edit and delete. An explicitly selected linked Goal now shows the existing Goals calculation without adding a second progress record; [local comparison and safety checks](../../design/my-life/current/v1-habit-goal-wip-20261204/README.md) passed, while consolidated / hosted verification remains open.
- [ ] Resolve behavior for unsupported / ambiguous definitions, inaccessible template history and long / high-volume lists without altering saved data.

## Integration and browser verification

- [x] Targeted synthetic checks cover stale deletion / completion, failed and uncertain checkpoint outcomes, history retention, examples, conflicting checks, local clock change, both themes, compact navigation and unchanged unrelated records. The routine review / refresh test also covers the correct current Agenda date after historical navigation, future-start updates, 393 × 780 and 320 × 480, focus, touch hit testing and unchanged synthetic records. It initially failed because no review route existed; the implemented route passed locally.
- [ ] Run a consolidated integration suite, authenticated disposable-server / reload checks, cross-section Today / Plan / Goals consistency, backup / recovery and all exact-commit workflows.
- [ ] Deploy to the separately authorized synthetic Preview only after verification; do not put personal data there. Verify the actual hosted result.

## Explicit limitations

No supplied reference establishes native Samsung safe areas, keyboard behavior or notifications. Sleep targets and recovery metrics must not be simulated or described as complete; checklist step actions are manual and do not confirm a routine. The original Preview remains blocked pending durable storage and verified recovery. The isolated synthetic Preview is disposable.
