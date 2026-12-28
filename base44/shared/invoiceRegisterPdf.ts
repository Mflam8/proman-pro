import { jsPDF } from 'npm:jspdf@2.5.1';
const money=c=>'$'+(c/100).toFixed(2);
export function renderInvoice(snapshot){
 const p=new jsPDF(),navy=[37,42,92],yellow=[253,200,12];
 p.setFillColor(...navy);p.rect(0,0,210,39,'F');p.setTextColor(255);p.setFontSize(20);p.setFont('helvetica','bold');p.text('PROMAN SERVICES',16,18);
 p.setFontSize(9);p.setFont('helvetica','normal');p.text('S.A. DE C.V.  |  admin@proman.services',16,27);
 p.setFillColor(...yellow);p.rect(145,8,53,23,'F');p.setTextColor(...navy);p.setFontSize(11);p.text('FACTURA COMERCIAL',171.5,17,{align:'center'});p.setFontSize(9);p.text('Registro interno',171.5,24,{align:'center'});
 p.setTextColor(...navy);p.setFontSize(11);p.setFont('helvetica','bold');p.text(snapshot.invoice_number,16,51);
 p.setFont('helvetica','normal');p.setFontSize(10);p.text('No es DTE ni comprobante fiscal.',16,58);
 const fields=[['Cliente',snapshot.client_name],['Trabajo',snapshot.inquiry_id],['Emisión',snapshot.invoice_date],['Vencimiento',snapshot.due_date],['Condición',snapshot.credit_days?'Crédito '+snapshot.credit_days+' días':'Contado']];
 let y=72;
 for(const [name,value] of fields){p.setFont('helvetica','bold');p.text(name,16,y);p.setFont('helvetica','normal');const lines=p.splitTextToSize(String(value),133);p.text(lines,61,y);y+=Math.max(9,lines.length*5+4);}
 const header=()=>{p.setFillColor(...navy);p.rect(16,y,178,10,'F');p.setTextColor(255);p.setFont('helvetica','bold');p.setFontSize(9);p.text('Descripción',20,y+7);p.text('Cant.',126,y+7,{align:'right'});p.text('P. unit.',161,y+7,{align:'right'});p.text('Importe',190,y+7,{align:'right'});y+=15;p.setTextColor(...navy);p.setFont('helvetica','normal');};
 if(y>230){p.addPage();y=20;}header();
 for(const item of snapshot.line_items){
  const lines=p.splitTextToSize(item.description,93);
  let first=true;
  for(const line of lines){
   if(y>258){p.addPage();y=20;header();}
   p.text(String(line),20,y);
   if(first){p.text(String(item.quantity),126,y,{align:'right'});p.text(money(item.unit_price_cents),161,y,{align:'right'});p.text(money(item.amount_cents),190,y,{align:'right'});first=false;}
   y+=5;
  }
  p.setDrawColor(220);p.line(16,y,194,y);y+=5;
 }
 y+=8;if(y>235){p.addPage();y=22;}
 p.setFont('helvetica','normal');if(snapshot.tax_known){p.text('Subtotal',130,y);p.text(money(snapshot.subtotal_cents),194,y,{align:'right'});y+=7;p.text('IVA registrado',130,y);p.text(money(snapshot.tax_cents),194,y,{align:'right'});y+=7;}else{p.text('IVA no desglosado en el trabajo.',16,y);y+=7;}
 p.setFillColor(...yellow);p.rect(122,y,72,14,'F');p.setFont('helvetica','bold');p.setFontSize(12);p.text('TOTAL',127,y+9);p.text(money(snapshot.total_cents),190,y+9,{align:'right'});
 return p.output('arraybuffer');
}
