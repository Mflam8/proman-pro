import { secrets } from "base44:runtime";
import { createClientFromRequest } from "npm:@base44/sdk@0.8.62";
import { receiveMetaWebhook } from "../../shared/metaWebhookReceiver.ts";

export default async function(req) {
  try {
    return await receiveMetaWebhook(req,{
      appSecret:secrets.get("META_APP_SECRET"),
      verifyToken:secrets.get("META_WEBHOOK_VERIFY_TOKEN"),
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
