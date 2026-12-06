# Authenticated My Life navigation failure — 6 December 2026

Application commit: `38cfe12727c0c0b1ba121fe1ef4f16d7cf6ca132`.

The original [Preview runtime workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47612268640) failed in authenticated job `145964378387`, step **Verify authenticated Today and device-only notes**. The preserved synthetic diagnostic reported that Nutrition was requested but the My Life state remained Fitness, followed by a 30-second timeout. There were no page errors in that report. No personal data or hosted account was used.

The same authenticated test passed in the full browser workflow shard, where screenshot capture introduces waits between subsection selections. One local disposable-server run with capture and one without capture both passed. A separate local synthetic real-pointer stress diagnostic passed 12 cycles through five My Life tabs in each of dark and light modes (120 selections); it did not reproduce the failure. These results establish intermittent behavior, not a root cause or proof that the original failure was harmless.

The original failure is retained. The next step is to rerun only the failed authenticated job on the exact commit, inspect its outcome and continue investigation if it fails. A passing retry must be reported alongside this failure; do not weaken the test or claim the underlying timing risk is fixed without evidence.
