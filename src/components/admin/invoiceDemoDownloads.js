import { jsPDF } from 'jspdf';
import { money, remaining, invoiceStatus } from './invoiceDemoModel';
export function downloadDemoPdf(row){
 const doc=new jsPDF();
 doc.setFillColor(37,42,92);doc.rect(0,0,210,35,'F');doc.setTextColor(255);doc.setFontSize(21);doc.text('PROMAN SERVICES',18,17);doc.setFontSize(11);doc.text('VISTA DE PRUEBA · NO VALIDEZ FISCAL',18,27);
 doc.setTextColor(37,42,92);doc.setFontSize(20);doc.text('Factura comercial '+row.id,18,49);doc.setFontSize(11);
 [['Cliente',row.client],['Trabajo',row.workId],['Concepto',row.description],['Fecha',row.date],['Vencimiento',row.due],['Subtotal',money(row.subtotal)],['IVA (demo)',money(row.tax)],['TOTAL',money(row.total)]].forEach(([k,v],i)=>{doc.setFont('helvetica','bold');doc.text(k,18,65+i*9);doc.setFont('helvetica','normal');doc.text(String(v),78,65+i*9);});
 doc.setFontSize(10);doc.setTextColor(90);doc.text('Ejemplo generado localmente. No se emitió ni guardó un documento real.',18,155,{maxWidth:174});
 doc.save('PROMAN-PRUEBA-'+row.id+'.pdf');
}
const cell = value=>{let s=String(value??'');if(/^[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
export function downloadDemoCsv(rows){
 const header=['Identificador DEMO','Cliente ficticio','Trabajo','Fecha','Vencimiento','Subtotal USD','IVA USD','Total USD','Pagado USD','Saldo USD','Estado'];
 const data=rows.map(r=>[r.id,r.client,r.workId,r.date,r.due,(r.subtotal/100).toFixed(2),(r.tax/100).toFixed(2),(r.total/100).toFixed(2),(r.paid/100).toFixed(2),(remaining(r)/100).toFixed(2),invoiceStatus(r)]);
 const blob=new Blob(['\uFEFF'+[header,...data].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
 const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='PROMAN-reporte-facturas-DEMO.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
