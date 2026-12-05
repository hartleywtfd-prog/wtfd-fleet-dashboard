import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {onRequestGet}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('../functions/api/command-cad.js',import.meta.url))).toString('base64'));
const request=new Request('https://example.com/api/command-cad?incident=WT123');
test('binding performs scoped lookup without token and strips extra fields',async()=>{
 const r=await onRequestGet({request,env:{COMMAND_CAD_INCIDENT_LOOKUP:'true',COMMAND_CAD:{incidentResources:async id=>{
 assert.equal(id,'WT123');return {incidentLinked:true,health:null,units:[{unit_id:'E41',status_code:'D',presentInLatestSnapshot:true,incident_id:'private'}]};
 }}}});
 assert.equal(r.status,200);assert.deepEqual((await r.json()).units,[{unit_id:'E41',status_code:'D',presentInLatestSnapshot:true,assigned:true}]);
});
test('missing binding fails closed',async()=>{
 assert.equal((await onRequestGet({request,env:{COMMAND_CAD_INCIDENT_LOOKUP:'true'}})).status,502);
});
test('invalid incident rejected before binding call',async()=>{
 assert.equal((await onRequestGet({request:new Request('https://example.com/?incident=a%20b'),env:{}})).status,400);
});