# Disposable synthetic Render Preview

This branch is exclusively for an isolated, single-user demonstration. It is not a production deployment, durable storage solution, recovery mechanism, or a source for personal records. Do not merge its demo-only changes into the application branch.

Use only synthetic activities and accounts. Never enter personal activity history, reuse the real account password or sync token, import a real backup, connect a production/staging database, or use an existing LifeOS service. The file-input controls are disabled in this demo, but the user must still avoid entering sensitive information by other means.

The launcher creates a fresh temporary SQLite directory and passes a strictly limited environment to `server.py`. Inherited database, account and Google settings are deliberately not forwarded. It requires three independent demo-only values: `LIFEOS_DEMO_USERNAME`, `LIFEOS_DEMO_PASSWORD` and `LIFEOS_DEMO_TOKEN`. Set them privately in the isolated service, never in source control. `PORT` is supplied by the host. The fixture seeds a new browser origin only when it contains no existing LifeOS storage; it does not overwrite an existing workspace. A banner identifies the synthetic-only service.

Use a **separate** Render workspace with its own allowance and a free web service: Render's free hours are shared by services in a workspace, and exhausting them may suspend every free service there. Check actual plan, spending and quota before creating a service. Never add this service to the existing workspace without a verified independent quota boundary. Do not incur a charge or add a payment method without explicit user approval.

Free hosting can spin down after inactivity. Its filesystem and the server database can disappear whenever the service restarts or sleeps. Browser-local synthetic data may remain on the same device, but the server is not a reliable backup and cross-device sync may require recovery after a reset. Testing here does not verify persistent database migration, native Android behavior, production readiness or user acceptance.

Before provisioning, run the browser isolation regression with an isolated environment:

```sh
PLAYWRIGHT_BROWSERS_PATH=/path/to/playwright/browsers \
NODE_PATH=/path/to/node/modules \
python3 scripts/run_reaped.py node tests/synthetic-preview-isolation.cjs
```

The test uses generated credentials, a local disposable SQLite database and synthetic records. It verifies that inherited database settings are ignored, first-load seeding does not overwrite an existing LifeOS workspace, file inputs are disabled, and authentication, sync, reload and six-section navigation work locally. A locally passing test does not prove hosted availability; verify the deployed service from the user's device separately.
