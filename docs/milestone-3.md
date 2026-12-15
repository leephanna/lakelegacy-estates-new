# 3 · Isolated verification

Base e1319816a970456a2c0d20454a2171276dde195b. Windows, Node 24, Chrome,
disposable embedded PostgreSQL 19 beta on loopback. No hosted resources.

- node --test tests/*.test.mjs passed 36/36 after the private seller fix.
- node --test tests/concurrency.stage.mjs passed 1/1. Eight connections
  shared one replay ID. A distinct tenant captured independently. A member
  saw only their tenant. A concurrent same-sender burst respected the quota.
- Build with NEXT_PUBLIC_TURNSTILE_SITE_KEY=synthetic and run
  node --test tests/browser.stage.mjs. Passed 1/1 at 390 × 844 after fixing
  the seller honeypot and email type. Seven forms yielded seven SQL rows and
  seven outbox entries. Referral expiration disabled submission, rejection
  returned 429 and outage returned 503. The test intercepts the browser POST
  and calls the real handler with a synthetic HTTPS origin and mocked widget,
  verification and REST transport. No Cloudflare credentials or hosted auth.
  Rebuild without the synthetic key afterwards.

processOne uses autocommit, SKIP LOCKED, a two-minute lease, exponential
delays, five attempts and manual recovery via requeueFailed. Tests covered
lost acknowledgement, terminal failure, requeue and stale lease fencing.
Only a deduplicating simulation ran. Event IDs must be honored by any
future provider. No scheduler or live sender was activated.
Hosted verification and actual provider delivery remain open.
