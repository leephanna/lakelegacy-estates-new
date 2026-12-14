import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLead} from '../lib/lead-validation.mjs';
const valid={request_id:'12345678-1234-4123-8123-123456789abc',kind:'buyer',name:' Test Buyer ',email:'TEST@example.com',message:'Synthetic inquiry',consent:true};
test('normalizes valid lead',()=>{assert.equal(validateLead(valid).name,'Test Buyer');assert.equal(validateLead(valid).email,'test@example.com')});
for(const [key,value] of [['consent',false],['request_id','bad'],['kind','unknown'],['name',' '],['email','invalid'],['message','x'.repeat(4001)]]) test('rejects '+key,()=>assert.equal(validateLead({...valid,[key]:value}),null));
test('rejects malformed bodies',()=>{for(const v of [null,[],42,'text']) assert.equal(validateLead(v),null)});
