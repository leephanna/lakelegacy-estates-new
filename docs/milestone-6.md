# 6 · Controlled staging audit and setup

At 51dc66c, Vercel reported two READY preview deployments with no production
target. Both projects report Vercel sign-in protection. The Node 24 project
lakelegacy-estates-new-gzwp matches local runtime. Anonymous GET checks of
[/](https://lakelegacy-estates-new-gzwp-git-v2-recovery-lee-hannas-projects.vercel.app/),
/jamie and /hub redirected to vercel.com (302). Branch-filtered environment
queries returned no entries. No secrets decrypted. Commercial plan and
remaining included usage could not be established. Verify the team's plan
against [Vercel terms](https://vercel.com/legal/terms) before commercial use.

Seven Supabase projects were visible across two connections. None identified
this site unambiguously. No hosted data, schema, settings or account changes.
No additional hosting ordered. Existing Git integration may build previews.
Hosted application auth, provider validation, SQL isolation, concurrency and
notifications remain unverified. 40 local regression and database checks passed.

## Staging handoff

1. Confirm commercial plan coverage and zero incremental cost. Designate an
   empty, isolated Supabase project by project reference. Do not paste secrets
   in chat. Apply repository migrations in order only to that disposable project.
2. In Vercel under lakelegacy-estates-new-gzwp → Settings → Environment
   Variables, select Preview and branch v2-recovery exclusively. Set
   ESTATE_STAGING_PROJECT_REF, ESTATE_SUPABASE_URL (exact project HTTPS origin),
   ESTATE_SUPABASE_PUBLISHABLE_KEY and ESTATE_TENANT_ID for synthetic tenant A.
   Set ESTATE_ALLOWED_ORIGIN to the linked branch origin without trailing slash.
   Store ESTATE_SUPABASE_SERVICE_KEY and ESTATE_TURNSTILE_SECRET as sensitive
   server variables. Only NEXT_PUBLIC_TURNSTILE_SITE_KEY belongs in browser code.
   Use a separate Turnstile widget restricted to the branch hostname and action
   estate_lead. Never attach Worker, Zapier, SMTP or production keys.
3. Create two synthetic tenants and confirmed test identities with invitations
   and outbound mail disabled. Bind one member to each, grant can_edit only
   to the test editor. Check Vercel protection before setting ESTATE_WORKSPACE_ENABLED
   and ESTATE_INTAKE_ENABLED to true for that preview only. Rebuild the preview.
4. Repeat login, isolation, provider, concurrency and outbox tests with synthetic
   data only. Keep delivery simulated. Disable flags, remove test data and
   rotate test credentials when finished. Never promote this environment.
