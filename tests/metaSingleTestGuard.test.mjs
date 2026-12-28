import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){if(s==='base44:runtime/actors')return{url:'data:text/javascript,'+encodeURIComponent('export class Actor {} export class ActorError extends Error {constructor(status,message){super(message);this.status=status}}'),shortCircuit:true};return next(s,c);}});
const {default:Guard}=await import('../base44/actors/MetaSingleTestGuard/entry.ts');
const service={identity:{type:'service'}};
function model(data=new Map()){const g=new Guard();g.storage={get:async k=>data.get(k),put:async(k,v)=>{await new Promise(r=>setTimeout(r,2));data.set(k,v);}};return{g,data};}
test('only service can reserve',async()=>{const{g}=model();await assert.rejects(g.reserve({},{identity:{type:'authenticated'}}),{status:403});});
test('concurrent requests reserve exactly once',async()=>{const{g}=model();const all=await Promise.all(Array.from({length:8},()=>g.reserve({},service)));assert.equal(all.filter(r=>r.reserved).length,1);});
test('reservation survives restart and rejection never retries',async()=>{const{g,data}=model();await g.reserve({},service);await g.finish({state:'rejected'},service);const r=await model(data).g.reserve({},service);assert.deepEqual(r,{reserved:false,state:'rejected'});});
test('unknown delivery never retries',async()=>{const{g,data}=model();await g.reserve({},service);await g.finish({state:'unknown'},service);assert.equal((await model(data).g.reserve({},service)).reserved,false);});
