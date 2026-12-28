import React,{useState,useMemo} from 'react';
import { Download,Plus,Search,FileText,ShieldCheck,ArrowLeft,Wallet,Clock,AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { seedInvoices,invoiceStatus,totals,money } from '@/components/admin/invoiceDemoModel';
import { downloadDemoCsv } from '@/components/admin/invoiceDemoDownloads';
import InvoiceDemoForm from '@/components/admin/InvoiceDemoForm';
import InvoiceDemoDetail from '@/components/admin/InvoiceDemoDetail';
import InvoiceDemoList from '@/components/admin/InvoiceDemoList';
const field='min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-base';
function Metric({label,amount,icon:Icon}){
 return <div className="rounded-2xl border bg-card p-4 min-w-0"><Icon size={19} className="text-proman-navy mb-2"/><p className="text-sm text-muted-foreground">{label}</p><p className="text-xl sm:text-2xl font-bold tabular-nums break-words text-proman-navy">{money(amount)}</p></div>;
}
function DemoWorkspace(){
 const [rows,setRows]=useState(seedInvoices),[search,setSearch]=useState(''),[status,setStatus]=useState('Todos'),[from,setFrom]=useState(''),[to,setTo]=useState(''),[selected,setSelected]=useState(null),[creating,setCreating]=useState(false),[notice,setNotice]=useState('');
 const shown=useMemo(()=>rows.filter(r=>[r.id,r.client,r.workId,r.description].join(' ').toLowerCase().includes(search.trim().toLowerCase())&&(status==='Todos'||invoiceStatus(r)===status)&&(!from||r.date>=from)&&(!to||r.date<=to)).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)),[rows,search,status,from,to]);
 const sum=totals(shown),detail=rows.find(r=>r.id===selected);
 function add(row){setRows(old=>[...old,row]);setCreating(false);setSelected(row.id);setSearch('');setStatus('Todos');setFrom('');setTo('');setNotice('Factura '+row.id+' guardada en la simulación. Podés abrirla y descargar el PDF.');}
 function update(row){setRows(old=>old.map(r=>r.id===row.id?row:r));setNotice('Pago registrado en la simulación. Saldo actualizado.');}
 return <main className="bg-muted/40 min-h-screen px-4 py-6 sm:px-8 sm:py-8"><div className="max-w-6xl mx-auto space-y-5">
   <Link to="/ClientManagement" className="inline-flex items-center gap-2 text-sm font-medium text-proman-navy"><ArrowLeft size={17}/> Gestión</Link>
   <div className="rounded-2xl p-5 sm:p-8 gradient-navy-yellow text-white flex flex-col sm:flex-row sm:items-center justify-between gap-5"><div><p className="text-proman-yellow font-bold text-xs uppercase tracking-widest mb-2">PROMAN · Finanzas</p><h1 className="text-3xl sm:text-4xl font-bold">Facturas emitidas</h1><p className="mt-2 text-white/90">Encontrá cada documento, revisá los cobros y descargá tus reportes.</p></div><button type="button" onClick={()=>{setCreating(true);setSelected(null);setNotice('')}} className="bg-proman-yellow text-proman-navy w-full sm:w-auto rounded-xl font-bold min-h-12 px-5 flex justify-center items-center gap-2"><Plus size={21}/> Nueva factura</button></div>
   <div className="rounded-xl border border-amber-200 bg-amber-50 text-amber-900 px-4 py-3 flex items-start gap-3 text-sm"><ShieldCheck size={21} className="shrink-0"/><div><strong>Demostración privada, sin datos reales.</strong> Las facturas y los pagos de ejemplo solo viven en esta sesión. No se emite ningún DTE ni se conecta Meta o Hostinger.</div></div>
   {notice&&<div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-emerald-800 text-sm font-medium">{notice}</div>}
   <div aria-label="Totales de facturas filtradas" className="grid grid-cols-2 md:grid-cols-4 gap-3"><Metric label="Facturado" amount={sum.total} icon={FileText}/><Metric label="Cobrado" amount={sum.paid} icon={Wallet}/><Metric label="Por cobrar" amount={sum.pending} icon={Clock}/><Metric label="Saldo vencido" amount={sum.overdue} icon={AlertTriangle}/></div>
   {creating&&<InvoiceDemoForm rows={rows} onClose={()=>setCreating(false)} onSave={add}/>}
   <section className="rounded-2xl bg-card border p-4 sm:p-5 space-y-4"><div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-proman-navy">Historial</h2><p className="text-sm text-muted-foreground">{shown.length} {shown.length===1?'factura':'facturas'} en el filtro · totales de arriba corresponden a esta vista</p></div><button type="button" onClick={()=>downloadDemoCsv(shown)} disabled={!shown.length} className="w-full sm:w-auto min-h-11 px-4 border rounded-xl flex items-center justify-center gap-2 font-medium disabled:opacity-50"><Download size={18}/> Descargar reporte CSV</button></div>
     <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr] gap-3"><label className="relative block text-sm font-medium">Buscar<Search size={17} className="absolute left-3 top-9 text-muted-foreground"/><input value={search} onChange={e=>setSearch(e.target.value)} className={field+' mt-1 pl-9'} placeholder="Cliente, factura o trabajo"/></label><label className="block font-medium text-sm">Estado<select value={status} onChange={e=>setStatus(e.target.value)} className={field+' mt-1'}>{['Todos','Pendiente','Pago parcial','Pagada','Vencida'].map(x=><option key={x}>{x}</option>)}</select></label><label className="block font-medium text-sm">Desde<input type="date" className={field+' mt-1'} value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="block font-medium text-sm">Hasta<input type="date" className={field+' mt-1'} value={to} onChange={e=>setTo(e.target.value)}/></label></div>
     <div className="flex justify-end"><button className="text-sm underline text-proman-navy" onClick={()=>{setSearch('');setStatus('Todos');setFrom('');setTo('')}}>Limpiar filtros</button></div>
     <div className={detail?'grid xl:grid-cols-[1fr_0.85fr] gap-4':'space-y-4'}><InvoiceDemoList rows={shown} selectedId={selected} onSelect={id=>{setSelected(id);setCreating(false);setNotice('')}}/>{detail&&<InvoiceDemoDetail key={detail.id} row={detail} onClose={()=>setSelected(null)} onUpdate={update}/>}</div>
   </section>
 </div></main>;
}
export default function FacturasPreview(){
 const {user,isAuthenticated,navigateToLogin}=useAuth();
 if(!isAuthenticated)return <div className="mx-auto max-w-lg p-8 text-center"><h1 className="text-2xl font-bold text-proman-navy">Vista privada de facturas</h1><p className="mt-3">Iniciá sesión en PROMAN para revisar la demostración.</p><button onClick={navigateToLogin} className="mt-5 bg-proman-navy px-6 py-3 text-white rounded-xl font-medium">Iniciar sesión</button></div>;
 if(user?.role!=='admin'&&user?.employee_type!=='Supervisor')return <div className="mx-auto max-w-lg p-8"><h1 className="font-bold text-xl">Acceso reservado a Gerencia y Supervisión</h1><p className="mt-2">No tenés permiso para abrir esta vista.</p></div>;
 return <DemoWorkspace/>;
}
