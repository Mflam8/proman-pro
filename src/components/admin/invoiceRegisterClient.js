import { base44 } from '@/api/base44Client';
// The history requires no privileged function. Use the current authenticated
// user's entity access and server-side RLS; never simulate missing records.
async function allPages(entity,query,sort,max){
 let cursor,rows=[],seen=new Set();
 do{
  const p=await entity.filter(query,{sort,limit:100,...(cursor?{cursor}:{})});
  if(!Array.isArray(p?.items))throw new Error('No se pudo verificar que el historial esté completo.');
  rows.push(...p.items);
  if(rows.length>max)throw new Error('El historial supera el límite de esta consulta.');
  if(!p.has_more&&!p.next_cursor)break;
  if(!p.next_cursor||seen.has(p.next_cursor))throw new Error('No se pudo completar el historial.');
  seen.add(p.next_cursor);cursor=p.next_cursor;
 }while(cursor);
 return rows;
}
const unwrap=r=>r?.data?{...r.data,id:r.id,created_date:r.created_date||r.data.created_date}:r;
async function readHistory(){
 const user=await base44.auth.me();
 if(user?.role!=='admin')throw new Error('Solo Gerencia tiene acceso a facturas.');
 const docs=(await allPages(base44.entities.FacturaComercialEmitida,{},'-invoice_date',2000)).map(unwrap);
 const groups=new Map(),seen=new Set(),docIds=new Set();
 for(const d of docs){
  if(!d?.id||!d.inquiry_id||!Number.isSafeInteger(d.total_cents)||d.total_cents<=0||docIds.has(d.inquiry_id))throw new Error('Hay documentos inconsistentes. Revisá el historial.');
  docIds.add(d.inquiry_id);
 }
 const ids=[...docIds];
 for(let i=0;i<ids.length;i+=40){
  const payments=await allPages(base44.entities.Payment,{inquiry_id:{$in:ids.slice(i,i+40)}},'-payment_date',10000);
  for(const raw of payments){
   const p=unwrap(raw);if(!p?.id||seen.has(p.id))continue;
   const amount=p.amount_paid===null||p.amount_paid===undefined||p.amount_paid===''?NaN:Math.round(Number(p.amount_paid)*100);
   if(!Number.isSafeInteger(amount)||amount<0)throw new Error('Existe un pago con monto inválido. Revisá el historial.');
   seen.add(p.id);const list=groups.get(p.inquiry_id)||[];
   list.push({id:p.id,date:p.payment_date,amount,method:p.payment_method||'otro'});groups.set(p.inquiry_id,list);
  }
 }
 return docs.map(d=>{const payments=groups.get(d.inquiry_id)||[];
  return {id:d.id,number:d.invoice_number,workId:d.inquiry_id,client:d.client_name,description:d.description,date:d.invoice_date,due:d.due_date,subtotal:d.tax_known?d.subtotal_cents:null,tax:d.tax_known?d.tax_cents:null,total:d.total_cents,paid:payments.reduce((sum,p)=>sum+p.amount,0),payments:payments.sort((a,b)=>String(b.date).localeCompare(String(a.date))),pdfUri:d.pdf_file_uri,taxKnown:d.tax_known,issuedAt:d.issued_at};
 });
}
export async function invoiceCall(action,params={}){
 try{const response=await base44.functions.invoke('invoiceRegister',{action,...params});const data=response?.data;if(!data||data.error)throw new Error(data?.error||'El servidor no confirmó la respuesta.');return data;}
 catch(e){
  if(action==='list'&&(e?.response?.status===404||e?.status===404)){
   return {rows:await readHistory(),readOnly:true};
  }
  throw new Error(e?.response?.data?.error||e?.message||'No se pudo conectar al registro de facturas.');
 }
}
// Legacy invoices were generated as downloads, not archived. These are
// potential matches from existing jobs, not proof of invoice issuance.
export async function findLegacyWorks(issuedWorkIds=[]){
 const user=await base44.auth.me();
 if(user?.role!=='admin')throw new Error('Solo Gerencia tiene acceso a facturas.');
 const [amountJobs,paidJobs,docsRaw]=await Promise.all([
  allPages(base44.entities.ClientInquiry,{final_amount:{$gt:0}},'-created_date',5000),
  allPages(base44.entities.ClientInquiry,{payment_status:'pagado'},'-created_date',5000),
  allPages(base44.entities.FacturaComercialEmitida,{},'-invoice_date',2000)
 ]);
 const issued=new Set([...issuedWorkIds,...docsRaw.map(r=>unwrap(r)?.inquiry_id)]);
 const unique=new Map([...amountJobs,...paidJobs].map(unwrap).filter(j=>j?.id).map(j=>[j.id,j]));
 const jobs=[...unique.values()].filter(j=>!issued.has(j.id));
 const names=new Map(),payments=new Map(),seen=new Set();
 const customerIds=[...new Set(jobs.map(j=>j.customer_id).filter(Boolean))];
 for(let i=0;i<customerIds.length;i+=40){
  for(const raw of await allPages(base44.entities.Customer,{id:{$in:customerIds.slice(i,i+40)}},'-created_date',5000)){
   const c=unwrap(raw);names.set(c.id,c.full_name);
  }
 }
 const ids=jobs.map(j=>j.id);
 for(let i=0;i<ids.length;i+=40){
  for(const raw of await allPages(base44.entities.Payment,{inquiry_id:{$in:ids.slice(i,i+40)}},'-payment_date',10000)){
   const p=unwrap(raw);if(!p?.id||seen.has(p.id))continue;seen.add(p.id);
   const n=p.amount_paid===null||p.amount_paid===undefined||p.amount_paid===''?NaN:Math.round(Number(p.amount_paid)*100);
   const x=payments.get(p.inquiry_id)||{paid:0,invalid:false,types:new Set()};
   if(!Number.isSafeInteger(n)||n<0)x.invalid=true;else x.paid+=n;
   if(['factura','ccf'].includes(p.documento_emitido))x.types.add(p.documento_emitido);
   payments.set(p.inquiry_id,x);
  }
 }
 return jobs.map(j=>{
  const p=payments.get(j.id)||{paid:0,invalid:false,types:new Set()};
  return {id:j.id,reference:j.id.slice(0,8).toUpperCase(),client:names.get(j.customer_id)||j.client_name||'Cliente por confirmar',description:String(j.service_type||j.work_notes_done||j.message||'Servicio PROMAN').slice(0,160),date:String(j.created_date||'').slice(0,10),total:Number(j.final_amount)>0?Math.round(Number(j.final_amount)*100):null,markedPaid:j.payment_status==='pagado',paymentState:j.payment_status||'sin_dato',paid:p.invalid?null:p.paid,workStatus:j.work_status||j.status||'',documented:j.estado_facturacion==='facturado'||p.types.size>0,cancelled:['cancelado','perdido'].includes(j.status)||j.work_status==='cancelado'};
 });
}
export const money=(cents)=>cents===null||cents===undefined?'No desglosado':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const remaining=r=>Math.max(r.total-r.paid,0);
export function invoiceStatus(r){
 if(r.paid>r.total)return 'Revisar cobros';
 if(r.paid===r.total)return 'Pagada';
 if(r.due<today())return 'Vencida';
 return r.paid>0?'Pago parcial':'Pendiente';
}
export const totals=(rows)=>rows.reduce((a,r)=>({total:a.total+r.total,paid:a.paid+r.paid,pending:a.pending+remaining(r),overdue:a.overdue+(invoiceStatus(r)==='Vencida'?remaining(r):0)}),{total:0,paid:0,pending:0,overdue:0});
const csvCell=value=>{let s=String(value??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
export function downloadReport(rows){
 const heads=['Factura comercial (no DTE)','Cliente','Trabajo','Fecha','Vencimiento','Subtotal USD','IVA USD','Total USD','Cobrado USD','Saldo USD','Estado'];
 const price=v=>v===null||v===undefined?'No desglosado':(v/100).toFixed(2);
 const data=rows.map(r=>[r.number,r.client,r.workId,r.date,r.due,price(r.subtotal),price(r.tax),price(r.total),price(r.paid),price(remaining(r)),invoiceStatus(r)]);
 const url=URL.createObjectURL(new Blob(['\uFEFF'+[heads,...data].map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download='PROMAN-facturas-comerciales-'+today()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export async function openStoredPdf(uri){if(!uri)throw new Error('No existe el archivo original. No se regenerará una copia diferente.');const signed=await base44.integrations.Core.CreateFileSignedUrl({file_uri:uri,expires_in:300});if(!signed?.signed_url)throw new Error('No pudimos abrir el PDF privado.');return signed.signed_url;}
