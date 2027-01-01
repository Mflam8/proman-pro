import { secrets } from "base44:runtime";
import { createClientFromRequest } from "npm:@base44/sdk@0.8.74";
import { ORDERS,TEMPLATE,parameters,preview,validConfig } from "../../shared/metaTemplateDemo.ts";
const PHONE_ID="872867349240088", WABA_ID="774837762225805", RECIPIENT="50372000396";
const GRAPH="https://graph.facebook.com/v24.0/";
const reply=(body,status=200)=>Response.json(body,{status,headers:{"cache-control":"no-store"}});
async function getGraph(path,token){
 const res=await fetch(GRAPH+path,{headers:{Authorization:"Bearer "+token},redirect:"manual",signal:AbortSignal.timeout(10000)});
 const data=await res.json().catch(()=>null);if(!res.ok||!data||data.error)return {ok:false,code:Number(data?.error?.code)||null,status:res.status};
 return {ok:true,data};
}
async function validateMeta(token){
 const [template,phones]=await Promise.all([getGraph(TEMPLATE.id+"?fields=name,language,status,components",token),getGraph(WABA_ID+"/phone_numbers?fields=id",token)]);
 if(!template.ok||!phones.ok)return {ready:false,code:template.code??phones.code??null,reason:"access"};
 const t=template.data;
 const body=t.components?.find(c=>c.type==="BODY")?.text;
 const ready=t.name===TEMPLATE.name && t.language===TEMPLATE.language && t.status==="APPROVED" && body===TEMPLATE.body && phones.data.data?.some(p=>String(p.id)===PHONE_ID);
 return {ready:!!ready,status:t.status??"UNKNOWN",reason:ready?null:"template_or_phone_mismatch",checks:{name:t.name===TEMPLATE.name,language:t.language===TEMPLATE.language,body:body===TEMPLATE.body,phone:!!phones.data.data?.some(p=>String(p.id)===PHONE_ID)}};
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
 phase="meta_lookup";
 const meta=await validateMeta(token).catch(e=>({ready:false,reason:"network",detail:String(e?.name??"error")+": "+String(e?.message??"").replace(/EAA[A-Za-z0-9_-]{15,}/g,"[redacted]").slice(0,160)}));
 console.info("meta_demo_status", JSON.stringify(meta));
 if(action==="load"){
   // Read-only diagnostic of the exact test credential, never disclose token or raw response.
   const diagnostic=await Promise.allSettled([
    getGraph("debug_token?input_token="+encodeURIComponent(token),token),
    getGraph(PHONE_ID+"?fields=health_status",token)
   ]);
   const dbg=diagnostic[0].status==="fulfilled"?diagnostic[0].value:null;
   const health=diagnostic[1].status==="fulfilled"?diagnostic[1].value:null;
   const tok=dbg?.ok?dbg.data?.data:null;
   const perms=Array.isArray(tok?.scopes)?tok.scopes:null;
   const targets=Array.isArray(tok?.granular_scopes)?tok.granular_scopes.find(s=>s.scope==="whatsapp_business_messaging")?.target_ids:null;
   const sendAccess={debugAvailable:!!tok,valid:tok?.is_valid??null,correctApp:tok?.app_id?String(tok.app_id)==="2466751310385923":null,messagingPermission:perms?perms.includes("whatsapp_business_messaging"):null,managementPermission:perms?perms.includes("whatsapp_business_management"):null,testTarget:Array.isArray(targets)?targets.some(id=>String(id)===WABA_ID||String(id)===PHONE_ID):null,healthStatus:health?.ok?health.data?.health_status?.can_send_message??null:null,healthCode:health?.ok?null:health?.code??null,debugCode:dbg?.ok?null:dbg?.code??null};
   const knownTypes=["PHONE_NUMBER","WABA","BUSINESS","APP","MESSAGE_TEMPLATE"];
   const statusNames=["AVAILABLE","LIMITED","BLOCKED"];
   const cleanText=(v)=>String(v??"").replace(/EAA[A-Za-z0-9_-]{15,}/g,"[redacted]").replace(/https?:\/\/\S+/g,"[enlace]").slice(0,350);
   const blockedEntities=(Array.isArray(health?.data?.health_status?.entities)?health.data.health_status.entities:[]).filter(e=>knownTypes.includes(e.entity_type)&&statusNames.includes(e.can_send_message)).map(e=>({type:e.entity_type,status:e.can_send_message,errors:(Array.isArray(e.errors)?e.errors:[]).slice(0,5).map(x=>({code:Number(x.error_code)||null,description:cleanText(x.error_description),solution:cleanText(x.possible_solution)}))}));
   console.info("meta_demo_send_access",JSON.stringify({...sendAccess,entities:blockedEntities.map(e=>({type:e.type,status:e.status,errorCodes:e.errors.map(x=>x.code)}))}));
   return reply({orders:ORDERS.map(o=>({...o,preview:preview(o)})),template:TEMPLATE,meta:{...meta,sendAccess:{...sendAccess,entities:blockedEntities}},recipientSuffix:"0396"});
 }
 if(!meta.ready)return reply({error:"Meta test template or number unavailable",meta},409);
 if(action==="configure"){
  if(!validConfig(input))return reply({error:"Invalid mapping"},400);
  return reply({config:{templateName:TEMPLATE.name,trigger:TEMPLATE.trigger,mode:TEMPLATE.mode,savedAt:new Date().toISOString()}});
 }
 const order=ORDERS.find(o=>o.id===input.orderId && o.status==="Agendada");
 if(!order||!validConfig(input.config)||input.confirm!=="SEND_ONE_TEMPLATE_DEMO"||input.preview!==preview(order))return reply({error:"Review and confirm exact demo preview"},400);
 phase="health_preflight";
 const preflight=await getGraph(PHONE_ID+"?fields=health_status",token).catch(()=>null);
 const healthStatus=preflight?.ok?preflight.data?.health_status?.can_send_message:null;
 if(healthStatus!=="AVAILABLE"&&healthStatus!=="LIMITED")return reply({state:"blocked",attempt:{state:"blocked",code:null,orderId:order.id,preview:preview(order),createdAt:new Date().toISOString(),finishedAt:new Date().toISOString()},recipientSuffix:"0396"});
 phase="send";
 const createdAt=new Date().toISOString();
 let result;
 try{
  const res=await fetch(GRAPH+PHONE_ID+"/messages",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},redirect:"manual",signal:AbortSignal.timeout(12000),
 body:JSON.stringify({messaging_product:"whatsapp",to:RECIPIENT,type:"template",template:{name:TEMPLATE.name,language:{code:TEMPLATE.language},components:[{type:"body",parameters:parameters(order)}]}})});
  const d=await res.json().catch(()=>null),id=d?.messages?.[0]?.id;
  result=res.ok&&typeof id==="string"?{state:"accepted",providerId:id}:d?.error?{state:"rejected",code:d.error.code}:{state:"unknown"};
 }catch{result={state:"unknown"};}
 return reply({state:result.state,attempt:{...result,orderId:order.id,preview:preview(order),createdAt,finishedAt:new Date().toISOString()},recipientSuffix:"0396"});
 }catch(e){console.warn("meta_demo_phase",phase,String(e?.name??"error"),Number(e?.status)||null,String(e?.message??"").replace(/EAA[A-Za-z0-9_-]{15,}/g,"[redacted]").slice(0,240));return reply({error:"No se pudo confirmar la operación. No repita el envío sin consultar el estado.",phase},503);}
}
