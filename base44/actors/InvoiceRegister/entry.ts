import { Actor, ActorError } from 'base44:runtime/actors';
import { loadAll,unwrap,snapshotFromWork,snapshotHash,sha256 } from '../../shared/invoiceRegisterModel.js';
import { renderInvoice } from '../../shared/invoiceRegisterPdf.ts';

export default class InvoiceRegister extends Actor {
 static callable=['issue'];
 queue=Promise.resolve();
 async handleConnect(conn){conn.reject(4003,'No websocket access');}
 async handleMessage(){}
 async handleClose(){}
 async issue(input,{identity}){
   if(identity.type!=='service')throw new ActorError(403,'Operación solo del servidor.');
   const job=this.queue.then(()=>this.persist(input));
   this.queue=job.catch(()=>{});
   return job;
 }
 async persist({inquiryId,date,days,expectedHash,userId,userEmail}){
   const db=this.client.asServiceRole.entities,store=db.FacturaComercialEmitida;
   const found=await loadAll(store,{inquiry_id:inquiryId},'created_date',10);
   if(found.length>1)throw new ActorError(409,'Hay documentos duplicados. Requiere conciliación.');
   if(found.length===1)return {invoice:unwrap(found[0]),alreadyIssued:true};
   const state=await this.storage.get('invoice-write');
   if(state?.stage==='issued')throw new ActorError(409,'El documento registrado no está disponible. Requiere conciliación; no se creará otro.');
   if(state?.stage==='creating')throw new ActorError(409,'El guardado anterior aún no se puede confirmar. Revisá el historial antes de volver a emitir.');
   const snapshot=await snapshotFromWork(db,inquiryId,date,days);
   const hash=await snapshotHash(snapshot);
   if(hash!==expectedHash)throw new ActorError(409,'El monto o datos del trabajo cambiaron. Volvé a revisar el documento.');
   const bytes=renderInvoice(snapshot);
   const pdfHash=await sha256(bytes);
   const file=new File([bytes],snapshot.invoice_number+'.pdf',{type:'application/pdf'});
   const uploaded=await this.client.asServiceRole.integrations.Core.UploadPrivateFile({file});
   if(!uploaded?.file_uri)throw new ActorError(502,'No se pudo conservar el PDF privado. No se registró ninguna factura.');
   await this.storage.put('invoice-write',{stage:'creating',hash,at:new Date().toISOString()});
   // If create returns an uncertain failure, keep the marker. Do not retry the write.
   const created=unwrap(await store.create({...snapshot,pdf_file_uri:uploaded.file_uri,pdf_sha256:pdfHash,snapshot_hash:hash,issued_by_id:userId,issued_by_email:userEmail,issued_at:new Date().toISOString()}));
   if(!created?.id)throw new ActorError(502,'No se pudo confirmar el registro. Revisá historial.');
   await this.storage.put('invoice-write',{stage:'issued',id:created.id,hash});
   return {invoice:created,alreadyIssued:false};
 }
}
