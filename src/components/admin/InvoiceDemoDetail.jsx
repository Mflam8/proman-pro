import React,{useState} from 'react';
import { X,Download,CheckCircle,Receipt } from 'lucide-react';
import { money,remaining,invoiceStatus,today,addDemoPayment } from './invoiceDemoModel';
import { downloadDemoPdf } from './invoiceDemoDownloads';
const field='w-full min-h-12 rounded-xl border border-border bg-background px-3 py-2 text-base';
export default function InvoiceDemoDetail({row,onClose,onUpdate}){
 const [value,setValue]=useState(''),[date,setDate]=useState(today()),[method,setMethod]=useState('Transferencia'),[error,setError]=useState('');
 function pay(e){e.preventDefault();try{onUpdate(addDemoPayment(row,value,date,method));setValue('');setError('');}catch(err){setError(err.message)}}
 return <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6" aria-label="Detalle de factura">
  <div className="flex justify-between items-start gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Documento de prueba</p><h2 className="text-2xl font-bold text-proman-navy">{row.id}</h2><p className="font-medium mt-1">{row.client}</p><p className="text-muted-foreground text-sm">{row.workId} · {row.description}</p></div><button className="p-2 border rounded-lg" onClick={onClose} aria-label="Cerrar detalle"><X size={20}/></button></div>
  <div className="grid grid-cols-2 gap-3 text-sm mt-4"><div><p className="text-muted-foreground">Emisión</p><strong>{row.date}</strong></div><div><p className="text-muted-foreground">Vencimiento</p><strong>{row.due}</strong></div><div><p className="text-muted-foreground">Subtotal</p><strong>{money(row.subtotal)}</strong></div><div><p className="text-muted-foreground">IVA</p><strong>{money(row.tax)}</strong></div><div><p className="text-muted-foreground">Total</p><strong>{money(row.total)}</strong></div><div><p className="text-muted-foreground">Estado</p><strong>{invoiceStatus(row)}</strong></div></div>
  <button onClick={()=>downloadDemoPdf(row)} className="mt-5 w-full min-h-11 flex items-center gap-2 justify-center rounded-xl border font-semibold"><Download size={18}/> Descargar PDF de prueba</button>
  <div className="mt-5 rounded-xl bg-muted p-4 flex gap-4 justify-between"><div><p className="text-xs text-muted-foreground uppercase tracking-wide">Cobrado</p><strong>{money(row.paid)}</strong></div><div className="text-right"><p className="text-xs text-muted-foreground uppercase tracking-wide">Saldo pendiente</p><strong className="text-xl text-proman-navy">{money(remaining(row))}</strong></div></div>
  <h3 className="mt-5 flex items-center gap-2 font-semibold"><Receipt size={18}/> Historial de pagos</h3>
  {!row.payments.length?<p className="text-muted-foreground text-sm py-3">Aún no hay pagos de prueba.</p>:<ul className="divide-y my-2">{row.payments.map((p,i)=><li key={i} className="flex gap-3 justify-between py-3 text-sm"><span>{p.date} · {p.method}</span><strong>{money(p.amount)}</strong></li>)}</ul>}
  {remaining(row)>0?<form className="space-y-3 border-t pt-4 mt-3" onSubmit={pay}><h3 className="font-semibold">Registrar un pago de prueba</h3><div className="grid sm:grid-cols-2 gap-3">
     <label className="font-medium text-sm">Monto (USD)<input type="number" min="0.01" step="0.01" max={(remaining(row)/100).toFixed(2)} required className={field+' mt-1'} inputMode="decimal" value={value} onChange={e=>setValue(e.target.value)}/></label>
     <label className="font-medium text-sm">Fecha<input type="date" min={row.date} max={today()} required className={field+' mt-1'} value={date} onChange={e=>setDate(e.target.value)}/></label>
    </div><label className="font-medium text-sm block">Método<select className={field+' mt-1'} value={method} onChange={e=>setMethod(e.target.value)}>{['Transferencia','Efectivo','Tarjeta','Otro'].map(x=><option key={x}>{x}</option>)}</select></label>
    {error&&<p role="alert" className="text-destructive text-sm">{error}</p>}
    <button className="w-full min-h-12 rounded-xl bg-proman-navy text-white font-semibold">Guardar pago (demo)</button>
  </form>:<p className="mt-4 p-3 bg-emerald-50 text-emerald-800 rounded-xl flex items-center gap-2 font-medium"><CheckCircle size={18}/> Factura totalmente pagada.</p>}
 </section>;
}
