// Never log configuration values or put a server credential in a public variable.
export function previewAllowed(env) {
  if (!env.VERCEL_ENV) return !env.VERCEL;
  return env.VERCEL_ENV === 'preview' &&
    env.VERCEL_GIT_COMMIT_REF === 'v2-recovery' &&
    env.ESTATE_ALLOWED_ORIGIN === 'https://lakelegacy-estates-new-gzwp-git-v2-recovery-lee-hannas-projects.vercel.app' &&
    /^[a-z]{20}$/.test(env.ESTATE_STAGING_PROJECT_REF || '') &&
    env.ESTATE_SUPABASE_URL === 'https://' + env.ESTATE_STAGING_PROJECT_REF + '.supabase.co' &&
    !env.WORKER_LEAD_URL;
}
