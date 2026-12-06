# Activity relationships: isolated WIP evidence

This restores the existing descriptive parent / subactivity editor in My Life → Settings → Advanced settings & diagnostics. It does not change the approved Track layout. All examples and screenshots are browser-local synthetic data. The original Track test and the new regression first failed because the editor was hidden in the examined paths.

The WIP checks the reviewed activity list, unique string identifiers, readable existing links and the proposed parent chain before saving. A changed draft, missing or ambiguous parent, or cycle is refused. It checks the existing recovery checkpoint, workspace mirror, journal and metadata before a save, uses the existing activity checkpoint / audit mechanism, and verifies the result. It preserves timestamps, segments and unrelated activities; an uncertain write pauses saving for recovery review. These safeguards are optimistic and do not make uncooperative old tabs atomic.

The initial implementation passed ordinary save / reload / removal / cycle and stale-form tests but **failed** a strengthened synthetic test when a separately changed browser mirror was overwritten. Adding the existing recovery-copy preflight made that test pass. An initial duplicate-ID fixture expected invalid records to load into memory; instead the existing recovery boundary blocked them while preserving the original local copy. The corrected assertion checks that protection, and a separate transient-collision test checks the editor during an ambiguous in-memory interval. Both passed.

The focused browser test passed in dark and light themes at 393 × 780 and 320 × 480: relationship save, unlink, reload, unchanged intervals and timer, cycle and stale rejection, missing and duplicate identifiers, changed mirror, rejected checkpoint and uncertain checkpoint. The images below show the earlier successful visual run, before the recovery-copy preflight was added; that preflight did not change the UI. They are evidence of this utility, not a replacement for the approved Track design reference or Android verification.

- [Dark, 393 × 780](dark-393.png) · [Light, 393 × 780](light-393.png)
- [Dark, 320 × 480](dark-320.png) · [Light, 320 × 480](light-320.png)

Related regressions, exact-commit GitHub Actions and hosted synthetic verification are still running or pending. This WIP has not been deployed and does not verify account, durable storage or native Android behavior.

**Follow-up:** Fourteen related Track, Settings, recovery, Today, cross-section and preload regressions passed on the initial WIP. A stronger direct-Settings reload test then failed because the delayed settings initializer moved the panel after the navigation classifier had already hidden it. The initializer now restores the panel only when Settings is already active; the strengthened relationship test passed again in both themes / sizes, as did the Settings, Friends / Settings baseline, responsive Settings and Track Live rechecks. Initial failures remain recorded. Exact-commit CI and hosted synthetic checks are still required.
