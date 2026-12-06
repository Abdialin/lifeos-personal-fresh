# Large checkpoint prototype

This is synthetic-only, unmounted work. It does not change application storage or migrate data. The prototype tries a bounded gzip envelope around the entire existing canonical JSON, with lossless round-trip and corruption checks. A pinned MIT-and-zlib-licensed pako package is installed only in the isolated CI experiment; it is not included in the deployed app.

The separate migration prototype requires a verified external backup and explicit approval, checks active workspace, pending journal and metadata, and tests stale reviews, failed/uncertain writes and mirror preservation. Its synchronous compare/write is NOT an atomic cross-tab compare-and-swap.

A separate Web Locks experiment holds an exclusive browser lock for cooperating tabs and refuses writes if locking is unavailable or the checkpoint changed. It is not connected to the application, does not protect against already-open older clients that do not acquire the lock, and is not proven on Samsung WebView. Neither prototype may be enabled for personal data as written.

Before real use: vet and package the codec, add an explicit backup-first conversion, adapt every checkpoint reader and recovery/export path, protect against older clients and stale/concurrent tabs using all writers, verify atomic commit and failure behavior, test slow and quota-full devices, validate browser/server synchronization and run physical Android tests. Retain the old checkpoint and independent backup throughout. Never silently migrate or discard user data.
