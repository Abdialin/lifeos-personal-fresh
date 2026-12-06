# Render infrastructure and staging preservation — 5 December 2026

> **Superseded 2026-12-05 23:50 UTC:** The user no longer requires preservation or recovery of the expiring staging records and does not approve an upgrade solely for that purpose. Leave staging and its network unchanged; do not pursue staging inspection or a paid upgrade. Retain the following analysis as historical evidence. The personal V1 path still requires secure durable storage and a separately verified independent backup; request specific approval only for genuinely required additional paid resources.

This replaces the earlier Neon-first infrastructure direction. Preserve the existing Neon synthetic resources and evidence; do not create or delete them. No production service, original Preview, staging data, database network settings or Android signing has been changed.

## Observed state

- The user reports that Abdukadir's workspace is on Pro. The Render connector lists the workspace but does not expose its billing subscription or current invoice, so the active subscription and actual spend have not been independently confirmed.
- Read-only Render inspection on 5 December shows lifeos-personal-staging-disposable available, PostgreSQL 18, Frankfurt, Free compute, with expiry 8 December 2026 06:15:44 UTC / 07:15:44 Swedish time. The workspace upgrade did not change its instance plan. Its external IP allowlist is empty. The hosted Render connector cannot query it, and no existing paid service or Render workflow in that workspace is available as a private inspection path. Its contents and whether any personal records need preservation remain unknown. No network configuration was changed.
- The two existing LifeOS web services in that workspace use Free compute in Frankfurt. Free web services do not provide shell or one-off jobs. A separate Hobby workspace contains the existing isolated synthetic SQLite Preview, which remains the fallback.
- A names-only environment audit shows that the older test service declares a database URL variable, but the connector does not reveal its target through names. Linked environment groups are omitted, and no secret values were fetched. This does not establish a safe inspection path into staging.
- Current [Render Free limitations](https://render.com/docs/free): the Free database has 1 GB, expires after 30 days, has no Render backups, and has a 14-day upgrade grace period after expiry before deletion. Do not rely on the grace period as a backup. Free web-service local files are ephemeral; no workspace plan upgrade changes that.
- [Render recovery documentation](https://render.com/docs/postgresql-backups) states that paid databases support PITR and logical exports; a Pro workspace has an expanding seven-day PITR window. Free databases have neither. A Render export is not an independent off-provider backup until downloaded and retained privately.

## Proposed staged configuration and indicative costs

Public [Render prices](https://render.com/pricing) on 5 December 2026; USD estimates for full-month operation, before tax, usage overages, credits or account-specific pricing. Confirm the Dashboard's final amount and storage allocation before any paid action. No item below has been authorized merely by upgrading the workspace.

| Item | Purpose and proposed configuration | Approximate monthly list price |
| --- | --- | ---: |
| Pro workspace | User-reported existing subscription; actual billing unverified | $25 |
| Existing staging database | In-place change from Free to 0.1c-256mb, retaining 1 GB if offered; preserve existing records and network settings | $6 compute + approximately $0.30 storage = $6.30 additional |
| Isolated synthetic PostgreSQL | Separate 1 GB 0.1c-256mb instance for synthetic-only Render application, account and PITR verification; no staging or personal records | $6.30 additional |
| Synthetic application | A distinct Free web service in the same workspace and region as the synthetic database, with a separate project environment and credentials; keep existing SQLite Preview unchanged | $0 compute, subject to shared Free hours and metered usage |
| Temporary synthetic recovery database | Separate 1 GB paid target used only for restore verification, charged while retained; never restore over staging or personal data | Up to $6.30 per full month, prorating / Dashboard quote to be confirmed |
| Future personal app and database | A separate 1 GB paid PostgreSQL instance and a 0.5c-512mb paid web service, only after account, recovery and release prerequisites are verified | Approximately $13.30 additional; not provisioned or approved |

The proposed working subtotal after the staging and synthetic database changes is approximately $37.60/month including the publicly listed Pro subscription, or approximately $43.90/month while a same-sized paid restore target is also retained. A later separate paid personal service and database would make it approximately $50.90/month, plus a restore target if retained. Capacity, autoscaling, additional backup storage, build minutes, bandwidth, tax, discounts and actual invoice amounts can change the total. The 256 MB plans are preservation / test starting points, not proven sufficient for long-term performance. Autoscaling remains disabled unless separately approved.

## Immediate staging preservation decision

The least-complex route that does not change public network access is to upgrade the existing staging database's compute plan in place, then use Render's Recovery page to create a logical export and arrange private off-provider retention. Render documents a brief database interruption during a compute-plan change. A pre-upgrade backup has not been possible with the available access, so data preservation during the change cannot be independently guaranteed. If the owner already has an authorized private connection and backup, use that first. Do not restore or write synthetic data into the staging database.

The connector does not expose a database-plan update or account billing; the dashboard is not controllable from this chat. The owner may need to make the approved in-place change in [the staging database dashboard](https://dashboard.render.com/d/dpg-dbo1743rjlhs73a52qrg-a), reviewing the final price and retaining the existing 1 GB storage / network settings. Do not send passwords, connection strings or private records in chat.

## Render connection-security compatibility

The existing synthetic account guard requires hostname-verified TLS and channel binding for a remote database. Render documents that its internal PostgreSQL endpoint uses a self-signed certificate and does not support `sslmode=verify-full`; its external endpoint can support verified TLS, but requires appropriate external allowlisting. Channel-binding support and the actual service / database topology have not been tested on Render. Do not silently relax the existing guard or change staging networking. A [parser-only synthetic unit test](https://github.com/Abdialin/lifeos-personal-fresh/actions/runs/47579537612) confirms a strictly configured Render-shaped hostname passes the existing identity rules and unverified settings remain refused; it does not connect to Render or prove provider compatibility. Resolve and independently test the connection and trust model on a separately authorized synthetic resource before enabling account mode. [Render internal TLS documentation](https://render.com/docs/postgresql-creating-connecting#internal-connections).

## Safe verification order

1. Preserve an existing private staging backup if an authorized path exists; otherwise obtain explicit approval before the paid in-place plan change. Confirm the new plan and expiry through read-only metadata.
2. Create and privately retain the staging export through an authorized mechanism; verify access and integrity without exposing contents or placing it in GitHub artifacts. Independent private storage still requires an authorized destination and recovery exercise.
3. Only after explicit paid-resource approval, provision the separate synthetic Render database and, if needed, a separate paid synthetic restore target. Bind secrets through Render, not source files, screenshots, command logs or conversation. Use only synthetic records.
4. Exercise existing PostgreSQL compatibility, transactions, isolated account tests, application synchronization, restart/redeploy persistence and restore. Verify hostname/TLS and Render private-network behavior for the chosen connection. The current account workspace is disabled pending safe local isolation and recovery; PostgreSQL connectivity does not pass its acceptance gate.
5. Keep the existing SQLite synthetic Preview and original personal Preview unchanged until the replacement passes exact-revision hosted checks and backup safety is established. No personal-data migration or production deployment is authorized.

## Backup coverage and proposed retention

A complete personal backup is not established. The current browser recovery JSON is unencrypted and explicitly excludes device-only notes and IndexedDB meal photos; a PostgreSQL export alone would not include those files. The existing GnuPG file wrapper and separate-database restore tests passed with synthetic fixtures, but temporary CI artifacts are not durable private backups and the fixtures do not prove complete personal-data recovery. Account associations and all device-only data need an explicitly verified export / restore path before personal use.

A proposed policy is a daily encrypted off-provider backup, keeping seven daily, four weekly and three monthly copies, with a monthly restore exercise into a separate synthetic or otherwise explicitly authorized empty database. Keep the encryption recovery key separately from the backups, verify the archive and restore, and monitor failures, database storage, connection pressure and billing. The destination, actual coverage, key custody, automation, retention and restore have not been implemented or approved; cost is unknown. Never upload personal backups to public GitHub artifacts or overwrite an existing database while testing restoration.

## Development storage distinctions

The Codex Cloud overlay and shared-memory filesystems are full, preventing normal sandbox process creation; the original checkout and uncommitted changes remain untouched. GitHub-hosted CI still runs and is a separate filesystem. Render Free web filesystems are ephemeral; the staging database has its own 1 GB limit. Separately, a five-year synthetic browser checkpoint approached common browser local-storage limits. Render Pro alone resolves none of these distinct constraints.

## Sources

[Render pricing](https://render.com/pricing) · [Free compute limitations](https://render.com/docs/free) · [Postgres backup and recovery](https://render.com/docs/postgresql-backups) · [Postgres compute changes](https://render.com/docs/postgresql-creating-connecting#changing-your-compute-plan) · [Private networking](https://render.com/docs/private-network)
