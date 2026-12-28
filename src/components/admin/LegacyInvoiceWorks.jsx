import React,{useEffect,useState,useMemo} from 'react';
import { Link } from 'react-router-dom';
import { FileText,Search,RefreshCw,ArrowRight } from 'lucide-react';
import { findLegacyWorks,money } from './invoiceRegisterClient';

const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export default function LegacyInvoiceWorks(){
 const [rows,setRows]=useState(null),[error,setError]=useState(''),[q,setQ]=useState(''),[reload,setReload]=useState(0),[page,setPage]=useState(1),[paidFilter,setPaidFilter]=useState('paid'),[from,setFrom]=useState(''),[to,setTo]=useState(''),[state,setState]=useState('Todos');
 useEffect(()=>{let alive=true;setRows(null);setError('');findLegacyWorks().then(x=>{if(alive)setRows(x)}).catch(e=>{if(alive)setError(e.message)});return()=>{alive=false}},[reload]);
 const filtered=useMemo(()=> (rows||[]).filter(x=>{
  if(paidFilter==='paid'&&!x.markedPaid)return false;
  if(!normal([x.client,x.reference,x.id,x.description].join(' ')).includes(normal(q)))return false;
  if((from||to)&&(!x.date||(from&&x.date<from)||(to&&x.date>to)))return false;
  if(state==='Pagado')return x.markedPaid;
  if(state==='Pago parcial')return x.paymentState==='parcial';
  if(state==='Pendiente de pago')return x.paymentState==='pendiente';
  if(state==='Sin estado de pago')return !['pagado','parcial','pendiente'].includes(x.paymentState);
  if(state==='Sin monto final')return x.total===null;
  if(state==='Documento indicado')return x.documented;
  if(state==='Emisión sin confirmar')return !x.documented&&!x.cancelled;
  if(state==='Trabajo cancelado')return x.cancelled;
  return true;
 }),[rows,q,paidFilter,from,to,state]);
 const shown=filtered.slice(0,page*15);
 return <section className="rounded-2xl bg-card border p-4 sm:p-5 space-y-4">
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-proman-navy">Trabajos anteriores por verificar</h2><p className="text-sm text-muted-foreground">Busca el trabajo relacionado con una factura que hayas generado antes.</p></div><button onClick={()=>setReload(x=>x+1)} className="min-h-11 px-3 border rounded-xl flex gap-2 items-center"><RefreshCw size={17}/> Actualizar</button></div>
  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-950">El sistema anterior generaba PDFs sin archivar la factura. Estos trabajos tienen un monto final guardado o están marcados como pagados, pero eso no prueba que exista una factura. La fecha mostrada es del trabajo; el total no se suma a las facturas registradas.</div>
  <label className="block relative text-sm font-medium">Buscar por cliente, servicio o referencia anterior<Search size={17} className="absolute left-3 top-9 text-muted-foreground"/><input className="min-h-11 w-full border rounded-xl mt-1 px-3 pl-9 text-base" value={q} onChange={e=>{setQ(e.target.value);setPage(1)}} placeholder="Ej. nombre de cliente o número en el PDF"/></label>
  <div className="flex flex-wrap gap-2"><button onClick={()=>{setPaidFilter('paid');setState('Todos');setPage(1)}} className={'rounded-xl min-h-11 px-4 font-medium '+(paidFilter==='paid'?'bg-proman-navy text-white':'border')}>Marcados como pagados{rows?' ('+rows.filter(r=>r.markedPaid).length+')':''}</button><button onClick={()=>{setPaidFilter('all');setState('Todos');setPage(1)}} className={'rounded-xl min-h-11 px-4 font-medium '+(paidFilter==='all'?'bg-proman-navy text-white':'border')}>Todos por verificar</button></div>
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
   <label className="text-sm font-medium">Estado<select className="min-h-11 w-full border rounded-xl mt-1 px-3 text-base bg-background" value={state} onChange={e=>{setState(e.target.value);setPaidFilter('all');setPage(1)}}>{['Todos','Pagado','Pago parcial','Pendiente de pago','Sin estado de pago','Sin monto final','Documento indicado','Emisión sin confirmar','Trabajo cancelado'].map(x=><option key={x}>{x}</option>)}</select></label>
   <label className="text-sm font-medium">Desde (fecha del trabajo)<input type="date" value={from} max={to||undefined} onChange={e=>{setFrom(e.target.value);setPage(1)}} className="min-h-11 w-full border rounded-xl mt-1 px-3 text-base bg-background"/></label>
   <label className="text-sm font-medium">Hasta (fecha del trabajo)<input type="date" value={to} min={from||undefined} onChange={e=>{setTo(e.target.value);setPage(1)}} className="min-h-11 w-full border rounded-xl mt-1 px-3 text-base bg-background"/></label>
  </div><div className="flex justify-end"><button className="text-sm underline text-proman-navy min-h-10" onClick={()=>{setQ('');setPaidFilter('all');setFrom('');setTo('');setState('Todos');setPage(1)}}>Limpiar filtros</button></div>
  {error&&<p role="alert" className="text-red-700">{error}</p>}
  {!rows&&!error&&<p role="status">Consultando trabajos reales de PROMAN…</p>}
  {rows&&<><p className="text-sm font-semibold">{filtered.length} de {rows.length} trabajos sin documento archivado</p>
  {shown.map(r=><article key={r.id} className="border rounded-xl p-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"><div className="min-w-0"><div className="flex flex-wrap gap-2 items-center"><FileText size={17} className="text-proman-navy"/><span className="font-bold text-proman-navy break-words">{r.client}</span><span className="text-xs bg-amber-100 text-amber-900 rounded-full px-2 py-1">{r.cancelled?'Trabajo cancelado':r.documented?'Documento indicado · PDF no archivado':'Emisión sin confirmar'}</span></div><p className="text-sm mt-1 break-words">{r.description}</p>{r.markedPaid&&<p className="text-xs font-medium text-emerald-800 mt-1">Marcado como pagado en el expediente</p>}<p className="text-xs text-muted-foreground mt-1">Ref. anterior: {r.reference} · Trabajo: {r.date||'Sin fecha'}</p><p className="text-sm mt-2">Monto final: <strong>{r.total===null?'Sin monto final':money(r.total)}</strong> · Cobros registrados: <strong>{r.paid===null?'Revisar':money(r.paid)}</strong></p></div><Link className="border rounded-xl min-h-11 px-3 flex items-center justify-center gap-2 text-proman-navy font-medium self-center" to={'/ClientManagement?facturaTrabajo='+encodeURIComponent(r.id)}>Abrir trabajo <ArrowRight size={17}/></Link></article>)}
  {!filtered.length&&<p className="text-sm text-muted-foreground py-4">No se encontraron trabajos para esta búsqueda.</p>}
  {shown.length<filtered.length&&<button onClick={()=>setPage(x=>x+1)} className="w-full border rounded-xl min-h-11 font-medium">Ver más trabajos ({filtered.length-shown.length})</button>}</>}
 </section>
}
