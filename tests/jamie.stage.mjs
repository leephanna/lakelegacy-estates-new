import test from 'node:test';
import assert from 'node:assert/strict';
import {stage} from './stage-db.mjs';

test('workspace and editor permissions, stale updates, approval and rollback',async t=>{
  const {a,b,member,admin,connect}=await stage(t);
  const anon=await connect('anon');
  const viewer=await connect('authenticated');
  const dashboard=async(db,tenant=a)=>(await db.query('select public.estate_dashboard($1) d',[tenant])).rows[0].d;
  await assert.rejects(dashboard(anon),/permission denied/);
  assert.equal(await dashboard(viewer),null);
  assert.equal(await dashboard(member,b),null);
  const service=await connect('service_role');
  for(const tenant of [a,b])await service.query(
    "select public.estate_capture_guarded($1,gen_random_uuid(),'buyer','Synthetic','test@example.test','',true)",[tenant]);
  const {leads}=await dashboard(member);
  assert.equal(leads.length,1);
  const update=async tenant=>(await member.query(
    "select public.estate_status($1,$2,'reviewed',$3) ok",[tenant,leads[0].id,leads[0].updated_at])).rows[0].ok;
  assert.equal(await update(b),false);
  assert.ok(await update(a));
  assert.equal(await update(a),false);
  const change=async(mode,id=null,current=null,tenant=a)=>(await member.query(
    "select public.estate_revision($1,$2,$3,'Synthetic title','Synthetic summary',$4) id",
    [tenant,mode,id,current])).rows[0].id;
  await assert.rejects(change('draft'),/Editor required/);
  await admin.query('update estate.members set can_edit=true where tenant_id=$1',[a]);
  await assert.rejects(change('draft',null,null,b),/Editor required/);
  const first=await change('draft');
  assert.equal((await dashboard(member)).history[0].active,false);
  await change('approve',first);
  const second=await change('draft');
  await assert.rejects(change('approve',second),/Refresh required/);
  await change('approve',second,first);
  await assert.rejects(change('approve',first,second),/Invalid transition/);
  const restored=await change('restore',first,second);
  const {history}=await dashboard(member);
  assert.equal(history.length,3);
  assert.deepEqual(history.filter(r=>r.active).map(r=>r.id),[restored]);
  assert.equal(history[0].restored_from,first);
  await admin.query('delete from estate.members');
  assert.equal(await dashboard(member),null);
  await assert.rejects(change('draft'),/Editor required/);
});
