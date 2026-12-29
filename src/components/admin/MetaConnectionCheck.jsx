import React, {useEffect,useState} from "react";
import {base44} from "@/api/base44Client";
import {Button} from "@/components/ui/button";
import {Card,CardContent} from "@/components/ui/card";
import {ShieldCheck, Loader2, RefreshCw} from "lucide-react";
import MetaOwnerTest from "./MetaOwnerTest";

const labels = {true:"Confirmado",false:"Pendiente",null:"No confirmado"};
export default function MetaConnectionCheck(){
  const [role,setRole]=useState("checking"),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
  useEffect(()=>{let alive=true;base44.auth.me().then(user=>{if(alive)setRole(user?.role==="admin"?"admin":"other");}).catch(()=>{if(alive)setRole("signed-out");});return()=>{alive=false;};},[]);
  async function check(candidate=false){
    setError("");setResult(null);setBusy(true);
    try { const res=await base44.functions.invoke("metaConnectionStatus",candidate===true?{credential:"production_candidate"}:{}); if(!res?.data || typeof res.data.business_access!=="boolean")throw new Error("Invalid response");setResult(res.data); }
    catch(e){const code=e?.response?.status;setError(code===401||code===403?"Iniciá sesión con tu cuenta de administración de PROMAN.":code===503?"Meta o la credencial no están disponibles.":"No se pudo completar la consulta. Podés volver a intentarlo.");}
    finally{setBusy(false);}
  }
  if(role==="checking"||role==="other")return null;
  if(role==="signed-out")return <Card><CardContent className="p-4 flex flex-wrap items-center gap-3"><p className="text-sm">Iniciá sesión como administrador para comprobar la conexión de WhatsApp.</p><Button variant="outline" onClick={()=>base44.auth.redirectToLogin(window.location.href)}>Iniciar sesión</Button></CardContent></Card>;
  return <Card className="border border-primary/25 bg-card"><CardContent className="p-4 sm:p-5 space-y-4">
    <MetaOwnerTest />
    <details className="border-t pt-3"><summary className="cursor-pointer text-sm text-muted-foreground font-medium">Diagnóstico técnico de conexión (producción)</summary>
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-3">
      <div className="flex items-start gap-3"><ShieldCheck className="w-6 h-6 shrink-0 text-primary mt-1"/><div><h2 className="font-semibold text-lg">Conexión directa con Meta</h2><p className="text-sm text-muted-foreground">Comprobá si tu cuenta comercial y el número de PROMAN están vinculados. No envía mensajes.</p></div></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>check(false)} disabled={busy} className="gap-2">Comprobar token actual</Button><Button onClick={()=>check(true)} disabled={busy} className="gap-2">{busy?<Loader2 className="w-4 h-4 animate-spin"/>:<RefreshCw className="w-4 h-4"/>}{busy?"Comprobando…":"Verificar nuevo token comercial"}</Button></div>
    </div>
    {error&&<div role="alert" className="text-sm rounded-md border border-destructive/40 p-3 text-destructive">{error}</div>}
    {result&&<div aria-live="polite" className="grid gap-2 sm:grid-cols-3"><p className="text-xs text-muted-foreground sm:col-span-3">{result.credential==="production_candidate"?"Resultado del token nuevo; el token anterior no fue reemplazado.":"Resultado del token actual."}</p>
      {[["Cuenta comercial",result.business_access],["App suscrita",result.app_subscribed],["Número identificado en Meta",result.phone_access]].map(([name,state])=><div key={name} className="rounded-md border border-border p-3"><div className="text-xs text-muted-foreground">{name}</div><div className="text-sm font-semibold mt-1">{labels[String(state)]||"No confirmado"}</div></div>)}
      {result.coexistence&&<div className="rounded-md border border-border p-3 sm:col-span-3"><div className="text-xs text-muted-foreground">WhatsApp del celular + API (coexistencia)</div><div className="text-sm font-semibold mt-1">{result.coexistence.confirmed?"Confirmado por Meta (falta probar mensajes)":result.coexistence.error||result.coexistence.platform==="unknown"||result.coexistence.business_app===null?"Meta no confirmó el estado":"No confirmado como activo en ambas plataformas"}</div>{result.coexistence.platform!=="unknown"&&<p className="text-xs text-muted-foreground mt-1">Plataforma reportada: {result.coexistence.platform}</p>}</div>}
      {(result.subscriptions_error||result.phone_error)&&<p className="text-sm text-muted-foreground sm:col-span-3">Meta respondió con un error de acceso. Código: {result.subscriptions_error?.code??result.phone_error?.code??"No disponible"}. No se cambiaron configuraciones.</p>}
    </div>}
    </details>
  </CardContent></Card>;
}
