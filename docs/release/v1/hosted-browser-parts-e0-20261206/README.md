# Hosted synthetic browser photo-backup verification

On hosted application `e0ceb24d57df74015c8e7b507cf2682554841839`, both dark and light Chromium tests passed with 63 MB of synthetic browser-local photos. The script checked exact hosted source, requested nine individual downloads, confirmed each, verified focus moved to the next available control, excluded the synthetic sync token, and verified that browser workspace and server state remained unchanged. Synthetic imports remain disabled on the hosted service. All data and files were synthetic; no credentials are included here.

A separate local test restored all nine archives into an independent browser context. These tests do not establish that a Samsung browser saved the files or that a native Android picker works. The files are unencrypted; users must verify every part and retain originals. There is no whole-collection manifest, the source recheck is not atomic, and the 5,000-photo and 8 MiB-per-photo limits remain.
