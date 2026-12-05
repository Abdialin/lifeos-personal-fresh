# Synthetic Track History pagination — 5 December 2026

These screenshots show a local Chromium browser rendering 30 months of **synthetic** activity at 393 × 780 pixels. They were captured with `tests/track-history-pagination.cjs` against the source in application commit [bb2d148](https://github.com/Abdialin/lifeos-personal-fresh/commit/bb2d1483cc0a67234f85b66b1a549e7d4ce1871e); the exact-commit workflows were still running when captured. No personal records are shown.

- [Dark theme](track-history-pages-dark-393.png)
- [Light theme](track-history-pages-light-393.png)
- Existing browser baseline: [History](../v1-history.png) and [light History](../v1-history-light.png).

The existing month/week card hierarchy and colours are retained. The candidate adds previous/next month controls for histories exceeding twelve months; totals still include every matching record. This introduces a visible control row that the smaller baseline fixture did not need. Compare with the protected Track design during final review; these screenshots do not prove native Android layout, user approval or overall visual acceptance.
