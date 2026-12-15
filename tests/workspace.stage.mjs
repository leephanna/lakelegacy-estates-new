import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright-core';

test('mobile workspace sign-in, status, private approval, training and logout',async t=>{
  const origin='https://workspace.synthetic.test';
  const local='http://127.0.0.1:34872';
  const proc=spawn(process.execPath,['--import','./tests/synthetic-auth.mjs','node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','34872'],{
    windowsHide:true,env:{...process.env,ESTATE_WORKSPACE_ENABLED:'true',ESTATE_ALLOWED_ORIGIN:origin,
      ESTATE_SUPABASE_URL:'https://auth.synthetic.test',ESTATE_TENANT_ID:crypto.randomUUID(),
      ESTATE_SUPABASE_PUBLISHABLE_KEY:'synthetic',ESTATE_INTAKE_ENABLED:'false'}});
  t.after(()=>{proc.kill()});
  proc.stderr.on('data',s=>console.log(String(s).slice(0,240)));
  await new Promise((ok,fail)=>{
    proc.stdout.on('data',s=>{if(/Ready/i.test(String(s)))ok()});
    proc.once('exit',()=>fail(Error('Server exit')));
    setTimeout(()=>fail(Error('Server timeout')),15000).unref();
  });
  const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(15000);
  await page.route('**/*',async route=>{
    const req=route.request();
    if(!req.url().startsWith(origin+'/'))return route.abort();
    const headers=await req.allHeaders();
    headers['x-forwarded-host']='workspace.synthetic.test';
    headers['x-forwarded-proto']='https';
    delete headers.host;
    const res=await fetch(local+req.url().slice(origin.length),{method:req.method(),headers,
      body:req.postDataBuffer()||undefined,redirect:'manual'});
    const out=Object.fromEntries(res.headers);
    delete out['content-encoding'];delete out['content-length'];delete out['transfer-encoding'];
    if(out.location)out.location=out.location.replace(local,origin);
    await route.fulfill({status:res.status,headers:out,body:Buffer.from(await res.arrayBuffer())});
  });
  const visible=text=>page.getByText(text,{exact:true}).first().waitFor();
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  assert.equal((await fetch(local+'/hub',{redirect:'manual'})).status,307);
  await page.goto(origin+'/jamie');
  await visible('Sign in');
  await page.getByLabel('Email').fill('test@example.test');
  await page.getByLabel('Password').fill('wrong');
  await click('Sign in');
  await page.getByRole('alert').waitFor(); await page.reload();
  await page.getByLabel('Email').fill('test@example.test');
  await page.getByLabel('Password').fill('synthetic-only');
  await click('Sign in');
  await visible('1 new inquiry');
  const cookie=(await page.context().cookies()).find(c=>c.name==='__Host-estate-session');
  assert.ok(cookie?.secure && cookie.httpOnly);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('summary').first().click();
  await page.locator('select').selectOption('reviewed');
  await click('Save status');
  await visible('No new inquiries');
  await page.locator('summary').last().click();
  await page.getByLabel('Headline').fill('Synthetic headline');
  await page.getByLabel('Introduction').fill('Synthetic introduction');
  await click('Save draft and preview');
  await visible('Draft preview');
  await click('Approve for preview');
  await visible('Approved preview');
  await page.goto(origin+'/hub');
  await page.locator('input[type=checkbox]').first().check();
  await visible('Showing checklist · 1/20');
  await page.goto(origin+'/jamie');
  await click('Sign out');
  await visible('Sign in');
  assert.ok(!(await page.context().cookies()).some(c=>c.name==='__Host-estate-session'));
});
