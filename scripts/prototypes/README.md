# Large checkpoint prototype

This is synthetic-only, unmounted work. It does not change application storage or migrate data. The prototype tries a bounded gzip envelope around the entire existing canonical JSON, with lossless round-trip and corruption checks. A pinned MIT-licensed pako package is installed only in the isolated CI experiment; it is not included in the deployed app.

Passing this experiment would not prove release safety. Before any real use: vet and package the codec, add an explicit backup-first conversion, adapt every checkpoint reader and recovery/export path, protect against older clients and stale tabs, verify atomic commit and failure behavior, test slow and quota-full devices, validate browser/server synchronization and run physical Android tests. Retain the old checkpoint and independent backup throughout. Never silently migrate or discard user data.
