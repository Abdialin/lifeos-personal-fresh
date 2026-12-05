# Synthetic regression follow-up — 5 December 2026

All scenarios use synthetic browser records and intercepted requests. No personal data, production service or Android installation was changed.

## Manual save feedback and recovery

A rejected Track manual-activity checkpoint previously produced a browser alert and generic inline feedback. The current form now receives the specific failure without an alert; uncertain saves still pause retries and offer recovery export. The legacy direct form keeps its established alert behavior. [Initial pressure failure](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47569775791) and [focused correction](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47572946296) are preserved.

The [25d0837 full-browser run](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47579008616) then failed because the existing recovery test matched lowercase wording while the newly surfaced message used uppercase. After that wording was normalized, [64d3c2e focused Review](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47581469856) failed because an older direct-form identity test expected the original uppercase alert. The correction retains each existing route's wording; no assertion was weakened. [Focused run 47582388313](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47582388313) passed the new rejected/uncertain storage test, original gap/manual/compact-gap recovery checks and legacy identity-safety test.

## My Life timer theme

The exact candidate's synthetic light screenshot showed the in-flow My Life timer using the dark palette. [Focused run 47582020047](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47582020047) reproduced the mismatch. The scoped light-theme styles use the shared timer palette without changing its state or actions. [Focused run 47582388313](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47582388313) passed both themes at 320 × 480 and 393 × 780, checking text/button contrast, opening and closing timer controls, and unchanged synthetic records. [Before / after visual evidence](https://github.com/Abdialin/lifeos-personal-fresh/blob/codex/preview-storage-safety-20261127/docs/design/global/current/v1-candidate-25d-browser/README.md) is maintained separately. This is not native Android or user acceptance.
