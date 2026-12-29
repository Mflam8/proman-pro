import { Actor, ActorError } from 'base44:runtime/actors';
export default class MetaTemplateReviewLock extends Actor {
 static callable=["state","configure","claim","finish"];
 tail=Promise.resolve();
 async handleConnect(conn){conn.reject(4003,"No client access");}
 async handleMessage(conn){conn.reject(4003,"No client access");}
 check(identity){if(identity.type!=="service")throw new ActorError(403,"Service only");}
 queue(fn){const run=this.tail.then(fn);this.tail=run.catch(()=>{});return run;}
 async state(_, {identity}){this.check(identity);return this.queue(async()=>({config:await this.storage.get("config")??null,attempt:await this.storage.get("attempt")??null}));}
 async configure(args,{identity}){this.check(identity);if(args?.templateName!=="confirmacion_visita_demo"||args.trigger!=="visit_scheduled"||args.mode!=="manual")throw new ActorError(400,"Invalid configuration");
 return this.queue(async()=>{const config={templateName:args.templateName,trigger:args.trigger,mode:args.mode,savedAt:new Date().toISOString()};await this.storage.put("config",config);return {config};});}
 async claim(args,{identity}){this.check(identity);if(!["DEMO-001","DEMO-002"].includes(args?.orderId)||typeof args.preview!=="string"||args.preview.length>500)throw new ActorError(400,"Invalid demo");
 return this.queue(async()=>{const old=await this.storage.get("attempt");if(old)return {claimed:false,attempt:old};const config=await this.storage.get("config");if(!config)return {claimed:false,attempt:null};const attempt={state:"processing",orderId:args.orderId,preview:args.preview,createdAt:new Date().toISOString()};await this.storage.put("attempt",attempt);return {claimed:true,attempt};});}
 async finish(args,{identity}){this.check(identity);if(!["accepted","rejected","unknown"].includes(args?.state))throw new ActorError(400,"Invalid status");
 return this.queue(async()=>{const attempt=await this.storage.get("attempt");if(!attempt||attempt.state!=="processing"||attempt.orderId!==args.orderId)return {attempt:attempt??null};
 const finished={...attempt,state:args.state,code:Number(args.code)||null,providerId:typeof args.providerId==="string"?args.providerId.slice(0,180):null,finishedAt:new Date().toISOString()};
 await this.storage.put("attempt",finished);return {attempt:finished};});}
}