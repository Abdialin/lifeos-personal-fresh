# Habits entry — work in progress, 4 December 2026

The supplied [Habits design board](../../../release-v1/06_My_Life/Alternative_board.png) is illustrative. These are synthetic 393 × 780 browser captures, not device screenshots: [before dark](before-dark.png) · [before light](before-light.png) · [after dark](after-dark.png) · [after light](after-light.png).

The entry now starts with the existing Habits controls instead of the unrelated Activity intelligence dashboard. That dashboard remains reachable through the established My Life overview and Insights handoff. The capture still shows duplicate headings, an expanded explanatory block and oversized activity cards; the reference's compact checklist, details and history are not yet implemented. No Habits acceptance gate is passed by this change.

The related safety tests use synthetic records: a changed habit is no longer deleted after review, a stale completion control cannot undo a newer check, and reviewed definition changes verify the existing recovery checkpoint. They do not establish concurrent writes from an uncooperative browser, native Android behavior or durable server backup.
