import test from 'node:test';
import assert from 'node:assert/strict';
import {handleCad as onRequestGet} from '../functions/api/command-cad.js';
const request=new Request('https://example.com/api/command-cad?incident=WT123');
test('verified dispatch uses scoped binding',async()=>{
 const r=await onRequestGet({request,env:{COMMAND_CAD_INCIDENT_LOOKUP:'true',COMMAND_CAD:{incidentResources:async id=>{assert.equal(id,'WT123');return {incidentLinked:true,health:null,units:[{unit_id:'E41',status_code:'D',presentInLatestSnapshot:true,incident_id:'private'}]};}}}},async()=>true);
 assert.equal(r.status,200);assert.deepEqual((await r.json()).units,[{unit_id:'E41',status_code:'D',presentInLatestSnapshot:true,assigned:true}]);
});
test('missing binding fails closed',async()=>assert.equal((await onRequestGet({request,env:{COMMAND_CAD_INCIDENT_LOOKUP:'true'}},async()=>true)).status,502));
test('invalid incident rejected',async()=>assert.equal((await onRequestGet({request:new Request('https://example.com/?incident=a%20b'),env:{}})).status,400));
test('unverified incident and verification outage never invoke private binding',async()=>{
 const original=globalThis.fetch;let calls=0;globalThis.fetch=async()=>Response.json({health:null,units:[]});
 try {for(const verify of [async()=>false,async()=>{throw Error('outage');}]){const r=await onRequestGet({request,env:{COMMAND_CAD_INCIDENT_LOOKUP:'true',COMMAND_CAD:{incidentResources:async()=>{calls++;}}}},verify);assert.equal((await r.json()).incidentLinked,false);}assert.equal(calls,0);}finally{globalThis.fetch=original;}
});

test('general status uses binding and never calls external fetch',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>{throw Error('external fetch forbidden');};
 try {const res=await onRequestGet({request,env:{COMMAND_CAD_INCIDENT_LOOKUP:'true',COMMAND_CAD:{overallResources:async()=>({health:null,incidentLinked:false,units:[{unit_id:'E42',status_code:'AIQ',presentInLatestSnapshot:true,incident_id:'private'}]})}}},async()=>false);assert.equal(res.status,200);const data=await res.json();assert.equal(data.incidentLinked,false);assert.equal(data.units[0].incident_id,undefined);}finally{globalThis.fetch=original;}
});
