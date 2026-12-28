import {Actor,ActorError} from "base44:runtime/actors";
export default class MetaSingleTestGuard extends Actor {
  static callable=["reserve","finish"];
  tail=Promise.resolve();
  async handleConnect(conn){conn.reject(4003,"No client access");}
  async handleMessage(conn,msg){conn.reject(4003,"No client access");}
  async reserve(args,{identity}){
    if(identity.type!=="service")throw new ActorError(403,"Service only");
    const next=this.tail.then(async()=>{
      const existing=await this.storage.get("attempt");
      if(existing)return {reserved:false,state:existing.state};
      await this.storage.put("attempt",{state:"reserved",time:new Date().toISOString()});
      return {reserved:true};
    });
    this.tail=next.catch(()=>{});
    return next;
  }
  async finish(args,{identity}){
    if(identity.type!=="service")throw new ActorError(403,"Service only");
    const next=this.tail.then(async()=>{
      const existing=await this.storage.get("attempt");
      if(existing?.state!=="reserved")return {saved:false};
      const state=["accepted","rejected","unknown"].includes(args?.state)?args.state:"unknown";
      await this.storage.put("attempt",{...existing,state,ended_at:new Date().toISOString()});
      return {saved:true};
    });
    this.tail=next.catch(()=>{});
    return next;
  }
}
