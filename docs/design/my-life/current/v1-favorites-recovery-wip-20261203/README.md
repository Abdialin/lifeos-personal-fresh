# Exercise favourites recovery — local WIP

These [dark](dark.png) and [light](light.png) 393 × 780 browser captures use a synthetic recovery bundle and show the existing secondary preferences review. The selected group is not written until the user confirms. The bundle's activity and health records are not imported by this preference action.

The WIP supports a dedicated preferences export and extraction of only exercise favourites from a LifeOS recovery bundle, with stale / unknown / uncertain-write safeguards. It applies favourites separately from other preference groups so the write can be verified. Favourites remain device-local unless the user manually transfers them; automatic cloud sync is not implemented. Recovery files above 32 MiB cannot be opened through this preferences review. Native Android, hosted deployment, integration and user acceptance remain unverified.
