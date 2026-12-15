import test from 'node:test';
import assert from 'node:assert/strict';
import {stage} from './stage-db.mjs';
import {processOne,requeueFailed} from '../lib/outbox.mjs';

test('concurrent capture, authenticated RLS, leases, retries and recovery', async t=>{
  const {connect,admin,a,b,member}=await stage(t);
  const workers=await Promise.all(Array.from({length:8},()=>connect('service_role')));
  const key=crypto.randomUUID();
  const capture=async (db,tenant=a,id=key)=> (await db.query(
    "select public.estate_capture_guarded($1,$2,'buyer','Synthetic','synthetic@example.test','',true) id",
    [tenant,id])).rows[0].id;
  const ids=await Promise.all(workers.map(db=>capture(db)));
  assert.equal(new Set(ids).size,1);
  const second=await capture(workers[0],b);
  assert.notEqual(second,ids[0]);
  assert.deepEqual((await member.query('select id from estate.leads')).rows,[{id:ids[0]}]);
  assert.equal((await member.query('select * from estate.leads where tenant_id=$1',[b])).rowCount,0);
  await assert.rejects(member.query('delete from estate.leads'),/permission denied/);
  const sent=new Set();
  const deliver=async ({idempotencyKey:id})=>{sent.add(id);return true};
  const results=await Promise.all(workers.map(db=>processOne(db,deliver)));
  assert.equal(results.filter(x=>x==='delivered').length,2);
  assert.equal(sent.size,2);
  const burst=await Promise.allSettled(workers.map(db=>capture(db,a,crypto.randomUUID())));
  assert.equal(burst.filter(x=>x.status==='fulfilled').length,2);
  const db=workers[0];
  const expire=()=>admin.query("update estate.outbox set available_at=now()-interval '1 second' where delivered_at is null");
  assert.equal(await processOne(db,async job=>{await deliver(job);throw Error('lost acknowledgement')}),'retry');
  assert.equal(await processOne(db,deliver),'delivered');
  assert.equal(await processOne(db,deliver),'idle');
  await expire();
  assert.equal(await processOne(db,deliver),'delivered');
  assert.equal(sent.size,4);
  await capture(db,b,crypto.randomUUID());
  for(let i=1;i<=5;i++){
    await expire();
    assert.equal(await processOne(db,async()=>false),i===5?'failed':'retry');
  }
  const failed=(await db.query('select id from estate.outbox where failed_at is not null')).rows[0];
  assert.ok(await requeueFailed(db,failed.id));
  assert.equal(await processOne(db,async job=>{
    await expire();
    assert.equal(await processOne(workers[1],deliver),'delivered');
    return true;
  }),'stale');
  assert.equal(await processOne(db,deliver),'idle');
  assert.equal(sent.size,5);
});
