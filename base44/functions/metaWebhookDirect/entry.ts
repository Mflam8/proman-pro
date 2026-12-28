import { secrets } from "base44:runtime";
import { createClientFromRequest } from "npm:@base44/sdk@0.8.62";
import { receiveMetaWebhook } from "../../shared/metaWebhookReceiver.ts";

let configWarningLogged = false;
export default async function(req) {
  try {
    let appSecret, verifyToken;
    try { appSecret=secrets.get("META_APP_SECRET"); } catch { /* configuration unavailable */ }
    try { verifyToken=secrets.get("META_WEBHOOK_VERIFY_TOKEN"); } catch { /* configuration unavailable */ }
    const appSecretReady=typeof appSecret==='string' && appSecret.trim().length>=32;
    const verifyTokenReady=typeof verifyToken==='string' && verifyToken.trim().length>=32;
    if ((!appSecretReady || !verifyTokenReady) && !configWarningLogged) {
      configWarningLogged=true;
      // Internal configuration diagnostics only. Never log secret values or lengths.
      if (!appSecretReady) console.warn('Meta direct: app credential configuration invalid');
      if (!verifyTokenReady) console.warn('Meta direct: verification credential configuration invalid');
    }
    if (!appSecretReady || !verifyTokenReady) return new Response('Unavailable',{status:503,headers:{'cache-control':'no-store'}});
    return await receiveMetaWebhook(req,{
      appSecret,
      verifyToken,
      accountId:"1559594938241932",
      phoneId:"893160470538443"
    },async events=>{
      const base44=createClientFromRequest(req);
      // Only called after signature and business/phone verification.
      // Batch actor requests; never acknowledge a failed or partial write as success.
      for(let i=0;i<events.length;i+=5){
        const batch=events.slice(i,i+5);
        const results=await Promise.allSettled(batch.map(event=>
          base44.asServiceRole.actors.MetaInboundEvent(event.event_key).record(event)));
        if(results.some(r=>r.status!=="fulfilled" || !r.value?.recorded)) throw new Error("Durable receipt incomplete");
      }
    });
  } catch {
    return new Response("Unavailable",{status:503,headers:{"cache-control":"no-store"}});
  }
}
