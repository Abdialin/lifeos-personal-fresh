# Minimum Render personal configuration — 6 December 2026

This is a proposal and verification checkpoint, not a deployment. Existing original Preview, personal/Beta services, databases, data, Android identity and signing are unchanged. The user does not require preservation of the historical free staging records.

## Observed resources

- The original Today Preview and the older personal-test web service are Free. The latter has a database URL environment-variable name configured; its target and contents were not read. Linked environment groups are not listed by the connector. Reconfiguring either service could affect existing usage and needs specific authorization. Their local storage is not a durable backup.
- The existing free staging PostgreSQL is scheduled to expire on 8 December 2026. A paid upgrade might preserve the database instance but costs money, may affect an existing dependency, and provides no inherent savings over the same paid plan on a separate database. No upgrade or inspection of records was performed.
- The separately authorized synthetic service is hosted in a different workspace with ephemeral SQLite. It is a useful fallback and must not store personal data. Render private connections require both resources to share a workspace and region.

## Small, separated starting configuration

One always-on 512 MB web service ($7/month), one basic 256 MB PostgreSQL instance ($6/month), and 1 GB PostgreSQL storage ($0.30/month): $13.30/month in listed resource rates, prorated and excluding taxes and usage above included allowances. The user states that Pro is purchased; the connector cannot verify its billing status or invoice. If Pro is billed at the published $25/month and there are no other billable resources or extras, the illustrative combined amount is $38.30/month. Hobby has no workspace subscription and supports paid Postgres and same-region private networking; it provides three days of database point-in-time recovery versus seven on Pro. Do not change the workspace plan without the user's approval. Actual account charges, taxes, credits, resource selection and usage must be confirmed on the Render billing/creation screens.

A free web service with paid PostgreSQL costs less but spins down and can be suspended after shared free hours are exhausted, so it is not the recommended always-on personal configuration. A separate new database avoids assumptions about staging dependencies; creating or upgrading any paid resource requires user authorization. No additional paid resource has been created.

## Remaining personal-release verification

A paid database alone is not a verified recovery system. Verify actual Render application authentication, persistent writes across restarts/redeploys, concurrent edits and offline conflict handling, least-privilege private connectivity, independent backup plus isolated restore, and Android/browser synchronization using synthetic records before personal use. Notes and device meal photos have separate device-local storage and are not demonstrated to synchronize or be included in a complete backup. A synthetic browser backup or native mock is not physical-device verification.

References: [Render pricing](https://render.com/pricing), [Postgres backup windows](https://render.com/docs/postgresql-backups), [private networking](https://render.com/docs/private-network), [free-service limitations](https://render.com/docs/free), [storage billing](https://render.com/articles/how-much-does-cloud-application-hosting-cost-for-small-businesses).

## Security and device-local data constraints

Render documents that a newly created Postgres instance allows external connections from any IP by default when valid credentials are supplied. For any separately authorized new instance, configure external network access closed before use, connect from the same-workspace, same-region application via the internal URL, and verify the actual configuration; do not change the existing database's networking. Internal TLS is optional on Render and uses self-signed certificates; `sslmode=require` prevents plaintext fallback but does not itself verify the server identity. See [Render Postgres connection and network documentation](https://render.com/docs/postgresql-creating-connecting).

The application workspace contains many record types, but notes, device meal photos, and some fitness templates or favourites use separate device-local stores. A database-backed workspace alone therefore does not establish a complete backup or complete Android/browser synchronization. The supported scope and each separate recovery path require explicit synthetic verification.
