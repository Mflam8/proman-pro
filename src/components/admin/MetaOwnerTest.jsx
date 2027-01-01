import React,{useEffect,useState} from "react";
import {base44} from "@/api/base44Client";
import {Button} from "@/components/ui/button";
import {Badge} from "@/components/ui/badge";
import {Send,Loader2,ShieldCheck,ClipboardList,RefreshCw} from "lucide-react";
import MetaDemoOrderPreview from "./MetaDemoOrderPreview";
const call=async (action,payload={})=>(await base44.functions.invoke("metaTemplateReview",{action,...payload})).data;
const storageKey="proman_meta_review_20261229_v1";
const readLocal=()=>JSON.parse(localStorage.getItem(storageKey)||"{}");
const writeLocal=(state)=>localStorage.setItem(storageKey,JSON.stringify(state));
const messageFor={blocked:"No se envió: Meta no confirmó disponibilidad de envío.",accepted:"Meta aceptó el mensaje. Verificá la recepción en WhatsApp.",rejected:"Meta rechazó el envío. No volver a intentar automáticamente.",unknown:"Resultado incierto. No se repetirá el envío.",processing:"Envío en proceso o sin confirmación. No repetir."};
export default function MetaOwnerTest(){
 const [allowed,setAllowed]=useState(false),[data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[template,setTemplate]=useState(""),[trigger,setTrigger]=useState(""),[selected,setSelected]=useState(""),[confirm,setConfirm]=useState(false);
 const load=async()=>{setBusy(true);setError("");try{const d=await call("load"),local=readLocal();setData({...d,...local});setTemplate(local.config?.templateName||"");setTrigger(local.config?.trigger||"");}catch(e){setError("No se pudo consultar el entorno de prueba (HTTP "+(e?.response?.status||"sin respuesta")+"). No se envió nada.");}finally{setBusy(false);}};
 useEffect(()=>{let alive=true;base44.auth.me().then(me=>{if(alive&&me?.role==="admin"&&String(me.email||"").toLowerCase()==="mayaflamenco89@gmail.com"){setAllowed(true);load();}}).catch(()=>{});return()=>{alive=false};},[]);
 if(!allowed)return null;
 const order=data?.orders?.find(o=>o.id===selected),configured=!!(template&&trigger&&data?.config?.templateName===template&&data?.config?.trigger===trigger&&data?.config?.mode==="manual");
 async function configure(){setBusy(true);setError("");try{const r=await call("configure",{templateName:template,trigger,mode:"manual"});writeLocal({...readLocal(),config:r.config});setData(prev=>({...prev,config:r.config}));setConfirm(false);}catch{setError("No se pudo guardar la configuración. Comprobá la plantilla.");}finally{setBusy(false);}}
 const canPrepareRetry=(attempt,meta)=>attempt?.state==="rejected"&&Number(attempt?.code)===131005&&meta?.ready&&meta?.sendAccess?.healthStatus==="AVAILABLE"&&meta?.sendAccess?.valid===true&&meta?.sendAccess?.messagingPermission===true&&meta?.sendAccess?.testTarget===true;
 async function prepareRetry(){
  if(!canPrepareRetry(data?.attempt,data?.meta)||!navigator.locks)return;
  setBusy(true);setError("");setConfirm(false);
  try{await navigator.locks.request(storageKey,{ifAvailable:true},async lock=>{
   if(!lock)throw new Error("busy");
   const local=readLocal();if(!canPrepareRetry(local.attempt,data.meta))throw new Error("not eligible");
   const next={...local,attempt:null,attemptHistory:[...(Array.isArray(local.attemptHistory)?local.attemptHistory:[]),local.attempt]};
   writeLocal(next);setData(prev=>({...prev,...next}));
  });}catch{setError("No se pudo preparar la prueba. El intento anterior queda protegido.");}finally{setBusy(false);}
 }
 async function send(){if(!confirm||!configured||!order||data?.attempt)return;setBusy(true);setError("");try{
  if(!navigator.locks)throw new Error("No hay protección contra envíos simultáneos.");
  await navigator.locks.request(storageKey,{ifAvailable:true},async lock=>{
   if(!lock)throw new Error("Otra pestaña está enviando.");
   const local=readLocal();if(local.attempt){setData(prev=>({...prev,...local}));return;}
   if(local.config?.templateName!==template||local.config?.trigger!==trigger||local.config?.mode!=="manual")throw new Error("Configuración no guardada.");
   const attempt={state:"processing",orderId:order.id,preview:order.preview,createdAt:new Date().toISOString()};
   writeLocal({...local,attempt});setData(prev=>({...prev,attempt}));setConfirm(false);
   try{const r=await call("send",{orderId:order.id,preview:order.preview,config:local.config,confirm:"SEND_ONE_TEMPLATE_DEMO"});if(!r.attempt)throw new Error("Sin respuesta");writeLocal({...local,attempt:r.attempt});setData(prev=>({...prev,attempt:r.attempt}));}
   catch{const unknown={...attempt,state:"unknown"};writeLocal({...local,attempt:unknown});setData(prev=>({...prev,attempt:unknown}));throw new Error("Resultado incierto. No repetir.");}
  });
 }catch{setError("Operación bloqueada o resultado incierto. No repitas el envío.");setConfirm(false);}finally{setBusy(false);}}
 return <section className="space-y-5" aria-label="Seguimiento de servicios por WhatsApp">
 <div className="flex flex-wrap items-center justify-between gap-3">
  <div><Badge variant="outline" className="mb-2">Entorno de prueba · Datos ficticios</Badge><h2 className="text-2xl font-bold tracking-tight">Seguimiento de servicios</h2><p className="text-sm text-muted-foreground mt-1">Del acuerdo con el cliente al cierre administrativo del trabajo.</p></div>
  <div className="flex flex-wrap gap-2 items-center"><Badge variant={data?.meta?.ready?"default":"outline"}>{data?.meta?.ready?"Meta · Plantilla aprobada":"Meta · Sin verificar"}</Badge><Button variant="outline" size="sm" onClick={load} disabled={busy}><RefreshCw className="w-4 h-4 mr-2"/>Verificar conexión</Button></div>
 </div>
 <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2" aria-label="Etapas previstas del servicio">
 {[
 ["01","Cotización","Mario acuerda el servicio","prev"],
 ["02","Orden registrada","Datos del acuerdo","prev"],
 ["03","Confirmación","Prueba disponible","current"],
 ["04","Trabajo terminado","Por integrar","future"],
 ["05","Cobro y factura","Por integrar","future"],
 ["06","Reseña","Por integrar","future"]
 ].map(([n,title,detail,state])=><div key={n} className={state==="current"?"rounded-lg border-2 border-primary bg-primary/5 p-3":"rounded-lg border bg-muted/30 p-3"}><span className="text-xs text-muted-foreground font-semibold">{n}</span><p className="font-semibold text-sm mt-1">{title}</p><p className="text-xs text-muted-foreground mt-1">{detail}</p></div>)}
 </div>
 <p className="text-xs text-muted-foreground">Esta demostración usa órdenes de ejemplo ya registradas y muestra la confirmación real por WhatsApp Cloud API. Las etapas restantes ilustran el proceso previsto; no ejecutan acciones automáticas.</p>
 {data?.meta?.sendAccess&&<div role="status" className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
  <p className="font-medium">Permisos del número de prueba (consulta sin envío)</p>
  <p>Plantilla: {data.meta.ready?"Aprobada y vinculada":"No verificada"}</p>
  <p>Permiso de mensajería: {data.meta.sendAccess.messagingPermission===true?"Otorgado":data.meta.sendAccess.messagingPermission===false?"No otorgado":"No confirmado"}</p>
  <p>Acceso a la cuenta de prueba: {data.meta.sendAccess.testTarget===true?"Confirmado":data.meta.sendAccess.testTarget===false?"No autorizado":"Sin confirmación específica"}</p>
  <p>Estado de envío reportado por Meta: {data.meta.sendAccess.healthStatus||"No confirmado"}</p>
  {data.meta.sendAccess.entities?.filter(e=>e.status!=="AVAILABLE").map(e=><div key={e.type} className="border-l-2 border-destructive pl-2 mt-2">
    <strong>{({PHONE_NUMBER:"Número de prueba",WABA:"Cuenta de WhatsApp",BUSINESS:"Empresa",APP:"Aplicación Meta",MESSAGE_TEMPLATE:"Plantilla"})[e.type]||e.type}: {e.status}</strong>
    {e.errors.map((x,i)=><p key={i}>Código {x.code||"sin código"}: {x.description} {x.solution}</p>)}
  </div>)}
  <p className="text-muted-foreground text-xs">Una plantilla aprobada no garantiza que Meta acepte el envío. Si Meta rechazó un intento, no lo repitas hasta resolver el permiso.</p>
 </div>}
 {error&&<p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
 {!data&&busy&&<p className="text-sm">Consultando Meta y órdenes de ejemplo…</p>}
 {data&&<>
 <div className="rounded-xl border bg-card p-4 space-y-3">
  <div className="flex flex-wrap justify-between items-center gap-2"><div><h3 className="font-semibold">1. Configurar la regla de confirmación</h3><p className="text-sm text-muted-foreground">Cuando la visita se agenda, usar esta plantilla para preparar el mensaje.</p></div>{configured&&<Badge>Regla guardada</Badge>}</div>
  <div className="grid sm:grid-cols-2 gap-3">
   <div className="space-y-1"><label className="text-sm font-medium" htmlFor="demo-trigger">Cuándo preparar el mensaje</label><select id="demo-trigger" className="w-full border rounded-md p-2 text-sm bg-background" value={trigger} onChange={e=>{setTrigger(e.target.value);setConfirm(false);}}><option value="">Elegí la etapa</option><option value="visit_scheduled">Al agendar el servicio</option></select></div>
   <div className="space-y-1"><label htmlFor="demo-template" className="text-sm font-medium">Mensaje al cliente</label><select id="demo-template" className="w-full border rounded-md p-2 text-sm bg-background" value={template} onChange={e=>{setTemplate(e.target.value);setConfirm(false);}}><option value="">Elegí una plantilla</option><option value={data.template.name}>Confirmación de visita · Español</option></select></div>
  </div>
  {template&&<div className="bg-muted/50 rounded-lg p-3 text-sm"><p className="font-medium">Plantilla de Meta</p><p className="text-muted-foreground mt-1">{data.template.body.replace("{{1}}","[Nombre]").replace("{{2}}","[Orden]").replace("{{3}}","[Fecha]").replace("{{4}}","[Hora]")}</p></div>}
  <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted-foreground flex items-center gap-1"><ShieldCheck className="w-4 h-4"/>En esta prueba, solo se envía con autorización manual.</p><Button size="sm" disabled={busy||!data.meta.ready||!trigger||!template} onClick={configure}>Guardar regla</Button></div>
  <p className="text-xs text-muted-foreground">La regla de prueba se guarda en este navegador.</p>
 </div>
 <div className="rounded-xl border bg-card p-4 space-y-4">
  <div><h3 className="font-semibold">2. Confirmar una orden de servicio</h3><p className="text-sm text-muted-foreground">Seleccioná el trabajo acordado. Los datos de la orden completan la plantilla.</p></div>
  <div className="space-y-2"><label className="flex items-center gap-2 text-sm font-medium" htmlFor="demo-order"><ClipboardList className="w-4 h-4"/>Orden agendada (ejemplo)</label>
  <select id="demo-order" value={selected} className="w-full rounded-md border p-2 bg-background text-sm" onChange={e=>{setSelected(e.target.value);setConfirm(false);}}><option value="">Elegí una orden para confirmar</option>{data.orders.map(o=><option key={o.id} value={o.id}>{o.id} · {o.customer} · {o.service}</option>)}</select></div>
  {order&&<MetaDemoOrderPreview order={order} confirm={confirm} setConfirm={setConfirm} disabled={!configured||!data.meta.ready||data.meta.sendAccess?.healthStatus==="BLOCKED"||!!data.attempt||busy}/>}
  <div className="flex flex-wrap justify-between gap-3 items-center border-t pt-3"><p className="text-xs text-muted-foreground">{data.attempt?"Ya existe un intento en este navegador.":!data.meta.ready?"Primero verificá la conexión de prueba.":!configured?"Primero guardá la regla de confirmación.":!order?"Elegí una orden agendada.":!confirm?"Revisá el mensaje y autorizá el único envío.":"Listo para enviar al celular de prueba."}</p>
  <Button className="gap-2 w-full sm:w-auto" disabled={!order||!configured||!data.meta.ready||data.meta.sendAccess?.healthStatus==="BLOCKED"||!confirm||busy||!!data.attempt||!!error||!navigator.locks} onClick={send}>{busy?<Loader2 className="w-4 h-4 animate-spin"/>:<Send className="w-4 h-4"/>}Enviar confirmación de prueba</Button></div>
  {data.attempt&&<div role="status" className="rounded-lg border bg-muted p-3 text-sm"><strong>{messageFor[data.attempt.state]||"Estado pendiente"}</strong><p>Orden {data.attempt.orderId} · {data.attempt.finishedAt?new Date(data.attempt.finishedAt).toLocaleString("es-SV"):"Pendiente"}</p>{data.attempt.providerId&&<p className="break-all text-xs">Referencia Meta: {data.attempt.providerId}</p>}{data.attempt.code&&<p>Código de Meta: {data.attempt.code}</p>}{canPrepareRetry(data.attempt,data.meta)&&<Button variant="outline" size="sm" disabled={busy||!navigator.locks} onClick={prepareRetry}>Preparar nueva prueba (sin enviar)</Button>}</div>}{data.attemptHistory?.length>0&&<p className="text-xs text-muted-foreground">Intentos rechazados anteriores conservados: {data.attemptHistory.length}. La nueva prueba requiere autorización otra vez.</p>}
 </div>
 </>}
 </section>;
}