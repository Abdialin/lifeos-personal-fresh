# Native photo backup: synthetic mobile evidence

Application candidate `50e89084e9b9c84328b43ab6853cafa4d77b07d9`; captured 6 December 2026 using local static files, synthetic browser records and a **mock** Android bridge. It is not the hosted Preview revision at capture time. No personal records or photos were used.

The export control remained reachable above the bottom navigation with no horizontal overflow in both themes at 320 × 480, 360 × 640, 393 × 780 and 412 × 780. The synthetic test also exercises multipart backup, an 8 MiB photo, checked part restoration and cancellation. The screenshots show only the secondary photo recovery area and are not an approved-design comparison. Browser screenshots and mock acknowledgements do not prove physical Android file-picker, save, keyboard, memory or system-bar behavior. Files are unencrypted, the existing 48 MB collection limit remains, and independent personal photo backup is not established.

- Dark: [320](native-photo-dark-320.png), [360](native-photo-dark-360.png), [393](native-photo-dark-393.png), [412](native-photo-dark-412.png)
- Light: [320](native-photo-light-320.png), [360](native-photo-light-360.png), [393](native-photo-light-393.png), [412](native-photo-light-412.png)

A separate local synthetic stress check exported 46,943,040 bytes of photos as six individually confirmed mock parts and verified that the first and last originals were unchanged. This is browser/mock evidence; no physical Android memory or file-picker behavior was tested. The candidate still rejects a collection above 48 MB.
