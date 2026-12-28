import { createClientFromRequest } from 'npm:@base44/sdk@0.8.72';
import { unwrap,loadAll,snapshotFromWork,snapshotHash,reportRows,asCents,validateTerms } from '../../shared/invoiceRegisterModel.js';
const reply=(data,status=200)=>Response.json(data,{status});
function needId(v){if(typeof v!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(v))throw new Error('Identificador inválido.');return v;}
function chunk(a,size){let out=[];for(let i=0;i<a.length;i+=size)out.push(a.slice(i,i+size));return out;}
export default async function(req){
 if(req.method!=='POST')return reply({error:'Método no permitido'},405);
 const base44=createClientFromRequest(req);
 let user;try{user=await base44.auth.me();}catch{return reply({error:'Iniciá sesión.'},401);}
 if(!user||user.role!=='admin')return reply({error:'Solo Gerencia (administrador) tiene acceso a facturas.'},403);
 const s=base44.asServiceRole,db=s.entities;
 let body;try{body=await req.json();}catch{return reply({error:'Solicitud inválida'},400);}
 try{
   if(body.action==='list'){
     const records=await loadAll(db.FacturaComercialEmitida,{},'-invoice_date',2000);
     const ids=[...new Set(records.map(x=>unwrap(x).inquiry_id))];let payments=[];
     for(const batch of chunk(ids,40)){payments.push(...await loadAll(db.Payment,{inquiry_id:{$in:batch}},'-payment_date',10000));}
     return reply({rows:reportRows(records,payments)});
   }
   if(body.action==='works'){
     const works=await loadAll(db.ClientInquiry,{final_amount:{$gt:0}},'-updated_date',2000);
     const all=await loadAll(db.FacturaComercialEmitida,{},'-invoice_date',2000);
     const issued=new Set(all.map(x=>unwrap(x).inquiry_id));
     const candidates=works.map(unwrap).filter(x=>!issued.has(x.id)&&!['cancelado','perdido'].includes(x.status)&&x.work_status!=='cancelado'&&asCents(x.final_amount)>0);
     const ids=[...new Set(candidates.map(x=>x.customer_id).filter(Boolean))];const clients=new Map();
     for(const batch of chunk(ids,45)){for(const raw of await loadAll(db.Customer,{id:{$in:batch}},'-created_date',2000)){const c=unwrap(raw);clients.set(c.id,c.full_name);}}
     return reply({works:candidates.map(i=>({id:i.id,client:clients.get(i.customer_id)||i.client_name||'Cliente pendiente',description:String(i.service_type||i.work_notes_done||i.message||'Servicio PROMAN').slice(0,150),total:asCents(i.final_amount)}))});
   }
   if(body.action==='prepare'){
     const id=needId(body.inquiryId);const date=body.date,days=body.days;validateTerms(date,days);
     const existing=await loadAll(db.FacturaComercialEmitida,{inquiry_id:id},'created_date',10);
     if(existing.length>1)return reply({error:'Hay documentos duplicados; requiere conciliación.'},409);
     if(existing.length===1)return reply({existingId:unwrap(existing[0]).id});
     const snapshot=await snapshotFromWork(db,id,date,days);
     return reply({snapshot,hash:await snapshotHash(snapshot)});
   }
   if(body.action==='issue'){
     const id=needId(body.inquiryId);validateTerms(body.date,body.days);
     if(typeof body.expectedHash!=='string'||! /^[a-f0-9]{64}$/.test(body.expectedHash))return reply({error:'Revisá la factura antes de guardarla.'},400);
     const result=await s.actors.InvoiceRegister('invoice-'+id).issue({inquiryId:id,date:body.date,days:body.days,expectedHash:body.expectedHash,userId:user.id,userEmail:user.email});
     return reply({invoiceId:result.invoice.id,alreadyIssued:result.alreadyIssued});
   }
   return reply({error:'Acción no reconocida.'},400);
 }catch(e){
   // Avoid leaking customer data, tokens, provider error or internal details.
   const raw=String(e?.message||'');
   const publicErrors=['Fecha o condición de pago inválida.','Trabajo no encontrado.','El trabajo está cancelado o perdido.','Completá el nombre del cliente en el trabajo original.','Guardá primero el monto final del trabajo. Una cotización no es una factura.','Hay varias opciones de cotización. Seleccioná la aprobada en el trabajo antes de emitir.','Hay demasiados renglones para emitir en esta versión. Revisá el trabajo.','Un renglón tiene un monto inconsistente. Corregilo en el trabajo.','Un concepto no tiene descripción válida. Corregilo en el trabajo.','Los renglones no coinciden con el monto final. Revisá la cotización y el total del trabajo.','El documento registrado no está disponible. Requiere conciliación; no se creará otro.','Existe un pago sin monto válido. Revisá el historial antes de calcular.','Hay más de una factura por trabajo; revisá la duplicidad antes de exportar.','Registro de factura incompleto.','El resultado no es paginado; no podemos garantizar que esté completo.','No pudimos leer todos los registros.','Hay demasiados registros; usá un período menor.','La consulta quedó incompleta.','Identificador inválido.','Hay documentos duplicados. Requiere conciliación.','El guardado anterior aún no se puede confirmar. Revisá el historial antes de volver a emitir.','El monto o datos del trabajo cambiaron. Volvé a revisar el documento.','No se pudo conservar el PDF privado. No se registró ninguna factura.','No se pudo confirmar el registro. Revisá historial.'];
   const safe=publicErrors.find(v=>raw===v||raw.includes(v));
   console.error('invoice-register action failed',String(body.action||'unknown'),e?.status||e?.name||'error');
   return reply({error:safe||'No se pudo confirmar la operación. Revisá el historial y no vuelvas a emitir hasta verificar.'},safe?409:502);
 }
}
