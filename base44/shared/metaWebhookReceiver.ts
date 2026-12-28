// Isolated, dependency-free WhatsApp Cloud webhook receiver.
// Only accepts trusted Meta signatures, scopes events to the configured business,
// and delegates durable storage to an injected writer. No business actions here.
const LIMIT = 1024 * 1024;
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });
const plain = (s, status = 200) => new Response(s, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
const isRecord = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const equal = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i=0;i<a.length;i++) diff |= a[i] ^ b[i];
  return diff === 0;
};
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
async function authenticated(bytes, signature, appSecret) {
  if (!/^sha256=[a-fA-F0-9]{64}$/.test(signature || '')) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(appSecret), { name:'HMAC', hash:'SHA-256' }, false, ['verify']);
  const expected = Uint8Array.from(signature.slice(7).match(/../g), x => parseInt(x,16));
  return crypto.subtle.verify('HMAC', key, expected, bytes);
}
async function readBounded(req) {
  if (Number(req.headers.get('content-length')) > LIMIT) throw new RangeError('too large');
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  let count = 0;
  const chunks = [];
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      count += value.length;
      if (count > LIMIT) { await reader.cancel(); throw new RangeError('too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(count);
  let i=0;
  for (const chunk of chunks) { bytes.set(chunk,i); i+=chunk.length; }
  return bytes;
}
export async function selectMetaEvents(payload, accountId, phoneId) {
  if (!isRecord(payload) || payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) throw new TypeError('invalid envelope');
  const selected = [];
  for (const entry of payload.entry) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !Array.isArray(entry.changes)) throw new TypeError('invalid entry');
    if (entry.id !== accountId) continue;
    for (const change of entry.changes) {
      if (!isRecord(change) || typeof change.field !== 'string' || !isRecord(change.value)) throw new TypeError('invalid change');
      const val = change.value;
      // Non-message fields may have no phone metadata and are not imported.
      if (!['messages','smb_message_echoes'].includes(change.field)) continue;
      if (val.metadata?.phone_number_id !== phoneId) continue;
      for (const [kind,items] of [
        ['incoming', change.field === 'messages' ? val.messages : null],
        ['status', change.field === 'messages' ? val.statuses : null],
        ['echo', change.field === 'smb_message_echoes' ? val.message_echoes : null]
      ]) {
        if (items == null) continue;
        if (!Array.isArray(items)) throw new TypeError('invalid item list');
        for (const item of items) {
          if (!isRecord(item) || typeof item.id !== 'string' || !item.id || item.id.length > 512) throw new TypeError('invalid event id');
          if (kind === 'status' && (typeof item.status !== 'string' || typeof item.timestamp !== 'string')) throw new TypeError('invalid status');
          // Echo and message records use the same WhatsApp message ID, but retain direction.
          const identity = JSON.stringify([accountId,phoneId,kind,item.id,kind === 'status' ? item.status : '',kind === 'status' ? item.timestamp : '']);
          const key = hex(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(identity))));
          const contact = kind === 'incoming' && Array.isArray(val.contacts)
            ? val.contacts.find(c => c?.wa_id === item.from) : null;
          selected.push({ event_key:key, kind, account_id:accountId, phone_id:phoneId, provider_message_id:item.id, data:item, contact:contact ?? null });
        }
      }
    }
  }
  return [...new Map(selected.map(event => [event.event_key,event])).values()];
}
export async function receiveMetaWebhook(req, config, persist) {
  const {appSecret,verifyToken,accountId,phoneId} = config || {};
  if (![appSecret,verifyToken,accountId,phoneId].every(v=>typeof v==='string' && v.trim()) || appSecret.length < 32 || verifyToken.length < 32) return plain('Unavailable',503);
  if (req.method === 'GET') {
    const query = new URL(req.url).searchParams;
    const mode=query.get('hub.mode'), token=query.get('hub.verify_token'), challenge=query.get('hub.challenge');
    if (mode !== 'subscribe' || !token || challenge == null || !/^[0-9]{1,128}$/.test(challenge) || !equal(enc.encode(token),enc.encode(verifyToken))) return plain('Forbidden',403);
    return plain(challenge);
  }
  if (req.method !== 'POST') return plain('Method not allowed',405);
  let bytes;
  try { bytes=await readBounded(req); } catch (e) { return plain(e instanceof RangeError?'Too large':'Invalid body',e instanceof RangeError?413:400); }
  try {
    if (!(await authenticated(bytes,req.headers.get('x-hub-signature-256'),appSecret))) return plain('Forbidden',403);
  } catch { return plain('Unavailable',503); }
  let events;
  try { events=await selectMetaEvents(JSON.parse(dec.decode(bytes)),accountId,phoneId); }
  catch { return plain('Invalid event',400); }
  try {
    // The writer MUST persist all events durably and deduplicate atomically by event_key.
    // No success acknowledgement before durability. No client-controlled service actions.
    if (events.length) await persist(events);
    return plain('EVENT_RECEIVED');
  } catch { return plain('Retry later',503); }
}
