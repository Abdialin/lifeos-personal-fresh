# Health history regression fixture

The [20-test synthetic regression run](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47599473336) passed 19 tests. The remaining high-volume Fitness test looked for an edit button inside a collapsed week before opening that week, so lazy rendering left no matching DOM element. The updated test opens the oldest week first, then retains the original older-record edit, cancelled save, both-theme, small-viewport and unchanged-workspace assertions. The original failed run is retained. The change needs a targeted rerun before acceptance.
