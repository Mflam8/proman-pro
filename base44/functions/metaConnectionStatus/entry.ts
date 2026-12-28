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
    if (response.status>=300 && response.status<400) {
      // Never forward Authorization to a redirected destination.
      const location=response.headers.get("location");
      let destination="unspecified";
      try { destination=new URL(location,GRAPH).hostname==="graph.facebook.com"?"graph_same_host":"other_host"; } catch {}
      return {ok:false,status:response.status,code:null,subcode:null,reason:"redirect_"+destination};
    }
    const result = await response.json().catch(()=>null);
    if (!response.ok || !result || result.error) {
      return {ok:false,status:response.status,code:Number(result?.error?.code)||null,subcode:Number(result?.error?.error_subcode)||null};
    }
    return {ok:true,result};
  } catch (err) {
    const msg=String(err?.message||"").toLowerCase();
    const reason=err?.name==="TimeoutError"||err?.name==="AbortError"||msg.includes("timeout")?"timeout":
      msg.includes("header")||msg.includes("invalid character")?"invalid_request_header":
      msg.includes("redirect")&&(msg.includes("not supported")||msg.includes("unsupported")||msg.includes("not implemented")||msg.includes("only"))?"redirect_mode_unsupported":
      msg.includes("redirect")?"redirect":
      msg.includes("blocked")||msg.includes("denied")||msg.includes("not allowed")||msg.includes("policy")?"network_restricted":
      msg.includes("abortsignal")||msg.includes("not a function")?"runtime_unsupported":
      msg.includes("fetch")||msg.includes("network")||msg.includes("dns")?"network_failure":"unknown";
    // Only a fixed category, never the exception text or credential.
    return {ok:false,status:0,code:null,subcode:null,reason};
  }
}

export default async function(req) {
  if (req.method !== "POST") return reply({error:"Method not allowed"},405);
  try {
    const base44=createClientFromRequest(req);
    const user=await base44.auth.me().catch(()=>null);
    if (!user) return reply({error:"Sign in required"},401);
    if (user.role!=="admin") return reply({error:"Admin required"},403);
    let token;
    try { token=secrets.get("META_WHATSAPP_TOKEN"); } catch {}
    if (!token || typeof token!=="string") return reply({ok:false,status:"credential_unavailable"},503);

    const [apps,phone,route,coexistence]=await Promise.all([
      graphGet(WABA_ID+"/subscribed_apps",token),
      graphGet(PHONE_ID+"?fields=id",token),
      graphGet(PHONE_ID+"?fields=webhook_configuration",token),
      graphGet(PHONE_ID+"?fields=is_on_biz_app,platform_type",token)
    ]);
    const appRows=apps.ok && Array.isArray(apps.result.data)?apps.result.data:null;
    const appIds=appRows?.map(row=>String(row?.whatsapp_business_api_data?.id??row?.id??""))??[];
    const subscribed=appRows===null?null:appIds.includes(APP_ID)?true:apps.result?.paging?.next||appIds.some(id=>!id)?null:false;
    const subscription=appRows?.find(row=>String(row?.whatsapp_business_api_data?.id??row?.id??"")===APP_ID);
    const configuration=route.ok?route.result.webhook_configuration:null;
    const direct="https://proman.services/functions/metaWebhookDirect";
    const old="https://swift-jasmine-107498.hostingersite.com/webhook/proman/meta-whatsapp-events";
    const classify=(value)=>!value?"not_set":value===direct?"base44":value===old?"old_hostinger":"other";
    const wabaOverride=classify(subscription?.override_callback_uri||configuration?.whatsapp_business_account);
    const phoneOverride=configuration?classify(configuration.phone_number):"unknown";
    const appCallback=configuration?classify(configuration.application):"unknown";
    const effective=phoneOverride!=="unknown"&&phoneOverride!=="not_set"?phoneOverride:
      phoneOverride==="unknown"?"unknown":wabaOverride!=="not_set"?wabaOverride:appCallback;
    const rawPlatform=coexistence.ok?coexistence.result?.platform_type:null;
    const platform=["CLOUD_API","ON_PREMISE","NOT_APPLICABLE"].includes(rawPlatform)?rawPlatform:rawPlatform?"other":"unknown";
    const onBizApp=coexistence.ok&&typeof coexistence.result?.is_on_biz_app==="boolean"?coexistence.result.is_on_biz_app:null;
    const result={
      coexistence:{business_app:onBizApp,platform,confirmed:onBizApp===true&&platform==="CLOUD_API",error:coexistence.ok?null:{status:coexistence.status,code:coexistence.code}},
      callback_route:{phone:phoneOverride,account:wabaOverride,application:appCallback,effective},
      ok:apps.ok && phone.ok,
      business_access:apps.ok,
      app_subscribed:subscribed,
      phone_access:phone.ok && String(phone.result?.id)===PHONE_ID,
      subscriptions_error:apps.ok?null:{status:apps.status,code:apps.code,subcode:apps.subcode,reason:apps.reason??null},
      phone_error:phone.ok?null:{status:phone.status,code:phone.code,subcode:phone.subcode,reason:phone.reason??null}
    };
    console.info("Meta direct connection check",JSON.stringify(result));
    return reply(result);
  } catch { return reply({ok:false,status:"diagnostic_failed"},503); }
}
