# Synthetic browser photo-backup focus evidence

Application candidate: `e0ceb24d57df74015c8e7b507cf2682554841839`.

These screenshots were captured from synthetic data in local Chromium, at 320 × 480 and 393 × 780 in dark and light modes. The associated regression verifies 44 px controls above navigation, keyboard focus transitions, cancellation, and preservation of a later user-directed focus change. The earlier candidate `86cec9ce` failed a separate keyboard-focus probe and was held from deployment. No physical Android device was tested, and screenshots do not prove that a browser saved a file.

Source and tests: [candidate commit](https://github.com/Abdialin/lifeos-personal-fresh/commit/e0ceb24d57df74015c8e7b507cf2682554841839).
