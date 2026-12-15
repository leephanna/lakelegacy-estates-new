import test from 'node:test';
import assert from 'node:assert/strict';
import {previewAllowed} from '../lib/staging.mjs';

test('Vercel intake and workspace require the designated isolated preview',()=>{
  const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'v2-recovery',
    ESTATE_ALLOWED_ORIGIN:'https://lakelegacy-estates-new-gzwp-git-v2-recovery-lee-hannas-projects.vercel.app',
    ESTATE_STAGING_PROJECT_REF:'a'.repeat(20),ESTATE_SUPABASE_URL:'https://'+'a'.repeat(20)+'.supabase.co'};
  assert.ok(previewAllowed(env));
  for(const override of [{VERCEL_ENV:'production'},{VERCEL_GIT_COMMIT_REF:'main'},
    {WORKER_LEAD_URL:'https://example.test'},{ESTATE_STAGING_PROJECT_REF:''},
    {ESTATE_ALLOWED_ORIGIN:'https://example.test'},{ESTATE_SUPABASE_URL:'https://wrong.test'}])
    assert.equal(previewAllowed({...env,...override}),false);
});
