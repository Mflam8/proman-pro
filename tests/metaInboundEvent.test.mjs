import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,next){if(specifier==='base44:runtime/actors') return {url:'data:text/javascript,'+encodeURIComponent('export class Actor {} export class ActorError extends Error {constructor(status,message){super(message);this.status=status}}'),shortCircuit:true};return next(specifier,context);}});
const {default:Actor}=await import('../base44/actors/MetaInboundEvent/entry.ts');
const event={event_key:'a'.repeat(64),kind:'incoming',account_id:'1559594938241932',phone_id:'893160470538443',provider_message_id:'synthetic-test',data:{id:'synthetic-test',text:{body:'synthetic'}}};
function model({rows=[],stored=new Map(),failCreate=false,failMarker=false}={}) {
 const actor=new Actor();
 actor.storage={get:async k=>stored.get(k),put:async(k,v)=>{if(failMarker)throw Error('marker failed');stored.set(k,v);}};
 let creates=0;
 actor.client={asServiceRole:{entities:{MetaDirectInboundEvent:{
  filter:async ({event_key})=>({items:rows.filter(r=>r.event_key===event_key)}),
  create:async data=>{creates++;await new Promise(r=>setTimeout(r,5));if(failCreate)throw Error('storage outage');const row={...data,id:'synthetic-row-'+creates};rows.push(row);return row;}
 }}}};
 return {actor,rows,stored,get creates(){return creates;}};
}
const service={identity:{type:'service'}};
test('only service role accepts events',async()=>{const m=model();for(const type of ['authenticated','anonymous'])await assert.rejects(m.actor.record(event,{identity:{type}}),{status:403});assert.equal(m.creates,0);});
test('rejects unrelated business',async()=>{const m=model();await assert.rejects(m.actor.record({...event,phone_id:'123'},service),{status:400});assert.equal(m.creates,0);});
test('concurrent identical events only create once',async()=>{const m=model();await Promise.all(Array.from({length:8},()=>m.actor.record(event,service)));assert.equal(m.creates,1);assert.equal(m.rows.length,1);});
test('retry after persistence but before marker uses existing record',async()=>{const m=model({failMarker:true});await assert.rejects(m.actor.record(event,service));assert.equal(m.rows.length,1);const retry=model({rows:m.rows,stored:m.stored});assert.deepEqual(await retry.actor.record(event,service),{recorded:true});assert.equal(retry.creates,0);});
test('failed storage is not acknowledged',async()=>{const m=model({failCreate:true});await assert.rejects(m.actor.record(event,service));assert.equal(m.rows.length,0);assert.equal(m.stored.size,0);});
test('socket rejects even authenticated clients',async()=>{let rejected;const m=model();await m.actor.handleConnect({reject:(code)=>{rejected=code;}});assert.equal(rejected,4003);});
