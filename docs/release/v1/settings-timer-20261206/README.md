# Settings timer clearance — synthetic browser evidence

These screenshots use an offline synthetic running activity, with no personal account or records. They show the existing live timer in a sticky Settings row while the exercise recovery file control is in view. The dark screenshot uses a 320 × 480 browser viewport, the light screenshot uses 393 × 780, and the desktop screenshot uses 1024 × 768. They are browser evidence only; they do not establish Android keyboard, system-bar or device behavior.

The companion `tests/settings-timer-clearance.cjs` checks that the original timer remains visible and the recovery controls are not covered, pause and resume keep the same activity, navigation does not duplicate it, and an empty state does not reserve a visible row. `tests/exercise-recovery-obstruction.cjs` separately exercises the previously observed obstruction. Screenshots are illustrative; executable checks are the verification source.
