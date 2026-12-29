import React,{useEffect,useState} from "react";
import {base44} from "@/api/base44Client";
import {Button} from "@/components/ui/button";
import {Badge} from "@/components/ui/badge";
import {Send,Loader2,ShieldCheck,ClipboardList,RefreshCw} from "lucide-react";
import MetaDemoOrderPreview from "./MetaDemoOrderPreview";
const call=async (action,payload={})=>(await base44.functions.invoke("metaTemplateReview",{action,...payload})).data;
const messageFor={accepted:"Meta aceptó el mensaje. Verificá la recepción en WhatsApp.",rejected:"Meta rechazó el envío. No volver a intentar automáticamente.",unknown:"Resultado incierto. No se repetirá el envío.",processing:"Envío en proceso o sin confirmación. No repetir."};
export default function MetaOwnerTest(){
 const [allowed,setAllowed]=useState(false),[data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[template,setTemplate]=useState(""),[trigger,setTrigger]=useState(""),[human,setHuman]=useState(false),[selected,setSelected]=useState(""),[confirm,setConfirm]=useState(false);
 const load=async()=>{setBusy(true);setError("");try{const d=await call("load");setData(d);setTemplate(d.config?.templateName||"");setTrigger(d.config?.trigger||"");setHuman(d.config?.mode==="manual");}catch(e){setError("No se pudo consultar el entorno de prueba (HTTP "+(e?.response?.status||"sin respuesta")+"). No se envió nada.");}finally{setBusy(false);}};
 useEffect(()=>{let alive=true;base44.auth.me().then(me=>{if(alive&&me?.role==="admin"&&String(me.email||"").toLowerCase()==="mayaflamenco89@gmail.com"){setAllowed(true);load();}}).catch(()=>{});return()=>{alive=false};},[]);
 if(!allowed)return null;
 const order=data?.orders?.find(o=>o.id===selected),configured=data?.config?.templateName===template&&data?.config?.trigger===trigger&&human;
 async function configure(){setBusy(true);setError("");try{const r=await call("configure",{templateName:template,trigger,mode:human?"manual":""});setData(prev=>({...prev,config:r.config}));setConfirm(false);}catch{setError("No se pudo guardar la configuración. Comprobá la plantilla.");}finally{setBusy(false);}}
 async function send(){if(!confirm||!configured||!order||data?.attempt)return;setBusy(true);setError("");try{const r=await call("send",{orderId:order.id,preview:order.preview,confirm:"SEND_ONE_TEMPLATE_DEMO"});setData(prev=>({...prev,attempt:r.attempt}));}catch{setError("El resultado requiere revisión. No repitas el envío.");try{const d=await call("load");setData(d);}catch{/* fail closed */}setConfirm(false);}finally{setBusy(false);}}
 return <section className="border border-primary/25 rounded-xl p-4 sm:p-5 space-y-4 bg-card" aria-label="Configuración de mensajes WhatsApp">
 <div className="flex flex-wrap gap-2 items-center"><ShieldCheck className="w-5 h-5 text-primary"/><h3 className="font-semibold text-lg">Plantillas y órdenes · WhatsApp</h3><Badge variant="secondary">Entorno de prueba</Badge></div>
 <p className="text-sm text-muted-foreground">Configurá una confirmación desde una orden ficticia. La entrega es real por Meta Cloud API, únicamente al celular terminado en 0396. No se modifica ningún cliente ni trabajo real.</p>
 <div className="flex flex-wrap gap-2 items-center"><Badge variant={data?.meta?.ready?"default":"outline"}>{data?.meta?.ready?"Plantilla aprobada por Meta":"Sin verificar"}</Badge><Button variant="outline" size="sm" onClick={load} disabled={busy}><RefreshCw className="w-4 h-4 mr-2"/>Comprobar conexión de prueba</Button></div>
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 {!data&&busy&&<p className="text-sm">Consultando Meta y registros de demostración…</p>}
 {data&&<><div className="grid sm:grid-cols-2 gap-3 border rounded-lg p-3">
 <div className="space-y-1"><label className="text-sm font-medium" htmlFor="demo-trigger">Evento de la orden</label><select id="demo-trigger" className="w-full border rounded-md p-2 text-sm bg-background" value={trigger} onChange={e=>{setTrigger(e.target.value);setConfirm(false);}}><option value="">Seleccioná el evento</option><option value="visit_scheduled">Visita agendada</option></select></div>
 <div className="space-y-1"><label htmlFor="demo-template" className="text-sm font-medium">Plantilla de Meta</label><select id="demo-template" className="w-full border rounded-md p-2 text-sm bg-background" value={template} onChange={e=>{setTemplate(e.target.value);setConfirm(false);}}><option value="">Seleccioná la plantilla</option><option value={data.template.name}>Confirmación de visita · Español</option></select></div>
 <div className="sm:col-span-2 text-xs text-muted-foreground">Variables: 1 = nombre · 2 = orden · 3 = fecha · 4 = hora</div>
 <label className="sm:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={human} onChange={e=>{setHuman(e.target.checked);setConfirm(false);}}/>Requerir revisión y aprobación humana antes del envío</label>
 <div className="sm:col-span-2 flex flex-wrap gap-2 items-center"><Button size="sm" disabled={busy||!data.meta.ready||!trigger||!template||!human} onClick={configure}>Guardar configuración</Button>{configured&&<Badge>Configuración guardada</Badge>}</div></div>
 <div className="space-y-2"><label className="flex items-center gap-2 text-sm font-semibold" htmlFor="demo-order"><ClipboardList className="w-4 h-4"/>Seleccionar orden de demostración</label>
 <select id="demo-order" value={selected} className="w-full rounded-md border p-2 bg-background text-sm" onChange={e=>{setSelected(e.target.value);setConfirm(false);}}><option value="">Seleccioná un trabajo agendado</option>{data.orders.map(o=><option key={o.id} value={o.id}>{o.id} · {o.customer} · {o.service}</option>)}</select></div>
 {order&&<MetaDemoOrderPreview order={order} confirm={confirm} setConfirm={setConfirm} disabled={!configured||!data.meta.ready||!!data.attempt||busy}/>}
 <Button className="gap-2 w-full sm:w-auto" disabled={!order||!configured||!data.meta.ready||!confirm||busy||!!data.attempt||!!error} onClick={send}>{busy?<Loader2 className="w-4 h-4 animate-spin"/>:<Send className="w-4 h-4"/>}Confirmar y enviar a mi número de prueba</Button>
 {data.attempt&&<div role="status" className="rounded-md border bg-muted p-3 text-sm"><strong>{messageFor[data.attempt.state]||"Estado pendiente"}</strong><p>Orden {data.attempt.orderId} · {data.attempt.finishedAt?new Date(data.attempt.finishedAt).toLocaleString("es-SV"):"Pendiente"}</p>{data.attempt.providerId&&<p className="break-all text-xs">Referencia Meta: {data.attempt.providerId}</p>}{data.attempt.code&&<p>Código de Meta: {data.attempt.code}</p>}</div>}</>}
 </section>;
}