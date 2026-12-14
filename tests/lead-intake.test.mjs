import test from 'node:test';
import assert from 'node:assert/strict';
import {intake} from '../lib/lead-intake.mjs';
const origin='https://example.test',env={origin,enabled:true};
const valid={request_id:'12345678-1234-4123-8123-123456789abc',kind:'buyer',name:'Synthetic',email:'test@example.test',consent:true};
const req=(body=JSON.stringify(valid),o=origin,type='application/json')=>new Request(origin,{method:'POST',headers:{origin:o,'content-type':type},body});
const allow=async()=>true,save=async()=> 'synthetic-id';
test('persists validated inquiry',async()=>assert.deepEqual(await intake(req(),env,save,allow),{status:201,body:{ok:true,id:'synthetic-id'}}));
for(const [label,make,config,guard,status] of [
 ['origin',()=>req(undefined,'https://other.test'),env,allow,403],
 ['media type',()=>req(undefined,origin,'application/jsonx'),env,allow,415],
 ['disabled',()=>req(),{...env,enabled:false},allow,503],
 ['missing abuse guard',()=>req(),env,undefined,503],
 ['oversize',()=>req('x'.repeat(16385)),env,allow,413],
 ['malformed',()=>req('{'),env,allow,400],
 ['consent',()=>req(JSON.stringify({...valid,consent:false})),env,allow,400],
 ['abuse denied',()=>req(),env,async()=>false,429],
 ['abuse failure',()=>req(),env,async()=>{throw Error('secret')},503]
])test(label,async()=>{let calls=0;const result=await intake(make(),config,async()=>{calls++;return 'id'},guard);assert.equal(result.status,status);assert.equal(calls,0);assert.deepEqual(result.body,{ok:false})});
test('database failure sanitized',async()=>assert.deepEqual(await intake(req(),env,async()=>{throw Error('secret')},allow),{status:503,body:{ok:false}}));
