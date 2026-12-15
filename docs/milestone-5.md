# 5 · Jamie Hub foundation

Base e3d97ec2e836cba1ea4da7ad3aa1b115539bbe53. Local tests only.

## Boundaries

The /jamie server page reads the most recent 100 tenant leads, shows submitted
preferences and derives a suggested step from inquiry type and workflow state.
No automated decisions, outbound calls to prospects or demographic scoring.
The /hub route checks membership on the server. A deployment is pinned to one
ESTATE_TENANT_ID. Members can update their own tenant's lead status. Only
members explicitly provisioned with can_edit can save, approve or restore
homepage introduction revisions. The editor may approve their own work.
Draft and approved copy render as plain text in a private preview. Restoring
an earlier approval adds a new audit entry. No public publishing path.

Apply migrations in order in disposable environments. The workspace is off by
default. The integration expects ESTATE_WORKSPACE_ENABLED, ESTATE_SUPABASE_URL,
ESTATE_SUPABASE_PUBLISHABLE_KEY, ESTATE_TENANT_ID and an exact HTTPS
ESTATE_ALLOWED_ORIGIN. Supabase password authentication is delegated to Auth,
and PostgREST gets the user's access token, never the intake service key.
The secure HttpOnly host cookie lasts at most 30 minutes. No refresh token
is stored. Sign-out clears the cookie and requests provider logout. An issued
JWT can remain valid until expiry. Membership revocation is checked in SQL.

## Verification

- node --test tests/*.test.mjs tests/concurrency.stage.mjs tests/jamie.stage.mjs
  passed 39/39. Native loopback PostgreSQL with simulated auth.uid claims
  verified tenant isolation, anonymous denial, stale status rejection,
  editor restrictions, approval, stale version rejection, rollback,
  single active revision and revocation. PGlite covered capture durability.
- node --test tests/workspace.stage.mjs passed in mobile Chrome at 390 × 844.
  Verified signed-out hub redirect, rejected credentials, successful sign-in,
  Secure and HttpOnly cookie flags, inbox viewport width, status save, draft
  and approval preview, checklist interaction and logout. A test-only Node
  preload simulates Auth and REST on the loopback Next server. The browser
  uses a synthetic HTTPS origin. The provider and SQL tests are separate.
- Repeated the milestone 3 browser suite against all migrations. All seven
  submissions passed. Next production build passed. npm audit reported zero
  vulnerabilities. ESLint reported zero errors and one homepage image warning.

## Remaining launch gates

No hosted Supabase, real authentication tokens, Cloudflare provider, scheduled
worker, real notification or production deployment was exercised. Verify
provider configuration, login rate limits, account recovery, MFA policy,
hosted isolation and retention before real data. Confirm brokerage identity,
contact details, listing permissions, consumer disclosures and fair housing
review. This evidence does not certify legal compliance or launch readiness.
