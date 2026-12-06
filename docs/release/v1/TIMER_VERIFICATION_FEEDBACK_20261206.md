# Timer verification feedback

A synthetic long-history experiment exposed misleading feedback when a timer changed but the separate recovery validator could not verify all historical audit entries. The old fallback could say the timer was not saved even when it had been recorded. The feedback now says that the timer changed, explains that verification failed or could not complete, and advises against repeating the action until records and a recovery backup are reviewed. It does not alter, delete or reclassify activity records.

A synthetic browser regression covers malformed historical events and an injected verifier exception in both themes. It checks the finish confirmation, warning, unchanged historical event, exactly one finish event and persistence after reload. The existing live-control test also passed locally. This wording correction does not resolve malformed historical data or the separate long-history storage limit.
