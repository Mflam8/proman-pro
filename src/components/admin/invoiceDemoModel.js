export const money = (cents) => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function shiftDate(date, days){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export const cents = (value) => Math.round(Number(value)*100);
export const totalFor = (subtotal,tax) => subtotal+(tax?Math.round(subtotal*13/100):0);
export function invoiceStatus(row,date=today()){
  if(row.paid>=row.total)return 'Pagada';
  if(row.due<date)return 'Vencida';
  return row.paid>0?'Pago parcial':'Pendiente';
}
export const remaining = row=>Math.max(0,row.total-row.paid);
export const workOptions=[
 {id:'OT-DEMO-101',client:'Comercial Ejemplo A',description:'Mantenimiento preventivo',subtotal:30000},
 {id:'OT-DEMO-102',client:'Edificio Ejemplo B',description:'Servicio de plomería',subtotal:8500},
 {id:'OT-DEMO-103',client:'Empresa Ejemplo C',description:'Limpieza de cisterna',subtotal:19000},
 {id:'OT-DEMO-104',client:'Comercial Ejemplo D',description:'Reparación de drenaje',subtotal:25000},
 {id:'OT-DEMO-105',client:'Edificio Ejemplo E',description:'Mantenimiento de instalaciones',subtotal:42000},
];
export function seedInvoices(){
 const d=today();return [
 {id:'DEMO-001',workId:workOptions[0].id,client:workOptions[0].client,description:workOptions[0].description,date:shiftDate(d,-5),due:shiftDate(d,25),subtotal:30000,tax:3900,total:33900,paid:10000,payments:[{date:shiftDate(d,-3),amount:10000,method:'Transferencia'}]},
 {id:'DEMO-002',workId:workOptions[1].id,client:workOptions[1].client,description:workOptions[1].description,date:shiftDate(d,-2),due:shiftDate(d,-2),subtotal:8500,tax:1105,total:9605,paid:9605,payments:[{date:shiftDate(d,-2),amount:9605,method:'Efectivo'}]},
 {id:'DEMO-003',workId:workOptions[2].id,client:workOptions[2].client,description:workOptions[2].description,date:shiftDate(d,-40),due:shiftDate(d,-10),subtotal:19000,tax:2470,total:21470,paid:0,payments:[]},
 ];
}
export function prepareInvoice(rows,workId,date,term,subtotalInput,tax){
 const work=workOptions.find(w=>w.id===workId);
 if(!work||!date||date>today())throw new Error('Elegí un trabajo y una fecha válida.');
 if(rows.some(r=>r.workId===workId))throw new Error('Este trabajo ya tiene una factura de prueba. Abrila en el historial.');
 const subtotal=cents(subtotalInput);
 if(!Number.isSafeInteger(subtotal)||subtotal<=0||subtotal>100000000)throw new Error('Ingresá un monto positivo válido.');
 const total=totalFor(subtotal,tax);
 return {id:'DEMO-'+String(rows.length+1).padStart(3,'0'),workId,client:work.client,description:work.description,date,due:shiftDate(date,term),subtotal,tax:total-subtotal,total,paid:0,payments:[]};
}
export function addDemoPayment(row,value,date,method){
 const amount=cents(value);
 if(!Number.isSafeInteger(amount)||amount<=0||amount>remaining(row))throw new Error('El pago debe ser mayor a cero y no superar el saldo.');
 if(!date||date<row.date||date>today())throw new Error('Elegí una fecha de pago válida.');
 return {...row,paid:row.paid+amount,payments:[...row.payments,{amount,date,method}]};
}
export function totals(rows){return rows.reduce((a,r)=>({total:a.total+r.total,paid:a.paid+r.paid,pending:a.pending+remaining(r),overdue:a.overdue+(invoiceStatus(r)==='Vencida'?remaining(r):0)}),{total:0,paid:0,pending:0,overdue:0});}
