import React,{useMemo,useState} from "react";
import {Input} from "@/components/ui/input";
import {Badge} from "@/components/ui/badge";
import {MessageCircle,Search} from "lucide-react";

const dateValue=m=>Date.parse(m.timestamp||m.created_date)||0;
const dateLabel=m=>dateValue(m)?new Intl.DateTimeFormat("es-SV",{dateStyle:"medium",timeStyle:"short",timeZone:"America/El_Salvador"}).format(new Date(dateValue(m))):"Sin fecha";
const phoneFor=m=>m.contact_phone||m.phone||m.wa_id||(m.direction==="outbound"?m.to_phone:m.from_phone)||"";
const textFor=m=>m.text||m.texto_mensaje||m.caption||"";
const jobFor=m=>m.trabajo_id||m.job_id;
const isMessage=m=>!["status","reaction","system"].includes(m.event_type)&&!["status","reaction","system"].includes(m.message_type);

export default function ConversationInbox({messages,loading,error}){
 const [q,setQ]=useState(""),[selected,setSelected]=useState(null);
 const groups=useMemo(()=>{
  const map=new Map();
  for(const m of messages.filter(isMessage)){
   // Preserve stored conversation/customer identities; never infer a thread from phone alone.
   const key=m.conversation_id&&m.customer_id?m.customer_id+":"+m.conversation_id:"unlinked:"+m.id;
   const g=map.get(key)||{key,items:[],customerId:m.customer_id,threadId:m.conversation_id};g.items.push(m);map.set(key,g);
  }
  return [...map.values()].map(g=>{
   g.items.sort((a,b)=>dateValue(a)-dateValue(b)||String(a.id).localeCompare(String(b.id)));
   g.latest=g.items.at(-1);g.phone=g.items.map(phoneFor).filter(Boolean).at(-1)||"Teléfono no registrado";
   g.jobs=[...new Set(g.items.map(jobFor).filter(Boolean))];return g;
  }).sort((a,b)=>dateValue(b.latest)-dateValue(a.latest));
 },[messages]);
 const visible=groups.filter(g=>!q.trim()||g.phone.toLowerCase().includes(q.trim().toLowerCase())||g.items.some(m=>textFor(m).toLowerCase().includes(q.trim().toLowerCase())));
 const active=visible.find(g=>g.key===selected);
 return <section className="space-y-3">
 <div><h2 className="font-semibold text-lg">Conversaciones por cliente</h2><p className="text-sm text-muted-foreground">Historial de solo lectura: mensajes agrupados por hilo guardado, sin mezclar reacciones ni estados técnicos.</p><p className="text-xs text-muted-foreground mt-1">Vista de los últimos {messages.length} registros cargados; puede haber mensajes anteriores. Hora de El Salvador.</p></div>
 {error&&<p role="alert" className="text-sm text-destructive">No se pudo actualizar el historial.</p>}
 <div className="grid md:grid-cols-[minmax(250px,1fr)_minmax(0,2fr)] border rounded-xl overflow-hidden bg-card">
 <div className="border-b md:border-b-0 md:border-r min-w-0">
  <div className="p-3 relative"><Search className="absolute top-5 left-5 w-4 h-4 text-muted-foreground"/><Input className="pl-8" value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar teléfono o conversación"/></div>
  <div className="max-h-[550px] overflow-auto divide-y">
   {visible.map(g=><button key={g.key} type="button" onClick={()=>setSelected(g.key)} aria-pressed={active?.key===g.key} className={active?.key===g.key?"block w-full text-left p-3 bg-primary/10":"block w-full text-left p-3 hover:bg-muted/50"}><div className="flex items-center justify-between gap-2"><span className="font-semibold text-sm truncate">{g.phone}</span><Badge variant="outline">{g.items.length}</Badge></div><div className="text-xs text-muted-foreground mt-1">{dateLabel(g.latest)} · {g.jobs.length?g.jobs.length+" trabajo(s) vinculado(s)":g.threadId?"Sin trabajo vinculado":"Sin hilo vinculado"}</div><p className="text-sm truncate mt-1">{textFor(g.latest)||"["+String(g.latest.message_type||"Mensaje")+"]"}</p></button>)}
   {!visible.length&&<p className="p-4 text-sm text-muted-foreground">{loading?"Cargando…":"No hay conversaciones en los registros visibles."}</p>}
  </div>
 </div>
 <div className="min-w-0">
 {active?<><div className="p-3 border-b"><h3 className="font-semibold">{active.phone}</h3><p className="text-xs text-muted-foreground">Hilo {active.threadId?active.threadId.slice(-8):"sin vínculo"} · {active.items.length} mensajes visibles</p>{active.jobs.length>0&&<div className="flex flex-wrap gap-1 mt-2">{active.jobs.map(id=><Badge key={id} variant="outline">Trabajo · {String(id).slice(-8)}</Badge>)}</div>}</div><div className="p-4 space-y-3 overflow-auto max-h-[550px] bg-muted/20">{active.items.map(m=><div key={m.id} className={m.direction==="outbound"?"flex justify-end":"flex justify-start"}><div className={m.direction==="outbound"?"max-w-[85%] rounded-xl bg-primary/10 border border-primary/15 p-3":"max-w-[85%] rounded-xl border bg-card p-3"}><p className="text-xs font-semibold text-muted-foreground">{m.direction==="outbound"?"PROMAN":"Cliente"} · {dateLabel(m)}</p><p className="text-sm whitespace-pre-wrap break-words mt-1">{textFor(m)||"["+String(m.message_type||"Mensaje")+"]"}</p>{jobFor(m)&&<p className="text-xs text-muted-foreground mt-1">Trabajo · {String(jobFor(m)).slice(-8)}</p> }</div></div>)}</div></>:<div className="min-h-[300px] flex flex-col items-center justify-center text-muted-foreground gap-2 p-4"><MessageCircle className="w-9 h-9"/><p className="text-sm text-center">Elegí una conversación para ver su historial en orden cronológico.</p></div>}
 </div></div>
 </section>;
}