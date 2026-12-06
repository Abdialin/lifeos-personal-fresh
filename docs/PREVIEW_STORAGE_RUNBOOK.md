# Preview storage and recovery runbook

This runbook records the storage investigation and local rehearsals. On 4 December 2026 the user explicitly authorized a separate Neon Free project for synthetic testing only, with no card, paid resources or personal-data migration. This does not authorize changes to existing Preview, production or staging, network settings, or personal migration. Protect the original Beta, production, staging, device storage and existing backups. Never place credentials, database URLs, exports or real activity data in the repository, screenshots, test fixtures or logs.

## Synthetic Neon project, 5 December 2026 00:46 UTC

The connected Neon organization reports Free. A new synthetic-only project `lifeos-synthetic-testing` (`dark-cake-00195820`) was created in AWS Frankfurt with database `lifeos_synthetic_preview`. A read-only query confirmed PostgreSQL 16.16. An initial request with explicit suspend interval was rejected (HTTP 412); after confirming no project had been created, a request using provider defaults succeeded. No card or paid resource was added; card-on-file status was not checked. No credentials were logged and no personal data was copied. Provider-specific authentication, synchronization, restart persistence, concurrency, backups and independent restore are still unverified. The existing Render synthetic Preview remains the fallback. See [live checkpoint](LIVE_PROGRESS.md).

## Staging private inspection plan, 5 December 2026 00:06 UTC

The first unapplied plan used an unsupported database `host` reference. Corrected WIP `511a801c` removes it; the corrected plan below supersedes the earlier sync and awaits explicit approval. The expected internal host must still be verified, and a mismatch fails closed.

A [draft inspector](https://github.com/Abdialin/lifeos-personal-fresh/blob/511a801cb2bec0749a1c6f48a6791c0d762057ac/docs/STAGING_READONLY_INSPECTION_DRAFT.md) and an [unapplied Render plan](https://dashboard.render.com/blueprint/exs-dc9l7smk1f9s73f88rug/sync/exe-dc9l9dgu01pc73agtk90) propose one new Free Frankfurt service with auto-deploy off; no existing database, service or network setting would change. The service uses shared workspace free hours and receives the default database credentials, potentially capable of writes, even though its code uses read-only SQL. Its public endpoint returns no data. User approval was requested; do not apply without it. It checks only known table / row presence and is not a backup. Local fake-connection tests and public schema validation passed; provider connection and actual database contents remain unverified. Render documents a 14-day paid-upgrade grace period after free database expiry, followed by deletion; no paid upgrade is authorized. [Render Free Postgres](https://render.com/docs/free#free-postgres).

## Scoped authorization and access, 4 December 2026 23:40 UTC

A separate free Neon project for synthetic records is authorized. The Neon integration is not connected and no Neon account or project has been accessed or created. Confirm free / no-card eligibility and provider identity before provisioning or connecting. Provider compatibility, persistence, synchronization, concurrent writes, backup / independent restore, account isolation and authentication remain unverified. Keep the existing Render synthetic service as a fallback; connectivity alone does not satisfy secure account-management acceptance.

The existing staging database remains available with unknown contents and an expiry of 8 December at 06:15:44 UTC. A read-only connection attempt was refused before SQL because its external allowlist is empty; neither network settings nor data were changed. Obtain authorized private access or a separately approved narrowly scoped method before expiry. Do not place credentials in chat or logs.

## Observed state, 27 November 2026

- `lifeos-today-aplus-preview` is a free Render web service, set to deploy automatically from `today-a-plus-rebuild`. Its startup identifies SQLite configured by `LIFEOS_DB`; a persistent disk was not visible in the service metadata or disk events examined. The override's actual path was not inspected.
- Render states that a free web service's filesystem is ephemeral on spin-down, restart and redeployment. The deployment of `f9ab12379593f76af387fc210ff4b7578c343437` occurred before the risk was re-evaluated. The former server state, whether any records were lost and the present protected workspace state are unknown. A code rollback cannot restore discarded filesystem contents. Preserve any existing device/browser records and recovery files.
- Render metadata showed no Preview database or disk snapshot. The free service has no shell, so its SQLite file could not be inspected or copied through Render shell. Previously exported recovery files or device-local data may still exist; none were found by a metadata-only search of this workspace. Do not assume an absent file proves the absence of any backup elsewhere.
- A separately named disposable staging PostgreSQL database expires on **8 December 2026 at 06:15 UTC**. It was not queried, modified or treated as a Preview database.

Sources: [Render free resources](https://render.com/docs/free), [persistent disks](https://render.com/docs/disks).

## Metadata recheck, 2026-12-04 18:52 UTC

Render lists `lifeos-personal-staging-disposable` as available and not suspended, with expiry **8 December 2026 at 06:15:44 UTC**. Its contents and any connection to the original Preview have not been verified. Only resource metadata was read; no database connection, modification, export or migration was made. Do not assume this instance contains or backs up Preview records.

## Original Preview startup log recheck, 2026-12-04 19:16 UTC

Read-only Render logs for `lifeos-today-aplus-preview` include a **4 December 2026 18:59:51 UTC** startup reporting `storage_backend=sqlite`, configured by `LIFEOS_DB`. This identifies the backend reported at that startup, not its path, contents or recoverability. It does not establish whether the separately expiring staging PostgreSQL instance is used by another service or held historical records. No database was connected, queried, exported or modified. Continue to preserve devices and backups and do not infer data loss or successful recovery from this log.

## Other service linkage check, 2026-12-04 19:18 UTC

A filtered eight-day startup-log query for the other existing service returned a Render error. A narrower one-day query succeeded with no matching startup message. Neither result establishes which database that service uses. Do not treat the expiring staging database as unused or safe to remove. A feedback submission for the log-query error was rejected by the Render feedback endpoint because its feedback limit was reached; no retry was made. No service or database configuration was changed.

## Read-only staging metadata query blocked, 2026-12-04 19:19 UTC

An attempted read-only query for table names on `lifeos-personal-staging-disposable` was refused before execution: Render reported an empty external IP allowlist, and its hosted MCP service has no allowlistable IPs. No connection or SQL query was executed and no settings changed. The database still expires **8 December 2026 at 06:15:44 UTC**. Its contents remain unknown; checking them would require an authorized private connection or a separately approved, narrowly scoped network-access procedure. Do not open the database publicly, create resources in the existing workspace, or migrate records as a workaround.

## Staging expiry and CLI access check, 2026-12-04 20:17 UTC

Render's [free-resource documentation](https://render.com/docs/free) says an expired free PostgreSQL instance becomes inaccessible unless upgraded and is deleted after a 14-day grace period. This is a provider policy, not confirmation of the staging instance's contents or actual deletion time. Preserve possible recovery sources and do not change plans or network access without approval.

A read-only review of the [Render CLI `psql` implementation at `02c8745`](https://github.com/render-oss/cli/blob/02c8745951e975b14d067cadb2f97f01bc78982b/pkg/tui/views/psql.go) found that its interactive and non-interactive paths use the external connection string and check the IP allowlist. Therefore the CLI is not an established workaround for this instance's empty allowlist. It was not installed, authenticated or run against the database. Authorized private access or a separately approved narrowly scoped network procedure remains necessary to inspect its contents. No database or service configuration was changed.

## Read-only staging connection metrics, 2026-12-04 21:40 UTC

Render's one-hour-resolution `active_connections` metric for `lifeos-personal-staging-disposable` reported value 1 at 08:00, 09:00 and 21:00 UTC on 4 December, and 0 at the other returned hourly points in the requested 3 December 21:00–4 December 21:00 UTC window. These aggregated samples do not identify a client, prove application usage or establish whether any records exist. Do not treat the database as unused, empty or safe to remove. No database connection or query was made by this metrics request; no network settings or data were changed. The 8 December 06:15:44 UTC expiry and access limitation above remain.

## Proposed dedicated storage

[`infra/preview-postgres.proposal.yaml`](../infra/preview-postgres.proposal.yaml) describes only a new Frankfurt PostgreSQL 17 database and a new isolated project environment. It does not adopt, connect or change any existing service. It disables public database access and storage autoscaling. Review Render's actual plan, workspace capabilities and current prices before approval or provisioning.

On 27 November 2026 Render created a non-autosyncing proposal object (`exs-dc4qrku1egvs739gf0mg`) but returned `need_payment_info` while planning the database; there is no approved plan or provisioned database. Adding billing information securely in Render and obtaining the user's cost approval are required before retrying. Do not accept or apply a plan that modifies existing services or databases.

Render currently permits one free PostgreSQL database per workspace, and the existing free staging database uses that allowance. A free database also expires after 30 days and has no Render-managed backups, making it unsuitable for durable Preview use. Render's published price for `0.1c-256mb` is $6/month plus $0.30 per GB-month for storage: 1 GB is approximately **$6.30/month**, before taxes and other usage. Managed point-in-time recovery is available on paid databases; a restored instance incurs its own charges. See [pricing](https://render.com/pricing) and [backups](https://render.com/docs/postgresql-backups).

An independent database and credentials separate records, but resources in the same workspace and region can otherwise share Render's private network. The proposal requests [environment network isolation](https://render.com/docs/projects#blocking-cross-environment-traffic), which requires a Pro workspace. The current workspace plan was not established; Pro is advertised at $25/month if an upgrade is necessary. Upgrading a workspace is a separate scope and cost decision. A privately isolated database cannot be reached by the current ungrouped Preview service until a safe network placement and cutover are reviewed. The migration tool also needs an authorized private execution path; one has not yet been established. Do not enable public access or move a running service merely to bypass this issue.

The user has requested an alternative evaluation with Render retaining application hosting: Neon Free is the primary candidate and Supabase Free is secondary. See [the free PostgreSQL evaluation](PREVIEW_FREE_POSTGRES_EVALUATION.md). Neither has been provisioned or connected; approval is required before creating even a free project or moving any data. An external provider would use a different network path from the private Render proposal above and requires separate security, backup and recovery verification.

## Backup and migration guardrails

1. Establish which records exist, whether they are exclusively Preview data, and the safe source of a complete, independently verified backup. Stop conflicting writes during a reviewed cutover. Never import original Beta or production data into Preview.
2. A self-contained offline SQLite backup can include workspace state, preferences, calendar audit and encrypted calendar authorization tables. Preserve the encryption configuration separately and securely. A `/backup` JSON export contains **workspace state only**; it does not include server-side preferences, calendar audit or calendar authorization. Review those omissions explicitly before any state-only migration. Do not describe it as a full database backup.
3. Establish a private connection to a newly created, empty and dedicated Preview PostgreSQL database, and verify its exact host, database and user independently. The proposed database is private-only; a suitable execution environment is still needed.
4. `scripts/preview_storage_migration.py` inspects an offline source read-only, verifies its checksum, checks the explicit target identity and rejects nonempty or shared targets. It defaults to inspection. An apply requires a separate verified-backup attestation and the reviewed source digest. It commits atomically and checks all migrated rows. It refuses unsupported source tables, pending SQLite journals and mismatched targets.

The tool requires `sslmode=verify-full` on remote targets, accepts `channel_binding=require` and `sslrootcert=system` as optional connection parameters, and rejects unreviewed parameters and weaker variants. A compatible PostgreSQL client and usable system trust store are still necessary; offline URL tests cannot prove a live TLS connection. The web application's own database connection must be separately reviewed and tested before cutover.

Example after prerequisites and paid-resource approval, with the URL supplied through a secure environment and never printed or committed:

```sh
python scripts/preview_storage_migration.py \
  --source /secure/path/preview-backup.sqlite3 \
  --target-host REVIEWED_HOST --target-database REVIEWED_PREVIEW_DATABASE \
  --target-user REVIEWED_USER
```

After independently verifying the separate backup and reviewing the inspection digest, add `--apply --source-sha256 REVIEWED_DIGEST --verified-separate-backup` to the same command. For a reviewed server JSON export use `--source-type server-json`; applying it also requires `--confirm-state-only` after the missing data has been addressed. An attestation flag is not itself a backup or verification. The current tool rejects empty sources rather than treating them as permission to replace records.

5. Verify source and destination records, preferences and audits without exposing private contents. Rehearse `pg_dump` and restore into a separate database; verify the restored data and application behavior. Coordinate environment configuration and cutover only after a backup and rollback procedure are established. Test persistence after a real Preview redeployment, then verify the deployed commit and authenticated behavior without touching personal data.

## Rehearsal evidence and limits

Synthetic local PostgreSQL 17 tests exercised a complete SQLite migration, checksummed state-only export, rejection paths, concurrent writers, a PostgreSQL dump and restore into a second disposable database, and HTTP server restarts against both. All source and destination data were synthetic. The current Preview data has not been inspected, exported or migrated. Render point-in-time recovery, private migration access, deployed restore and survival of a real redeployment remain unverified. Do not push to the auto-deploy branch or change its environment until recovery and cutover are safe.

After the remote TLS guard was tightened, a fresh temporary PostgreSQL 17 instance on an unused localhost port repeated a synthetic SQLite state migration, nonempty-target refusal, dump/restore and local database server restart. The temporary source and both temporary databases were removed after the test. This does not verify an external TLS endpoint, provider backup policy or Render redeployment.
