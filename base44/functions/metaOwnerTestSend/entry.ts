import { secrets } from "base44:runtime";
import { createClientFromRequest } from "npm:@base44/sdk@0.8.62";

const PHONE_ID="893160470538443";
const RECIPIENT="50372000396";
const OWNER_EMAIL="mayaflamenco89@gmail.com";
const EXPIRY=Date.parse("2026-12-29T21:00:00Z");
const out=(data,status=200)=>Response.json(data,{status,headers:{"cache-control":"no-store"}});

export default async function(req){
  if(req.method!=="POST")return out({error:"Method not allowed"},405);
  const base44=createClientFromRequest(req);
  const me=await base44.auth.me().catch(()=>null);
  if(!me)return out({error:"Sign in required"},401);
  if(me.role!=="admin"||String(me.email||"").toLowerCase()!==OWNER_EMAIL)return out({error:"Owner authorization required"},403);
  const body=await req.json().catch(()=>null);
  if(body?.confirm!=="SEND_ONE_TEST")return out({error:"Explicit confirmation required"},400);
  if(Date.now()>EXPIRY)return out({error:"Test authorization expired"},409);
  let token;
  try{token=secrets.get("META_WHATSAPP_TOKEN");}catch{}
  if(typeof token!=="string"||!token.trim())return out({error:"Meta credential unavailable"},503);
  // The durable guard reserves the ONLY authorized send before any POST to Meta.
  const guard=base44.asServiceRole.actors.MetaSingleTestGuard("owner-test-2026-12-28");
  let reservation;
  try{reservation=await guard.reserve({});}catch{return out({error:"Test safety guard unavailable"},503);}
  if(!reservation?.reserved)return out({state:reservation?.state||"already_attempted",duplicate_blocked:true},409);
  let state="unknown",code=null,subcode=null,http_status=null,message_id=null;
  try{
    const response=await fetch("https://graph.facebook.com/v24.0/"+PHONE_ID+"/messages",{
      method:"POST",redirect:"manual",signal:AbortSignal.timeout(10000),
      headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
      body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to:RECIPIENT,type:"text",text:{preview_url:false,body:"Hola, Marion. Prueba Pinky: este mensaje fue enviado directamente desde PROMAN mediante Base44."}})
    });
    http_status=response.status;
    const data=await response.json().catch(()=>null);
    if(response.ok&&typeof data?.messages?.[0]?.id==="string"){state="accepted";message_id=data.messages[0].id;}
    else if(response.status>=400&&response.status<500&&data?.error){state="rejected";code=Number(data.error.code)||null;subcode=Number(data.error.error_subcode)||null;}
  }catch{/* Delivery is uncertain; NEVER retry after a reserved send. */}
  try{await guard.finish({state});}catch{/* The prior reservation remains, preventing a second send. */}
  console.info("Meta owner-only outbound test",JSON.stringify({state,http_status,code,subcode,provider_message_id:message_id}));
  return out({state,http_status,code,subcode});
}
