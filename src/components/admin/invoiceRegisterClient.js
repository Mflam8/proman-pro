import { base44 } from '@/api/base44Client';
export async function invoiceCall(action,params={}){
 try{const response=await base44.functions.invoke('invoice-register',{action,...params});const data=response?.data;if(!data||data.error)throw new Error(data?.error||'El servidor no confirmó la respuesta.');return data;}
 catch(e){throw new Error(e?.response?.data?.error||e?.message||'No se pudo conectar al registro de facturas.');}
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
