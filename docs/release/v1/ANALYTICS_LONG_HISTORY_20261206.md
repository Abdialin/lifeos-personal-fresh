# Long-history analytics allocation

The shared interval calculation now clips each valid activity as it is visited, instead of first building a temporary array containing every historical interval. The same interval parser continues to serve the public per-session calculation. Raw milliseconds, paused and running segments, overlapping activities, planned intervals, record order and optional source indexes remain unchanged. No activity records are modified.

On 6 December 2026, a warmed alternating Node benchmark using 14,600 synthetic sessions and 40 calculations per version measured median calculation time of 10.7 ms before and 0.62 ms after, with median temporary heap change of approximately 8.7 MB before and 0.48 MB after. The previous and new implementations produced identical results across 5,000 deterministic synthetic workspaces. These are local Node measurements, not Samsung, WebView or hosted performance results; they do not resolve the separate browser checkpoint-capacity problem.

The new long-history regression checks exact sub-minute durations, overnight clipping, pauses, concurrent time, plans, source identity and unchanged input. Existing unified analytics, activity averages, V250 interactions, gap precision and Today/Track category precision also passed locally with synthetic records. Exact-commit CI and device testing remain separate.
