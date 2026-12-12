import test from 'node:test';import assert from 'node:assert/strict';import {onRequestGet} from '../functions/api/accountability.js';
const req=(token,id='TEST-1')=>new Request('https://example.invalid/api/accountability?incident='+id,{headers:token?{'Cf-Access-Jwt-Assertion':token}:{}});
test('disabled or absent token never calls bound service',async()=>{
 const env={ACCOUNTABILITY:{fetch(){throw Error('must not call')}}};
 assert.equal((await onRequestGet({request:req('x'),env})).status,404);
 env.ACCOUNTABILITY_ENABLED='true';
 assert.equal((await onRequestGet({request:req(),env})).status,403);
});
test('bound Worker receives exact normalized incident and signed assertion; rejects bad IDs',async()=>{
 const env={ACCOUNTABILITY_ENABLED:'true',ACCOUNTABILITY:{fetch:async(url,options)=>{assert.equal(url,'https://internal.invalid/api/command-summary/TEST-1');assert.equal(options.headers['Cf-Access-Jwt-Assertion'],'fixture');return Response.json({ready:true,session:null})}}};
 assert.equal((await onRequestGet({request:req('fixture','test-1'),env})).status,200);
 assert.equal((await onRequestGet({request:req('fixture','X%2FY'),env})).status,400);
});


test('explicit public bridge fetches only the fixed department origin and labels source',async()=>{
 const old=globalThis.fetch;
 try{
  let calls=0;
  globalThis.fetch=async(url,options)=>{calls++;assert.equal(url,'https://accountability.washingtontwpfire.org/api/command-summary/TEST-1');assert.equal(options.method,'GET');assert.equal(options.redirect,'error');return Response.json({ready:true,sourceTrust:'public-unverified',session:null})};
  const env={ACCOUNTABILITY_PUBLIC_READ:'true'};
  assert.equal((await onRequestGet({request:req(),env})).status,404);
  env.ACCOUNTABILITY_ENABLED='true';
  assert.equal((await onRequestGet({request:req(undefined,'X%2FY'),env})).status,400);assert.equal(calls,0);
  const r=await onRequestGet({request:req(),env});assert.equal(r.status,200);assert.equal((await r.json()).sourceTrust,'public-unverified');assert.equal(calls,1);
  globalThis.fetch=async()=>Response.json({ready:true,session:null});
  assert.equal((await onRequestGet({request:req(),env})).status,503);
 }finally{globalThis.fetch=old}
});
