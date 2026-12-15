import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { handleLead } from '../lib/lead-server.mjs';

const origin = 'https://estate.test';
const tenant = crypto.randomUUID(), other = crypto.randomUUID();
const env = { ESTATE_ALLOWED_ORIGIN: origin, ESTATE_TENANT_ID: tenant,
  ESTATE_INTAKE_ENABLED:'true', ESTATE_SUPABASE_SERVICE_KEY:'synthetic',
  ESTATE_SUPABASE_URL:'https://db.test', ESTATE_TURNSTILE_SECRET:'synthetic' };
const lead = { request_id: crypto.randomUUID(), name:'Synthetic', email:'synthetic@example.test',
  consent:true, kind:'buyer', tenant_id:other };
const request = (token='test') => new Request(origin, { method:'POST',
  headers:{ origin, 'content-type':'application/json', 'x-turnstile-token':token },
  body:JSON.stringify(lead) });
const valid = { success:true, hostname:'estate.test', action:'estate_lead' };

for (const [label, result, status] of [
  ['rejection',{...valid,success:false},429], ['wrong host',{...valid,hostname:'other.test'},429],
  ['wrong action',{...valid,action:'other'},429], ['malformed',{},429], ['outage',null,503]
]) test('no capture on ' + label, async () => {
  const calls = [];
  const reply = await handleLead(request(), env, async url => {
    calls.push(String(url));
    if (!result) throw Error();
    return Response.json(result);
  });
  assert.equal(reply.status,status);
  assert.deepEqual(calls,['https://challenges.cloudflare.com/turnstile/v0/siteverify']);
});

test('missing token, secret or enable flag prevents network access', async () => {
  let calls = 0;
  for (const [token,config,status] of [['',env,429],['test',{...env,ESTATE_TURNSTILE_SECRET:''},503],
    ['test',{...env,ESTATE_INTAKE_ENABLED:undefined},503]]) {
    assert.equal((await handleLead(request(token),config,()=>calls++)).status,status);
  }
  assert.equal(calls,0);
});

test('migrations, service RPC, isolation, replay, quotas, rollback and restart', async t => {
  const dir = await mkdtemp('synthetic-pg-');
  let db = new PGlite(dir);
  t.after(async () => {
    if (!db.closed) await db.close();
    await rm(dir,{recursive:true,force:true});
  });
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);`);
  for (const file of ['20261214_lead_foundation','20261215_guarded_capture'])
    await db.exec(await readFile('supabase/migrations/'+file+'.sql','utf8'));
  await db.exec(`set role service_role;
    insert into estate.tenants values ('${tenant}','Synthetic A'),('${other}','Synthetic B')`);
  const capture = async (id=tenant,key=lead.request_id,name=lead.name,consent=true) =>
    (await db.query('select public.estate_capture_guarded($1,$2,$3,$4,$5,$6,$7) as id',
      [id,key,'buyer',name,lead.email,'',consent])).rows[0].id;
  let rpc;
  const reply = await handleLead(request(),env,async (url,options)=>{
    if (String(url).startsWith('https://challenges.cloudflare.com/')) return Response.json(valid);
    rpc = [String(url), JSON.parse(options.body)];
    return Response.json((await db.query('select public.estate_capture_guarded($1,$2,$3,$4,$5,$6,$7) as id',
      Object.values(rpc[1]))).rows[0].id);
  });
  assert.equal(reply.status,201);
  assert.equal(rpc[0],'https://db.test/rest/v1/rpc/estate_capture_guarded');
  assert.equal(rpc[1].p_tenant,tenant);
  assert.equal(await capture(),reply.body.id);
  assert.notEqual(await capture(other),reply.body.id);
  await assert.rejects(capture(tenant,lead.request_id,'Synthetic changed'),/Request conflict/);
  await assert.rejects(capture(tenant,crypto.randomUUID(),lead.name,false),/Consent required/);
  for (const role of ['anon','authenticated']) {
    await db.exec('set role '+role);
    await assert.rejects(capture(),/permission denied/);
    await assert.rejects(db.query('select * from estate.leads'),/permission denied/);
  }
  await db.exec(`reset role; grant usage on schema estate to authenticated;
    grant select on all tables in schema estate to authenticated; set role authenticated`);
  for (const table of ['leads','tenants','members','outbox'])
    assert.deepEqual((await db.query('select * from estate.'+table)).rows,[]);
  await db.exec('reset role; revoke insert on estate.outbox from service_role; set role service_role');
  await assert.rejects(capture(tenant,crypto.randomUUID()),/permission denied/);
  await db.exec('reset role; grant insert on estate.outbox to service_role; set role service_role');
  for(let i=0;i<2;i++) await capture(tenant,crypto.randomUUID());
  await assert.rejects(capture(tenant,crypto.randomUUID()),/Capture limit/);
  assert.equal(await capture(),reply.body.id);
  await db.close();
  db = new PGlite(dir);
  await db.exec('set role service_role');
  assert.equal(await capture(),reply.body.id);
  for (const table of ['leads','outbox'])
    assert.equal((await db.query('select * from estate.'+table)).rows.length,4);
  await db.exec(`insert into estate.leads(tenant_id,request_id,kind,name,email,consent_at)
    select '${other}',gen_random_uuid(),'buyer','Synthetic','synthetic'||i||'@example.test',now()
    from generate_series(1,59) i`);
  await assert.rejects(capture(other,crypto.randomUUID()),/Capture limit/);
  await db.exec("update estate.leads set created_at=now()-interval '11 minutes'");
  assert.ok(await capture(other,crypto.randomUUID()));
});

test('route refuses disabled intake', async () => {
  const { POST } = await import('../app/api/v2/lead/route.ts');
  const saved = process.env;
  try {
    process.env = { ESTATE_ALLOWED_ORIGIN:origin };
    const response = await POST(request());
    assert.equal(response.status,503);
    assert.deepEqual(await response.json(),{ok:false});
  } finally {
    process.env = saved;
  }
});
