# V2 intake verification · 2026-12-14

Base 4022a9c479970dc03b40dab70253217331d73e01 on v2-recovery.
[Master specification](https://chatgpt.com/space/page_7da4e121daf0819182688455039d8526)

## Local evidence

Windows, Node 24.15.0. Baseline node --test passed 19/19.
After installation, npm test passed 27/27 with zero skips. npm run build
compiled, checked types and generated 19/19 static pages. Reproduce with
Node 24, npm ci --ignore-scripts, npm test and npm run build.

Both migrations ran in a disposable disk-backed PGlite 0.6.3 instance
with synthetic auth.users and Supabase roles. The service role bypasses RLS.
Anonymous and authenticated access to the RPC and direct reads failed.
Even temporary SELECT grants exposed zero rows under default-deny RLS.
The same request UUID produced separate IDs for two tenants. The HTTP adapter
ignored a client tenant override. Replays returned the original ID and changed
payloads failed. Revoking outbox insertion rolled back capture. Four leads and
four outbox entries survived close and reopen. Sender and tenant limits blocked
excess capture and the tenant limit expired after aging records.

## Runtime contract

Keep ESTATE_INTAKE_ENABLED unset. The V2 route uses ESTATE_ALLOWED_ORIGIN
(exact HTTPS origin), ESTATE_TENANT_ID, ESTATE_SUPABASE_URL,
ESTATE_SUPABASE_SERVICE_KEY and ESTATE_TURNSTILE_SECRET on the server.
Use a fresh X-Turnstile-Token with action estate_lead on each attempt and
reuse request_id only for an identical retry. Verification requires a matching
hostname. Missing settings, rejection and provider failure prevent persistence.
The guarded RPC replaces the old RPC and locks the tenant row at READ COMMITTED.
Initial limits are three captures per normalized email and sixty per tenant
in ten minutes. Database refusals currently surface as generic 503 responses.
Apply both migrations in order only in an isolated environment for verification.

## Open gates

G0 archive recovery pending. G1 remains open because npm flagged Next 14.2.5
as vulnerable. G2 remains open. HTTP verification and PostgREST were simulated,
with real SQL behind the adapter. Hosted concurrency, live challenge configuration,
member-specific read policies, notification retry and delivery remain unverified.
The existing referral form and legacy Worker route remain unchanged and outside
V2 protection. Integrate consent, phone preservation and the challenge widget
before switching forms. No production or Zapier changes, live leads or outreach.
