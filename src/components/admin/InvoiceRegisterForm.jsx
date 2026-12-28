import React,{useEffect,useState} from 'react';
import { X,FileText,AlertCircle } from 'lucide-react';
import { invoiceCall,money,today } from './invoiceRegisterClient';
const field='w-full min-h-12 rounded-xl border border-border bg-background px-3 py-2 text-base';
export default function InvoiceRegisterForm({initialWork,initialDate,onClose,onSave}){
 const [works,setWorks]=useState([]),[loading,setLoading]=useState(true),[selection,setSelection]=useState(initialWork||''),[date,setDate]=useState(initialDate||today()),[term,setTerm]=useState(30),[search,setSearch]=useState(''),[prepared,setPrepared]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [uncertain,setUncertain]=useState(false);
 useEffect(()=>{let cancelled=false;invoiceCall('works').then(d=>{if(!cancelled)setWorks(d.works||[])}).catch(e=>{if(!cancelled)setError(e.message)}).finally(()=>{if(!cancelled)setLoading(false)});return()=>{cancelled=true;};},[]);
 const selected=works.find(w=>w.id===selection);
 const visible=works.filter(x=>x.id===selection||[x.client,x.description,x.id].join(' ').toLowerCase().includes(search.toLowerCase()));
 async function prepare(e){e.preventDefault();setError('');setBusy(true);try{const d=await invoiceCall('prepare',{inquiryId:selection,date,days:term});if(d.existingId){onSave(d.existingId,true);return;}if(!d.snapshot||!d.hash)throw new Error('No se pudo preparar la factura.');setPrepared(d);}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function issue(){if(!prepared||busy||uncertain)return;setBusy(true);setError('');try{const d=await invoiceCall('issue',{inquiryId:selection,date,days:term,expectedHash:prepared.hash});if(!d.invoiceId)throw new Error('No se pudo confirmar el guardado.');onSave(d.invoiceId,d.alreadyIssued);}catch(e){setError(e.message);setUncertain(true);}finally{setBusy(false)}}
 const snapshot=prepared?.snapshot;
 return <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6" aria-labelledby="new-invoice">
  <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{snapshot?'Paso 2 de 2':'Paso 1 de 2'}</p><h2 id="new-invoice" className="text-xl font-bold text-proman-navy">{snapshot?'Confirmar factura comercial':'Nueva factura comercial'}</h2><p className="text-sm text-muted-foreground mt-1">La factura se genera a partir del monto final guardado en el trabajo.</p></div><button type="button" disabled={busy} className="p-2 rounded-lg border disabled:opacity-50" onClick={onClose} aria-label="Cerrar formulario"><X size={20}/></button></div>
  {error&&<div role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 text-rose-800 p-3 text-sm"><AlertCircle size={17} className="shrink-0"/>{error}{uncertain&&' Cerrá esta ventana y actualizá el historial para verificar antes de reintentar.'}</div>}
  {loading?<p className="py-5">Cargando trabajos...</p>:!snapshot?<form className="mt-5 space-y-4" onSubmit={prepare}>
    <label className="block text-sm font-medium">Buscar trabajo<input className={field+' mt-1'} placeholder="Cliente, servicio o ID de trabajo" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    <label className="block font-medium">Trabajo <select className={field+' mt-1'} value={selection} onChange={e=>setSelection(e.target.value)} required><option value="">Elegí un trabajo con monto final</option>{visible.map(w=><option key={w.id} value={w.id}>{w.client} · {w.description} · {money(w.total)}</option>)}</select></label>
    {!works.length&&<p className="text-sm text-muted-foreground">No hay trabajos disponibles con monto final positivo y sin factura registrada. Completá el monto en Gestión.</p>}
    {selected&&<div className="rounded-xl bg-muted p-4"><strong>{selected.client}</strong><p className="text-sm">{selected.description}</p><p className="text-sm mt-1">Monto final del trabajo: <strong>{money(selected.total)}</strong></p></div>}
    <div className="grid gap-4 sm:grid-cols-2"><label className="block font-medium">Fecha de emisión<input className={field+' mt-1'} type="date" max={today()} value={date} onChange={e=>setDate(e.target.value)} required/></label><label className="block font-medium">Condición<select className={field+' mt-1'} value={term} onChange={e=>setTerm(Number(e.target.value))}><option value={0}>Contado</option><option value={15}>Crédito a 15 días</option><option value={30}>Crédito a 30 días</option><option value={60}>Crédito a 60 días</option></select></label></div>
    <button disabled={busy||!selected} className="w-full bg-proman-navy text-white py-3 rounded-xl min-h-12 font-semibold flex justify-center items-center gap-2 disabled:opacity-50"><FileText size={19}/>{busy?'Preparando…':'Revisar documento'}</button>
  </form>:<div className="mt-5 space-y-4">
    <div className="bg-muted rounded-xl p-4"><p className="font-semibold text-proman-navy break-all">{snapshot.invoice_number}</p><p className="font-semibold mt-2">{snapshot.client_name}</p><p className="text-sm">{snapshot.description}</p><div className="grid sm:grid-cols-2 gap-3 mt-4 text-sm"><p>Emisión: <strong>{snapshot.invoice_date}</strong></p><p>Vence: <strong>{snapshot.due_date}</strong></p>{snapshot.tax_known?<><p>Subtotal: <strong>{money(snapshot.subtotal_cents)}</strong></p><p>IVA: <strong>{money(snapshot.tax_cents)}</strong></p></>:<p className="sm:col-span-2 text-muted-foreground">IVA no desglosado en el trabajo. Se conserva el monto final guardado.</p>}</div><p className="mt-4 text-2xl font-bold text-proman-navy">Total {money(snapshot.total_cents)}</p></div>
    <p className="text-sm text-muted-foreground">Al confirmar se guarda el PDF comercial privado con estos datos. No es DTE, no cobra ni envía mensajes.</p>
    <button disabled={busy||uncertain} onClick={issue} className="w-full bg-proman-navy text-white min-h-12 rounded-xl font-bold disabled:opacity-50">{busy?'Guardando y verificando…':'Confirmar, generar y guardar'}</button>
    {!uncertain&&<button disabled={busy} onClick={()=>setPrepared(null)} className="w-full min-h-11 rounded-xl border font-medium">Volver a revisar</button>}
  </div>}
 </section>;
}
