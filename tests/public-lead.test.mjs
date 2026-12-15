import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createSubmission } from '../lib/public-lead.mjs';
import { handleLead } from '../lib/lead-server.mjs';

const cases = {
  buyers: ['buyer', {message:'Synthetic buyer'}],
  sellers: ['seller', {message:'Synthetic seller'}],
  partners: ['partner', {message:'Synthetic partner'}],
  referral: ['referral', {message:'Synthetic referral'}],
  'off-market': ['buyer', {message:'Synthetic alerts', lakes:'Test', budget:'1', timeline:'later'}],
  'private-match': ['private_match', {situation:'Test', timeline:'later', budget:'2',
    priorities:['A','B'], notes:'Synthetic match'}],
  'private-sell': ['seller', {address:'Synthetic address', propertyType:'Test', timeline:'later',
    priceRange:'3', occupancy:'Test', privacyPrefs:['C','D'], notes:'Synthetic sale'}]
};

test('missing consent, token, honeypot and oversized inputs never send', async () => {
  let calls = 0;
  const submit = createSubmission('buyers', () => calls++);
  await assert.rejects(submit({}, false, 'synthetic'));
  await assert.rejects(submit({}, true, ''));
  await assert.rejects(submit({website:'bot'}, true, 'synthetic'));
  await assert.rejects(submit({message:'x'.repeat(4000)}, true, 'synthetic'));
  assert.equal(calls,0);
});

test('synthetic form transport through guarded SQL with lost acknowledgement', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const tenant = crypto.randomUUID();
  const origin = 'https://estate.test';
  const env = { ESTATE_ALLOWED_ORIGIN:origin, ESTATE_TENANT_ID:tenant,
    ESTATE_INTAKE_ENABLED:'true', ESTATE_SUPABASE_URL:'https://db.test',
    ESTATE_SUPABASE_SERVICE_KEY:'synthetic', ESTATE_TURNSTILE_SECRET:'synthetic' };
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key)');
  for (const file of ['20261214_lead_foundation','20261215_guarded_capture'])
    await db.exec(await readFile('supabase/migrations/'+file+'.sql','utf8'));
  await db.exec("set role service_role; insert into estate.tenants values ('"+tenant+"','Synthetic')");
  for (const [source,[kind,extra]] of Object.entries(cases)) await t.test(source, async () => {
    const page = await readFile('app/'+source+'/page.tsx','utf8');
    assert.ok(page.includes("useLead('"+source+"')") && page.includes('lead.submit('));
    assert.doesNotMatch(page,/fetch\(|NEXT_PUBLIC_LEAD_ENDPOINT|NEXT_PUBLIC_WORKER_URL/);
    const email = source+'@example.test';
    const details = {phone:'555-0100', ...extra};
    const fields = {name:'Synthetic',email,website:'',...details};
    const ids = [];
    const submit = createSubmission(source, async (path, options) => {
      assert.equal(path,'/api/v2/lead');
      const req = new Request(origin+path,options);
      req.headers.set('origin',origin);
      const reply = await handleLead(req,env,async (url,opts) => {
        const p = JSON.parse(opts.body);
        if (String(url).startsWith('https://challenges.cloudflare.com/')) {
          assert.equal(p.response,'token'+ids.length);
          return Response.json({success:true,hostname:'estate.test',action:'estate_lead'});
        }
        const result = await db.query('select public.estate_capture_guarded($1,$2,$3,$4,$5,$6,$7) as id',
          [p.p_tenant,p.p_request,p.p_kind,p.p_name,p.p_email,p.p_message,p.p_consent]);
        return Response.json(result.rows[0].id);
      });
      assert.equal(reply.status,201);
      ids.push(reply.body.id);
      if (ids.length === 1) throw Error('lost receipt');
      return Response.json(reply.body,{status:reply.status});
    });
    await assert.rejects(submit(fields,true,'token0'),/lost receipt/);
    await submit(fields,true,'token1');
    assert.equal(ids[0],ids[1]);
    const {rows} = await db.query('select kind,message from estate.leads where email=$1',[email]);
    assert.equal(rows.length,1);
    assert.equal(rows[0].kind,kind);
    assert.deepEqual(JSON.parse(rows[0].message),{source,details});
  });
  assert.equal((await db.query('select * from estate.outbox')).rows.length,7);
});
