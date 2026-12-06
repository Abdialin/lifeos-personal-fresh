# Synthetic meal-photo concurrency evidence

A real-confirmation, offline synthetic regression was run against the preserved pre-fix application source `e0ceb24d57df74015c8e7b507cf2682554841839`. A worker queued a newer IndexedDB write while the confirmation was open; the assertion failed:

```text
A newer photo written during confirmation must survive
actual:   { name: 'replacement.png', data: 'older replacement' }
expected: { name: 'newer.png', data: 'newer synthetic photo' }
```

The same regression passed on candidate `3dce6cf86be204705ab63960c2a769da3cd0695a` in dark and light Chromium. It waits for the competing write to be queued before accepting the real confirmation, and checks failed writes, a changed activity and closing the browser during confirmation. Related photo identity, linked-photo, browser and mock-native recovery, and Today activity-details checks passed locally. No personal data was used.

[Regression test](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/v1-photo-atomic-save-20261206/tests/my-life-meal-photo-concurrency.cjs) · [Implementation and limitations](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/v1-photo-atomic-save-20261206/docs/release/v1/PHOTO_ATOMIC_SAVE_20261206.md). Exact-commit CI and physical Android testing have separate statuses in the live checkpoint; this result alone does not establish either.
