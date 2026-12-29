import { secrets } from "base44:runtime";
import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";

const APP_ID = "2466751310385923";
const WABA_ID = "1559594938241932";
const PHONE_ID = "893160470538443";
const GRAPH = "https://graph.facebook.com/v24.0/";
const reply = (body,status=200) => Response.json(body,{status,headers:{"cache-control":"no-store"}});

async function graphGet(path, token) {
  try {
    const response = await fetch(GRAPH + path,{
      method:"GET",headers:{Authorization:"Bearer "+token},
      signal:AbortSignal.timeout(10000),redirect:"manual"
    });
    const result = await response.json().catch(()=>null);
    if (!response.ok || !result || result.error) {
      return {ok:false,status:response.status,code:Number(result?.error?.code)||null,subcode:Number(result?.error?.error_subcode)||null};
    }
    return {ok:true,result};
  } catch { return {ok:false,status:0,code:null,subcode:null}; }
}

export default async function(req) {
  if (req.method !== "POST") return reply({error:"Method not allowed"},405);
  try {
    const base44=createClientFromRequest(req);
    const user=await base44.auth.me().catch(()=>null);
    if (!user) return reply({error:"Sign in required"},401);
    if (user.role!=="admin") return reply({error:"Admin required"},403);
    const input=await req.json().catch(()=>({}));
    const candidate=input?.credential==="production_candidate";
    if(candidate && String(user.email||"").toLowerCase()!=="mayaflamenco89@gmail.com") return reply({error:"Owner required"},403);
    let token;
    try { token=secrets.get(candidate?"META_PRODUCTION_WHATSAPP_TOKEN":"META_WHATSAPP_TOKEN"); } catch {}
    if (!token || typeof token!=="string") return reply({ok:false,status:"credential_unavailable"},503);

    const [apps,phone,platform]=await Promise.all([
      graphGet(WABA_ID+"/subscribed_apps",token),
      graphGet(PHONE_ID+"?fields=id",token),
      graphGet(PHONE_ID+"?fields=id,platform_type,is_on_biz_app",token)
    ]);
    const platformType=String(platform.result?.platform_type||"unknown");
    const businessApp=typeof platform.result?.is_on_biz_app==="boolean"?platform.result.is_on_biz_app:null;
    const appRows=apps.ok && Array.isArray(apps.result.data)?apps.result.data:null;
    const appIds=appRows?.map(row=>String(row?.whatsapp_business_api_data?.id??row?.id??""))??[];
    const subscribed=appRows===null?null:appIds.includes(APP_ID)?true:apps.result?.paging?.next||appIds.some(id=>!id)?null:false;
    const result={
      ok:apps.ok && phone.ok,
      credential:candidate?"production_candidate":"existing",
      business_access:apps.ok,
      coexistence:{confirmed:platform.ok&&platformType==="CLOUD_API"&&businessApp===true,platform:platformType,business_app:businessApp,error:!platform.ok},
      app_subscribed:subscribed,
      phone_access:phone.ok && String(phone.result?.id)===PHONE_ID,
      subscriptions_error:apps.ok?null:{status:apps.status,code:apps.code,subcode:apps.subcode},
      phone_error:phone.ok?null:{status:phone.status,code:phone.code,subcode:phone.subcode}
    };
    console.info("Meta direct connection check",JSON.stringify(result));
    return reply(result);
  } catch { return reply({ok:false,status:"diagnostic_failed"},503); }
}
