# Same-origin asset preload experiment — 4 December 2026

Status: isolated work in progress. No deployed application, server cache policy, account, database or Android package was changed by this experiment. The existing code and stylesheet tags remain authoritative; preload hints only request the same assets earlier, in the same origin, after the existing charset, viewport and title metadata. The server's `no-store` policy remains unchanged. A generator checks the hint list against the real HTML and refuses unreviewed external or special-fetch resources.

The live synthetic page made approximately 250 resource requests by readiness. Its authenticated HTML and Track script used Brotli and `Cache-Control: no-store, max-age=0`. Two original activity-editor hosted checks failed at a 15-second reload limit; traced reloads then measured 16.788–18.760 seconds through the managed browser connection. One equivalent disposable loopback reload took 2.106 seconds. Direct phone performance is not established.

A browser-only interception experiment compared the exact synthetic `28e45fc` HTML with the same HTML plus same-origin preload hints. The server and served files were not changed; API writes were blocked, six-section navigation left synthetic records unchanged and the synthetic server state was unchanged. Three paired observations, including reversed order, were:

| Observation | Baseline ready | Hinted ready | Duplicate paths observed |
| --- | ---: | ---: | ---: |
| Baseline then hinted | 21.061 s | 3.466 s | 0 at readiness |
| Hinted then baseline | 21.290 s | 3.599 s | 0 at readiness |
| Baseline then hinted, inspected after six-section navigation | 19.131 s | 3.338 s | 0 |

These are controlled Chromium observations through the managed proxy, not a guarantee of real-device speed. The first experiment attempt failed before navigation because Node's default `git show` buffer was too small; two subsequent harness attempts did not intercept a redirected or same-document navigation. The corrected reload-based harness produced the observations above. No failed attempt is counted as a performance pass.

The isolated application WIP generates hints for the current 254 same-origin resources. Its focused offline synthetic test passed manifest consistency, rejection of stale / external manifests, no duplicate asset requests, unchanged records and six-section navigation in both themes at 393 × 780 and 320 × 480. The broader local Today rendering / V250, Track live details / direct recovery, Calendar focus, Goals reference, Insights Live, Habits stability, six-section responsive and authenticated disposable-server regressions also passed. Integration, exact-commit CI, authenticated synthetic hosting and Android verification remain outstanding. Do not deploy this WIP or change caching until those checks pass; preserve the separately verified recovery deployment path.

A separate offline synthetic before / after visual regression captured all six sections in both themes at 393 × 780. Eleven pairs were pixel-identical; light Today differed at 11 of 306,540 pixels by at most one colour value per channel. Synthetic records were unchanged. [Captures and the corrected image-analysis command result](../design/performance/v1-preload-visual-20261204/README.md). This does not establish Android behavior or replace approved-reference comparisons.

After integration as `d292495`, three consecutive local Today Overview acceptance runs and the My Life navigation-race regression passed with preload hints. This is evidence about the previously intermittent timing concern, not proof it can never recur. A separate reproducible synthetic staging port with 255 hints passed isolation, duplicate-request and all seven authenticated disposable-loopback rehearsals; it is not yet committed or deployed.
