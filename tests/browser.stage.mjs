import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {spawn} from 'node:child_process';
import {stage} from './stage-db.mjs';
import {handleLead} from '../lib/lead-server.mjs';

test('Chrome synthetic challenge and seven mobile forms', async t=>{
  const {a,connect}=await stage(t);
  const db=await connect('service_role');
  const site='http://127.0.0.1:34871';
  const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','34871'],
    {env:{...process.env,ESTATE_INTAKE_ENABLED:'false'},windowsHide:true});
  t.after(()=>{server.kill()});
  await new Promise((resolve,reject)=>{
    server.stdout.on('data',s=>{if(/Ready/i.test(String(s)))resolve()});
    server.once('exit',()=>reject(Error('Server exit')));
    setTimeout(()=>reject(Error('Server timeout')),15000).unref();
  });
  const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(6000);
  const origin='https://estate.test';
  const env={ESTATE_ALLOWED_ORIGIN:origin,ESTATE_TENANT_ID:a,ESTATE_INTAKE_ENABLED:'true',
    ESTATE_TURNSTILE_SECRET:'synthetic',ESTATE_SUPABASE_URL:'https://db.test',ESTATE_SUPABASE_SERVICE_KEY:'synthetic'};
  let mode='accept';
  await page.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.hostname==='challenges.cloudflare.com') return route.fulfill({contentType:'application/javascript',
      body:`window.turnstile={ready:f=>f(),render:(el,o)=>{window.widget=o;setTimeout(()=>o.callback('synthetic'),25);return 'id'},remove(){},reset(){},getResponse(){return 'synthetic'}};
      window[new URL(document.currentScript.src).searchParams.get('onload')]?.();`});
    if(url.origin!==site)return route.abort();
    if(request.method()==='GET')return route.continue();
    if(url.pathname!=='/api/v2/lead')return route.abort();
    const req=new Request(origin+url.pathname,{method:'POST',headers:{...request.headers(),origin},body:request.postData()});
    const result=await handleLead(req,env,async(endpoint,options)=>{
      if(String(endpoint).startsWith('https://challenges.cloudflare.com/')){
        if(mode==='outage') throw Error('unavailable');
        return Response.json({success:mode==='accept',hostname:'estate.test',action:'estate_lead'});
      }
      const p=JSON.parse(options.body);
      const r=await db.query('select public.estate_capture_guarded($1,$2,$3,$4,$5,$6,$7) id',
        [p.p_tenant,p.p_request,p.p_kind,p.p_name,p.p_email,p.p_message,p.p_consent]);
      return Response.json(r.rows[0].id);
    });
    await route.fulfill({status:result.status,json:result.body});
  });
  for(const path of ['referral','buyers','sellers','partners','private-match','private-sell','off-market']){
    await page.goto(site+'/'+path);
    await page.waitForFunction(()=>window.widget);
    const form=page.locator('form');
    const submit=form.locator('[type=submit]');
    assert.ok(await submit.isDisabled());
    for(const input of await form.locator('input:visible:not([type=checkbox]),textarea').all()){
      if(await input.getAttribute('name')==='website'||await input.getAttribute('tabindex')==='-1')continue;
      await input.fill(await input.getAttribute('type')==='email'?path+'@example.test':'5550100');
    }
    for(const select of await form.locator('select').all()) await select.selectOption({index:1});
    await form.locator('input[type=checkbox][required]').check();
    const post=async expected=>{
      const response=page.waitForResponse(r=>r.url()===site+'/api/v2/lead');
      await submit.click();
      assert.equal((await response).status(),expected);
    };
    if(path==='referral'){
      await page.evaluate(()=>window.widget['expired-callback']());
      await page.waitForFunction(()=>document.querySelector('button[type=submit]').disabled);
      for(const [scenario,status] of [['reject',429],['outage',503]]){
        mode=scenario;
        await page.evaluate(()=>window.widget.callback('synthetic'));
        await post(status);
        await page.waitForFunction(()=>document.querySelector('button[type=submit]').disabled);
      }
      mode='accept';
      await page.evaluate(()=>window.widget.callback('synthetic'));
    }
    await post(201);
    console.log('Captured',path);
  }
  assert.equal((await db.query('select * from estate.leads')).rowCount,7);
  assert.equal((await db.query('select * from estate.outbox')).rowCount,7);
});
