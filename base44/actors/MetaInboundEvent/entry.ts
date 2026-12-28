import { Actor, ActorError } from 'base44:runtime/actors';

// Each event has its own room, selected exclusively by the signed webhook.
// No socket clients and no app-user method access.
export default class MetaInboundEvent extends Actor {
  static callable = ['record'];
  tail = Promise.resolve();
  async handleConnect(conn) { conn.reject(4003, 'No client access'); }
  async handleMessage(conn, msg) { conn.reject(4003, 'No client access'); }
  async record(event, {identity}) {
    if (identity.type !== 'service') throw new ActorError(403,'Service only');
    if (!event || !/^[a-f0-9]{64}$/.test(event.event_key) ||
      !['incoming','status','echo'].includes(event.kind) ||
      event.account_id !== '1559594938241932' || event.phone_id !== '893160470538443' ||
      typeof event.provider_message_id !== 'string' || event.data?.id !== event.provider_message_id) {
      throw new ActorError(400,'Invalid event');
    }
    const run = this.tail.then(async () => {
      const done = await this.storage.get('recorded');
      if (done) {
        if (done.key !== event.event_key) throw new ActorError(400,'Event identity mismatch');
        return { recorded: true };
      }
      const records = this.client.asServiceRole.entities.MetaDirectInboundEvent;
      const found = await records.filter({event_key:event.event_key},{limit:1});
      const items = Array.isArray(found) ? found : found?.items;
      if (!Array.isArray(items)) throw new Error('Unexpected storage response');
      if (!items.length) {
        const record = {event_key:event.event_key,kind:event.kind,account_id:event.account_id,phone_id:event.phone_id,
          provider_message_id:event.provider_message_id,data:event.data,received_at:new Date().toISOString()};
        if (event.contact) record.contact=event.contact;
        const created=await records.create(record);
        if (!created?.id) throw new Error('Storage acknowledgement missing');
      }
      await this.storage.put('recorded',{key:event.event_key});
      return {recorded:true};
    });
    this.tail = run.catch(()=>{});
    return run;
  }
}
