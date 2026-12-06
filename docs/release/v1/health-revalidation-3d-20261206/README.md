# Synthetic Fitness and Nutrition history revalidation

Application: `3dce6cf86be204705ab63960c2a769da3cd0695a`. All records used here were synthetic and browser requests were intercepted locally.

An earlier four-shard [GitHub workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47599473336) on `51ee4540` failed `tests/my-life-fitness-volume.cjs`: the test searched for workout `w139` inside a week whose contents were lazily rendered only after opening the week. The subsequent test correction opens the last week before locating that workout; it retains the assertions on workout 139, edit, cancellation and unchanged records. The [focused workflow on `6e3fd9d1`](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47599726175) passed. The current candidate has the same Git blob hashes for `personal_health_history_v10.js` and the corrected volume test as `6e3fd9d1`.

On the current candidate, the 20 existing manifest tests were run in four local parallel shards. Eighteen passed, including the 142-workout Fitness volume test. `my-life-nutrition-safety.cjs` and `my-life-nutrition-drafts.cjs` each exceeded the runner's 120-second per-test limit, so **the parallel run itself failed**. The unchanged tests then passed individually in 68.206 and 62.181 seconds respectively. The environment had a two-CPU quota and four concurrent browser tests; contention is consistent with the result but is not proven as the cause. No assertion was removed or weakened. The two original timeouts remain part of the evidence.

The current candidate also passed its exact [full browser workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47646246220), including meal-photo identity, linked-photo and real-confirmation concurrency checks, and its exact [runtime workflow](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47646245854). These are browser results, not a physical Samsung test, a clean parallel health-suite pass, or complete personal-data recovery verification.

Commands used, from the repository root with the isolated Chromium path and `TZ=Europe/Stockholm` configured:

```sh
python3 scripts/run_health_history_regressions.py 0
python3 scripts/run_health_history_regressions.py 1
python3 scripts/run_health_history_regressions.py 2
python3 scripts/run_health_history_regressions.py 3
node tests/my-life-nutrition-safety.cjs
node tests/my-life-nutrition-drafts.cjs
```
