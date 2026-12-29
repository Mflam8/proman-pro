import { secrets } from "base44:runtime";
import { createClientFromRequest } from "npm:@base44/sdk@0.8.74";
import { ORDERS,TEMPLATE,parameters,preview,validConfig } from "../../shared/metaTemplateDemo.ts";
const PHONE_ID="872867349240088", WABA_ID="774837762225805", RECIPIENT="50372000396";
const GRAPH="https://graph.facebook.com/v27.0/";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"cache-control":"no-store"}});
async function getGraph(path,token){
 const res=await fetch(GRAPH+path,{headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(10000)});
 const data=await res.json().catch(()=>null);if(!res.ok||!data||data.error)return {ok:false,code:Number(data?.error?.code)||null,status:res.status};
 return {ok:true,data};
}
async function validateMeta(token){
 const [template,phones]=await Promise.all([getGraph(TEMPLATE.id+"?fields=name,language,status,components",token),getGraph(WABA_ID+"/phone_numbers?fields=id",token)]);
 if(!template.ok||!phones.ok)return {ready:false,code:template.code??phones.code??null,reason:"access"};
 const t=template.data;
 const body=t.components?.find(c=>c.type==="BODY")?.text;
 const ready=t.name===TEMPLATE.name && t.language===TEMPLATE.language && t.status==="APPROVED" && body===TEMPLATE.body && phones.data.data?.some(p=>String(p.id)===PHONE_ID);
 return {ready:!!ready,status:t.status??"UNKNOWN",reason:ready?null:"template_or_phone_mismatch"};
}
export default async function(req){
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 let phase="auth";
 try{
 const b=createClientFromRequest(req),u=await b.auth.me().catch(()=>null);
 if(!u)return reply({error:"Sign in required"},401);
 if(u.role!=="admin"||String(u.email||"").toLowerCase()!=="mayaflamenco89@gmail.com")return reply({error:"Owner only"},403);
 const input=await req.json().catch(()=>({})); const action=input.action??"load";
 if(!["load","configure","send"].includes(action))return reply({error:"Invalid action"},400);
 phase="secret";
 const token=secrets.get("META_TEST_WHATSAPP_TOKEN");
 if(!token)return reply({error:"Test credential unavailable"},503);
 phase="actor_handle";
 const room=b.asServiceRole.actors.MetaTemplateReviewLock("review-20261229-v1");
 phase="meta_lookup";
 const meta=await validateMeta(token).catch(()=>({ready:false,reason:"network"}));
 phase="actor_state";
 if(action==="load"){const state=await room.state({});return reply({orders:ORDERS.map(o=>({...o,preview:preview(o)})),template:TEMPLATE,meta,...state,recipientSuffix:"0396"});}
 if(!meta.ready)return reply({error:"Meta test template or number unavailable",meta},409);
 if(action==="configure"){
  if(!validConfig(input))return reply({error:"Invalid mapping"},400);
  return reply(await room.configure({templateName:TEMPLATE.name,trigger:TEMPLATE.trigger,mode:TEMPLATE.mode}));
 }
 const order=ORDERS.find(o=>o.id===input.orderId && o.status==="Agendada");
 if(!order||input.confirm!=="SEND_ONE_TEMPLATE_DEMO"||input.preview!==preview(order))return reply({error:"Review and confirm exact demo preview"},400);
 const claim=await room.claim({orderId:order.id,preview:preview(order)});
 if(!claim.claimed)return reply({state:claim.attempt?.state??"not_configured",attempt:claim.attempt,duplicate:true},409);
 let result;
 try{
  const res=await fetch(GRAPH+PHONE_ID+"/messages",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},redirect:"error",signal:AbortSignal.timeout(12000),
 body:JSON.stringify({messaging_product:"whatsapp",to:RECIPIENT,type:"template",template:{name:TEMPLATE.name,language:{code:TEMPLATE.language},components:[{type:"body",parameters:parameters(order)}]}})});
  const d=await res.json().catch(()=>null),id=d?.messages?.[0]?.id;
  result=res.ok&&typeof id==="string"?{state:"accepted",providerId:id}:d?.error?{state:"rejected",code:d.error.code}:{state:"unknown"};
 }catch{result={state:"unknown"};}
 const saved=await room.finish({orderId:order.id,...result});
 return reply({state:result.state,attempt:saved.attempt,recipientSuffix:"0396"});
 }catch(e){console.warn("meta_demo_phase",phase,String(e?.name??"error"),Number(e?.status)||null,String(e?.message??"").replace(/EAA[A-Za-z0-9_-]{15,}/g,"[redacted]").slice(0,240));return reply({error:"No se pudo confirmar la operación. No repita el envío sin consultar el estado.",phase},503);}
}
