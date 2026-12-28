export function unwrap(record){if(!record)return null;return record.data?{...record.data,id:record.id,created_date:record.created_date}:record;}
export const todaySV=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function asCents(v){if(v===null||v===undefined||v==='')return null;const n=Number(v);const c=Math.round(n*100);return Number.isFinite(n)&&Number.isSafeInteger(c)?c:null;}
export function validDate(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(new Date(value+'T12:00:00Z').getTime())&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
export function shiftDate(date,days){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function validateTerms(date,days){if(!validDate(date)||date>todaySV()||![0,15,30,60].includes(days))throw new Error('Fecha o condición de pago inválida.');}
export function makeSnapshot(inquiryRaw,customerRaw,date,days,rawItems=[]){
 validateTerms(date,days);
 const i=unwrap(inquiryRaw),c=unwrap(customerRaw);
 if(!i||!i.id)throw new Error('Trabajo no encontrado.');
 if(['cancelado','perdido'].includes(i.status)||i.work_status==='cancelado')throw new Error('El trabajo está cancelado o perdido.');
 const clientName=String(c?.full_name||i.client_name||'').trim();
 if(!clientName)throw new Error('Completá el nombre del cliente en el trabajo original.');
 const total=asCents(i.final_amount);
 if(total===null||total<=0||total>100000000)throw new Error('Guardá primero el monto final del trabajo. Una cotización no es una factura.');
 const sub=asCents(i.subtotal_amount),tax=asCents(i.tax_amount);
 const taxKnown=sub!==null&&tax!==null&&sub>=0&&tax>=0&&sub+tax===total;
 const description=String(i.service_type||i.work_notes_done||i.message||'Servicio PROMAN').trim().slice(0,1000);
 const items=rawItems.map(unwrap).filter(x=>['servicio','mano_de_obra'].includes(x.tipo_item));
 const selected=items.filter(x=>x.opcion_seleccionada===true);
 const options=new Set(items.map(x=>x.opcion_numero||1));
 if(!selected.length&&options.size>1)throw new Error('Hay varias opciones de cotización. Seleccioná la aprobada en el trabajo antes de emitir.');
 const billed=(selected.length?selected:items).slice().sort((a,b)=>Number(a.opcion_numero||1)-Number(b.opcion_numero||1)||Number(a.orden||0)-Number(b.orden||0)||String(a.id).localeCompare(String(b.id)));
 if(billed.length>50)throw new Error('Hay demasiados renglones para emitir en esta versión. Revisá el trabajo.');
 const line_items=billed.length?billed.map(x=>{
   const quantity=Number(x.cantidad),price=asCents(x.precio_unitario);
   const amount=asCents(x.monto_total_item);
   const expected=price===null||!Number.isFinite(quantity)?null:Math.round(price*quantity);
   if(quantity<=0||expected===null||!Number.isSafeInteger(expected)||(amount!==null&&amount!==expected))throw new Error('Un renglón tiene un monto inconsistente. Corregilo en el trabajo.');
   const d=[x.descripcion,x.descripcion_detallada].filter(Boolean).join('\n').trim();
   if(!d||d.length>2000)throw new Error('Un concepto no tiene descripción válida. Corregilo en el trabajo.');
   return {description:d,quantity,unit_price_cents:price,amount_cents:amount??expected};
 }):[{description,quantity:1,unit_price_cents:taxKnown?sub:total,amount_cents:taxKnown?sub:total}];
 const sum=line_items.reduce((a,x)=>a+x.amount_cents,0);
 if(sum!==total&&(!taxKnown||sum!==sub))throw new Error('Los renglones no coinciden con el monto final. Revisá la cotización y el total del trabajo.');
 return {line_items,inquiry_id:i.id,customer_id:String(i.customer_id||''),invoice_number:'FC-'+i.id.toUpperCase(),client_name:clientName.slice(0,240),description,invoice_date:date,due_date:shiftDate(date,days),credit_days:days,tax_known:taxKnown,...(taxKnown?{subtotal_cents:sub,tax_cents:tax}:{}),total_cents:total,document_type:'factura_comercial_interna'};
}
export async function sha256(value){const bytes=typeof value==='string'?new TextEncoder().encode(value):value;const hash=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');}
export async function snapshotHash(s){return sha256(JSON.stringify(s));}
export function reportRows(invoices,payments){
 const groups=new Map(),seen=new Set();
 for(const raw of payments){const p=unwrap(raw);if(!p?.id||seen.has(p.id))continue;seen.add(p.id);const x=asCents(p.amount_paid);if(x===null||x<0)throw new Error('Existe un pago sin monto válido. Revisá el historial antes de calcular.');const list=groups.get(p.inquiry_id)||[];list.push({id:p.id,date:p.payment_date,amount:x,method:p.payment_method||'otro'});groups.set(p.inquiry_id,list);}
 const docs=new Map();for(const raw of invoices){const row=unwrap(raw);if(!row?.inquiry_id||!row.id)throw new Error('Registro de factura incompleto.');if(docs.has(row.inquiry_id))throw new Error('Hay más de una factura por trabajo; revisá la duplicidad antes de exportar.');docs.set(row.inquiry_id,row);}
 return [...docs.values()].map(row=>{const all=groups.get(row.inquiry_id)||[],paid=all.reduce((a,p)=>a+p.amount,0);return {id:row.id,number:row.invoice_number,workId:row.inquiry_id,client:row.client_name,description:row.description,date:row.invoice_date,due:row.due_date,subtotal:row.tax_known?row.subtotal_cents:null,tax:row.tax_known?row.tax_cents:null,total:row.total_cents,paid,payments:all.sort((a,b)=>String(b.date).localeCompare(String(a.date))),pdfUri:row.pdf_file_uri,taxKnown:row.tax_known,issuedAt:row.issued_at};});
}
export async function loadAll(entity,query={},sort='-created_date',max=10000){
 let cursor,results=[],seen=new Set();
 do{const page=await entity.filter(query,{sort,limit:100,...(cursor?{cursor}:{})});if(Array.isArray(page)){if(page.length>=100)throw new Error('El resultado no es paginado; no podemos garantizar que esté completo.');return page;}if(!Array.isArray(page?.items))throw new Error('No pudimos leer todos los registros.');results.push(...page.items);if(results.length>max)throw new Error('Hay demasiados registros; usá un período menor.');if(!page.has_more&&!page.next_cursor)break;const next=page.next_cursor;if(!next||seen.has(next))throw new Error('La consulta quedó incompleta.');seen.add(next);cursor=next;}while(cursor);
 return results;
}
export async function snapshotFromWork(db,id,date,days){const i=await db.ClientInquiry.get(id);const n=unwrap(i);const c=n?.customer_id?await db.Customer.get(n.customer_id):null;const items=await loadAll(db.DetalleFacturaTrabajo,{inquiry_id:id},'orden',100);return makeSnapshot(i,c,date,days,items);}
