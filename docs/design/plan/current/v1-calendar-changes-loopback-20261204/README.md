# Calendar change approvals: synthetic loopback rehearsal

On a disposable authenticated loopback server, synthetic reschedule cancellation, explicit approval, stale-proposal refusal, audit export, undo and reload passed in both themes at 393 × 780 and 320 × 480. [Dark](calendar-changes-dark-393.png) · [light](calendar-changes-light-393.png). The existing synthetic timer and task were preserved, non-GET application API traffic was blocked, imports remained disabled and synthetic server state was unchanged.

The initial verifier attempt reached approval but failed because it incorrectly expected the calendar audit in the read-only workspace view. The corrected verifier checks the actual exported calendar audit and passed all four cases. This is local synthetic evidence, not hosted or native Android verification. The temporary server was stopped; no personal data was used.
