# Relationships editor placement failure — 4 December 2026

On synthetic deploy `1bcdfa8`, the hosted relationships test passed both dark sizes but failed before saving in light at 393 × 780 because the editor was hidden. A read-only diagnostic repeated the light path three times: in one attempt the original editor remained under hidden `loTrackAdvancedBody` after both a 300 ms real wait and 2.3 seconds of simulated clock advancement. The other two attempts placed it in `lo14SettingsHub`. [Synthetic failure capture](light-hidden.png).

All records were synthetic; application API writes were blocked and server state was unchanged. This is an intermittent placement defect, not a successful verification. Native Android behavior is unverified.
