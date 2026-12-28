import React,{useEffect,useState} from "react";
import {base44} from "@/api/base44Client";
import {Button} from "@/components/ui/button";
import {Send,Loader2} from "lucide-react";

export default function MetaOwnerTest(){
  const [allowed,setAllowed]=useState(false),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[message,setMessage]=useState("");
  useEffect(()=>{let alive=true;base44.auth.me().then(me=>{if(alive)setAllowed(me?.role==="admin"&&String(me.email||"").toLowerCase()==="mayaflamenco89@gmail.com")}).catch(()=>{});return()=>{alive=false}},[]);
  if(!allowed)return null;
  async function send(){
    setBusy(true);setDone(true);setMessage("");
    try{
      const r=await base44.functions.invoke("metaOwnerTestSend",{confirm:"SEND_ONE_TEST"});
      const d=r?.data;
      setMessage(d?.state==="accepted"?"Meta aceptó el mensaje. Comprobá WhatsApp.":d?.state==="rejected"?"Meta rechazó la prueba. Código: "+(d.code??"no disponible")+".": "El resultado no está confirmado. No vamos a repetir el envío.");
    }catch(e){const status=e?.response?.status;setMessage(status===409?"Ya se intentó el único envío autorizado; no se repetirá.":status===403?"Esta sesión no es la cuenta autorizada de Marion.":"No se pudo confirmar el envío. No lo repitás hasta revisar el resultado.");}
    finally{setBusy(false);}
  }
  return <div className="border-t border-border pt-4 space-y-2">
    <h3 className="font-semibold text-sm">Prueba de respuesta</h3><p className="text-sm text-muted-foreground">Un único mensaje de PROMAN a tu WhatsApp personal terminado en 0396. No utiliza plantillas ni contacta clientes.</p>
    <Button variant="outline" className="w-full sm:w-auto gap-2" disabled={busy||done} onClick={send}>{busy?<Loader2 className="w-4 h-4 animate-spin"/>:<Send className="w-4 h-4"/>}{busy?"Enviando…":"Enviar WhatsApp de prueba a mi número"}</Button>
    {message&&<p role="status" className="text-sm font-medium">{message}</p>}
  </div>;
}
