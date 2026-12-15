import Embedded from 'embedded-postgres';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

export async function stage(t) {
  const db = new Embedded({databaseDir:await mkdtemp(resolve('../synthetic-')), port:56000+Math.floor(Math.random()*5000),
    user:'postgres', password:randomUUID(), persistent:false, authMethod:'scram-sha-256',
    postgresFlags:['-h','127.0.0.1'], onLog:()=>{}});
  await db.initialise(); console.log("cluster initialized");
  await db.start(); console.log("started");
  const clients = [];
  t.after(async()=>{ await Promise.all(clients.map(c=>c.end())); if(process.platform==='win32'){
      const {execFileSync} = await import('node:child_process');
      const {rm} = await import('node:fs/promises');
      execFileSync('node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe',
        ['-D',db.options.databaseDir,'-m','fast','-t','6','stop'],{windowsHide:true});
      db.process = undefined;
      await rm(db.options.databaseDir,{recursive:true,force:true,maxRetries:5});
    } else await db.stop(); });
  async function connect(role) {
    const client = db.getPgClient('postgres','127.0.0.1');
    await client.connect();
    clients.push(client);
    if(role) await client.query('set role '+role);
    return client;
  }
  const admin = await connect();
  await admin.query(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    grant usage on schema auth to authenticated;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;`);
  for (const file of (await readdir('supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())
    await admin.query(await readFile('supabase/migrations/'+file,'utf8'));
  const [a,b,user] = Array.from({length:3},()=>randomUUID());
  await admin.query(`insert into estate.tenants values ('${a}','Synthetic A'),('${b}','Synthetic B');
    insert into auth.users values ('${user}'); insert into estate.members values ('${a}','${user}')`);
  const member = await connect('authenticated');
  await member.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
  return {connect,admin,a,b,user,member};
}
