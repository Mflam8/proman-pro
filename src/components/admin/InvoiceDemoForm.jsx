import React,{useState} from 'react';
import { X,FileText } from 'lucide-react';
import { workOptions,today,totalFor,cents,money,prepareInvoice } from './invoiceDemoModel';
const field='w-full min-h-12 rounded-xl border border-border bg-background px-3 py-2 text-base';
export default function InvoiceDemoForm({rows,onClose,onSave}){
 const [workId,setWorkId]=useState(''),[date,setDate]=useState(today()),[term,setTerm]=useState(30),[value,setValue]=useState(''),[tax,setTax]=useState(true),[error,setError]=useState('');
 const available=workOptions.filter(w=>!rows.some(r=>r.workId===w.id)),work=workOptions.find(w=>w.id===workId);
 const subtotal=cents(value),total=Number.isFinite(subtotal)&&subtotal>=0?totalFor(subtotal,tax):0;
 function submit(e){e.preventDefault();try{onSave(prepareInvoice(rows,workId,date,term,value,tax));}catch(err){setError(err.message)}}
 return <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6" aria-labelledby="new-invoice">
  <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Paso 1 de 1</p><h2 id="new-invoice" className="text-xl font-bold text-proman-navy">Generar factura de prueba</h2><p className="text-sm text-muted-foreground mt-1">Seleccioná un trabajo ya registrado. El cliente y el concepto se completan solos.</p></div><button type="button" className="p-2 rounded-lg border" onClick={onClose} aria-label="Cerrar formulario"><X size={20}/></button></div>
  <form onSubmit={submit} className="mt-5 space-y-4">
   <label className="block font-medium">Trabajo <select className={field+' mt-1'} value={workId} onChange={e=>{setWorkId(e.target.value);setValue(available.find(w=>w.id===e.target.value)?.subtotal/100||'');setError('')}} required><option value="">Elegí un trabajo de ejemplo</option>{available.map(w=><option key={w.id} value={w.id}>{w.id} · {w.client}</option>)}</select></label>
   {work&&<div className="rounded-xl bg-muted p-3 text-sm"><strong>{work.client}</strong><p>{work.description}</p></div>}
   <div className="grid gap-4 sm:grid-cols-2">
    <label className="block font-medium">Fecha de emisión<input className={field+' mt-1'} type="date" max={today()} value={date} onChange={e=>setDate(e.target.value)} required/></label>
    <label className="block font-medium">Condición<select className={field+' mt-1'} value={term} onChange={e=>setTerm(Number(e.target.value))}><option value={0}>Contado / vence hoy</option><option value={15}>Crédito a 15 días</option><option value={30}>Crédito a 30 días</option><option value={60}>Crédito a 60 días</option></select></label>
    <label className="block font-medium">Monto sin IVA (USD)<input className={field+' mt-1'} type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" value={value} onChange={e=>setValue(e.target.value)} required/></label>
    <label className="flex items-center gap-3 font-medium self-end min-h-12"><input type="checkbox" className="h-5 w-5" checked={tax} onChange={e=>setTax(e.target.checked)}/> Incluir 13% IVA (ejemplo)</label>
   </div>
   <div className="flex items-center justify-between rounded-xl bg-muted p-4"><span className="font-medium">Total de la factura</span><strong className="text-2xl tabular-nums text-proman-navy">{money(total)}</strong></div>
   {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
   <button type="submit" className="w-full bg-proman-navy text-white rounded-xl min-h-12 font-semibold flex justify-center items-center gap-2"><FileText size={19}/> Generar y guardar (demo)</button>
  </form>
 </section>
}
