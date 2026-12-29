import React,{useMemo,useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {base44} from "@/api/base44Client";
import {Input} from "@/components/ui/input";
import {Button} from "@/components/ui/button";
import {Badge} from "@/components/ui/badge";
import {MessageCircle,Search} from "lucide-react";

const PAGE=50, MESSAGE_PAGE=100;
const dateValue=m=>Date.parse(m.message_timestamp||m.timestamp||m.created_date)||0;
const dateLabel=value=>value&&!isNaN(Date.parse(value))?new Intl.DateTimeFormat("es-SV",{dateStyle:"medium",timeStyle:"short",timeZone:"America/El_Salvador"}).format(new Date(value)):"Sin fecha";
const textFor=m=>m.text||m.texto_mensaje||m.caption||"";
const jobFor=m=>m.trabajo_id||m.job_id;
const isMessage=m=>!["status","reaction","system"].includes(m.event_type)&&!["status","reaction","system"].includes(m.message_type);
const customerLabel=c=>c?.full_name||c?.fiscal_name||c?.normalized_phone||c?.phone||"Cliente sin nombre disponible";

export default function ConversationInbox(){
 const [q,setQ]=useState(""),[page,setPage]=useState(0),[selected,setSelected]=useState(null),[messagePage,setMessagePage]=useState(0);
 const idSearch=/^[a-f0-9]{24}$/i.test(q.trim())?q.trim():"";
 const threads=useQuery({
  queryKey:["inboxThreadsById",page,idSearch],
  queryFn:()=>base44.entities.WhatsappConversation.filter(idSearch?{id:idSearch}:{},"-last_message_at",PAGE+1,idSearch?0:page*PAGE,["id","customer_id","last_message_at","subject","is_open"]),
  refetchInterval:15000
 });
 const rows=(threads.data||[]).slice(0,PAGE);
 const customerIds=[...new Set(rows.map(c=>c.customer_id).filter(Boolean))].sort();
 const customers=useQuery({
  queryKey:["inboxCustomerLabels",customerIds],
  queryFn:()=>base44.entities.Customer.filter({id:{$in:customerIds}},"-created_date",customerIds.length,0,["id","full_name","fiscal_name","phone","normalized_phone"]),
  enabled:customerIds.length>0,
 });
 const customerMap=new Map((customers.data||[]).map(c=>[c.id,c]));
 const visible=rows.filter(t=>idSearch||!q.trim()||[t.id,t.subject,customerLabel(customerMap.get(t.customer_id)),customerMap.get(t.customer_id)?.phone,customerMap.get(t.customer_id)?.normalized_phone].some(v=>String(v||"").toLowerCase().includes(q.trim().toLowerCase())));
 const active=selected&&rows.find(c=>c.id===selected);
 const history=useQuery({
  queryKey:["inboxHistoryExactThread",active?.id,active?.customer_id,messagePage],
  queryFn:()=>base44.entities.BitacoraWhatsApp.filter({conversation_id:active.id,customer_id:active.customer_id},"-timestamp",MESSAGE_PAGE+1,messagePage*MESSAGE_PAGE,["id","conversation_id","customer_id","trabajo_id","job_id","direction","message_type","event_type","timestamp","message_timestamp","created_date","text","texto_mensaje","caption","delivery_status"]),
  enabled:!!(active?.id&&active?.customer_id),
  refetchInterval:15000
 });
 const messages=useMemo(()=>(history.data||[]).slice(0,MESSAGE_PAGE).filter(isMessage).sort((a,b)=>dateValue(a)-dateValue(b)||String(a.id).localeCompare(String(b.id))),[history.data]);
 const jobs=[...new Set(messages.map(jobFor).filter(Boolean))];
 const pick=t=>{setSelected(t.id);setMessagePage(0);};
 return <section className="space-y-3">
 <div><h2 className="font-semibold text-lg">Conversaciones por ID</h2><p className="text-sm text-muted-foreground">Cada hilo conserva su ID original. Abrí uno para consultar sus mensajes, sin mezclar otros hilos del mismo cliente.</p></div>
 {threads.isError&&<p role="alert" className="text-sm text-destructive">No se pudo consultar las conversaciones guardadas.</p>}
 <div className="grid md:grid-cols-[minmax(270px,1fr)_minmax(0,2fr)] border rounded-xl overflow-hidden bg-card">
 <div className="border-b md:border-b-0 md:border-r min-w-0">
  <div className="p-3 space-y-2"><div className="relative"><Search className="absolute top-3 left-2 w-4 h-4 text-muted-foreground"/><Input className="pl-8" value={q} onChange={e=>{setQ(e.target.value);setPage(0);setSelected(null);setMessagePage(0)}} placeholder="ID, nombre o teléfono"/></div><p className="text-xs text-muted-foreground">El ID completo busca en todo el historial; nombre y teléfono filtran esta página.</p></div>
  {customers.isError&&<p className="px-3 text-xs text-muted-foreground">No se pudieron consultar los nombres de clientes. Los IDs siguen disponibles.</p>}
  <div className="max-h-[550px] overflow-auto divide-y">
   {visible.map(t=>{const c=customerMap.get(t.customer_id);return <button key={t.id} type="button" onClick={()=>pick(t)} aria-pressed={active?.id===t.id} className={active?.id===t.id?"block w-full text-left p-3 bg-primary/10":"block w-full text-left p-3 hover:bg-muted/50"}><div className="flex items-center justify-between gap-2"><span className="font-semibold text-sm truncate">{customerLabel(c)}</span><Badge variant="outline">{t.is_open===false?"Cerrado":"Abierto"}</Badge></div><p className="text-xs text-muted-foreground mt-1 break-all">ID: {t.id}</p>{c?.phone&&<p className="text-xs text-muted-foreground">{c.phone}</p>}<p className="text-sm truncate mt-1">{t.subject||"Conversación de WhatsApp"}</p><p className="text-xs text-muted-foreground">{dateLabel(t.last_message_at)}</p></button>})}
   {!visible.length&&<p className="p-4 text-sm text-muted-foreground">{threads.isLoading?"Cargando…":threads.isError?"Historial no disponible.":"No se encontraron hilos en esta página."}</p>}
  </div>
  {!idSearch&&<div className="flex items-center justify-between gap-2 p-2 border-t"><Button variant="outline" size="sm" disabled={!page||threads.isFetching} onClick={()=>{setPage(p=>p-1);setSelected(null);setMessagePage(0)}}>Anterior</Button><span className="text-xs">Página {page+1}</span><Button variant="outline" size="sm" disabled={(threads.data||[]).length<=PAGE||threads.isFetching} onClick={()=>{setPage(p=>p+1);setSelected(null);setMessagePage(0)}}>Siguiente</Button></div>}
 </div>
 <div className="min-w-0">
 {active?<><div className="p-3 border-b"><h3 className="font-semibold">{customerLabel(customerMap.get(active.customer_id))}</h3><p className="text-xs text-muted-foreground break-all">ID de conversación: {active.id}</p><p className="text-xs text-muted-foreground">Mensajes de este hilo · Hora de El Salvador</p>{jobs.length>0&&<div className="flex flex-wrap gap-1 mt-2">{jobs.map(id=><Badge key={id} variant="outline">Trabajo · {String(id).slice(-8)}</Badge>)}</div>}</div><div className="flex items-center justify-between px-3 py-2 border-b gap-2"><Button size="sm" variant="outline" disabled={(history.data||[]).length<=MESSAGE_PAGE||history.isFetching} onClick={()=>setMessagePage(p=>p+1)}>Más antiguos</Button><span className="text-xs text-muted-foreground">Bloque {messagePage+1}</span><Button size="sm" variant="outline" disabled={!messagePage||history.isFetching} onClick={()=>setMessagePage(p=>p-1)}>Más recientes</Button></div>
 <div className="p-4 space-y-3 overflow-auto max-h-[550px] bg-muted/20">{history.isError?<p role="alert" className="text-sm text-destructive">No se pudo cargar este hilo.</p>:history.isLoading?<p className="text-sm">Cargando conversación…</p>:messages.length===0?<p className="text-sm text-muted-foreground">No hay mensajes visibles en este bloque; los eventos técnicos están en Bitácora.</p>:messages.map(m=><div key={m.id} className={m.direction==="outbound"?"flex justify-end":"flex justify-start"}><div className={m.direction==="outbound"?"max-w-[85%] rounded-xl bg-primary/10 border border-primary/15 p-3":"max-w-[85%] rounded-xl border bg-card p-3"}><p className="text-xs font-semibold text-muted-foreground">{m.direction==="outbound"?"PROMAN":"Cliente"} · {dateLabel(m.message_timestamp||m.timestamp||m.created_date)}</p><p className="text-sm whitespace-pre-wrap break-words mt-1">{textFor(m)||"["+String(m.message_type||"Mensaje")+"]"}</p>{jobFor(m)&&<p className="text-xs text-muted-foreground mt-1">Trabajo · {String(jobFor(m)).slice(-8)}</p>}</div></div>)}</div></>:<div className="min-h-[300px] flex flex-col items-center justify-center text-muted-foreground gap-2 p-4"><MessageCircle className="w-9 h-9"/><p className="text-sm text-center">Elegí un ID de conversación para ver su historial.</p></div>}
 </div></div>
 </section>;
}