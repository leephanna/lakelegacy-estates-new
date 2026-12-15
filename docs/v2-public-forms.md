# Public form migration and dependency verification

Base 91725687bcc9bc3248d3f7836344c325660675e4 on v2-recovery.
Local Windows verification with Node 24.15.0. See [Next.js support policy](https://nextjs.org/support-policy).

Next.js 14.2.5 was upgraded to 16.5.1 with React and React DOM 19.3.1.
Next updated tsconfig. ESLint now runs directly with the Next flat configuration.
Reproduce with npm ci, npm test, npm run lint, npm audit and npm run build.

| Check | Local result |
| --- | --- |
| Node regression suite | 36 passed, zero failed or skipped including seven form subtests |
| Production build | Exit 0, TypeScript passed, 18/18 static pages generated |
| ESLint | Zero errors, one existing homepage img warning |
| npm audit | Zero known vulnerabilities at test time |
| Generated HTML without a site key | Seven of seven forms required consent, disabled submit and showed unavailable status |

Buyers, sellers, partners, referral, off-market, private match and private sell now use
/api/v2/lead exclusively. Off-market maps to buyer and private sell to seller.
The message column stores a JSON object with source and details including phone,
notes and selected preferences. Consumers should also handle older plain text.
The 4000-character limit applies to the serialized envelope. Oversize input is
rejected without truncation. No challenge token is stored in form details.

Tests exercised the shared client transport and V2 handler with synthetic data,
simulated Turnstile and PostgREST HTTP, and actual migrations in isolated PGlite.
Each simulated lost receipt was retried with a new token and the same request ID.
The seven submissions yielded seven leads and seven outbox entries. Retry state
is in memory and does not survive a page reload. No browser challenge or hosted
delivery was tested.

## Before staging

Keep intake disabled. A future isolated preview needs NEXT_PUBLIC_TURNSTILE_SITE_KEY
at build time and the matching server settings in [the intake report](v2-guarded-intake.md).
Verify the widget in a browser, live provider configuration, hosted concurrency,
notification retries and member access before sign-off. The legacy API remains
in the repository but these forms no longer call it. No production settings,
live submissions, Zapier changes or outreach were used.
