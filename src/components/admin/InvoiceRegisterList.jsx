import React from 'react';
import { ChevronRight,FileText } from 'lucide-react';
import { money,remaining,invoiceStatus } from './invoiceRegisterClient';
const colors={'Pagada':'bg-emerald-50 text-emerald-800 ring-emerald-200','Pendiente':'bg-slate-100 text-slate-800 ring-slate-200','Pago parcial':'bg-amber-50 text-amber-900 ring-amber-200','Vencida':'bg-rose-50 text-rose-800 ring-rose-200','Revisar cobros':'bg-amber-50 text-amber-900 ring-amber-200'};
export default function InvoiceRegisterList({rows,selectedId,onSelect,hasInvoices}){
 if(!rows.length)return <div className="rounded-2xl border p-10 text-center"><FileText className="mx-auto text-muted-foreground"/><p className="mt-2 font-semibold">{hasInvoices?'No hay facturas con estos filtros':'Aún no hay facturas en el registro'}</p><p className="text-sm text-muted-foreground">{hasInvoices?'Probá con otro cliente, fecha o estado.':'Las facturas anteriores no se reconstruyen automáticamente. Generá desde un trabajo existente para conservar el PDF comercial.'}</p></div>;
 return <div className="space-y-2">{rows.map(row=><button type="button" key={row.id} onClick={()=>onSelect(row.id)} aria-label={'Abrir '+row.number} aria-pressed={selectedId===row.id} className={'w-full min-w-0 text-left p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-[minmax(0,1.5fr)_1fr_1fr_auto] gap-3 items-center bg-card hover:shadow-sm transition-shadow '+(selectedId===row.id?'ring-2 ring-slate-400':'')}>
   <div className="min-w-0"><div className="flex items-center gap-2 flex-wrap"><span className="font-bold text-proman-navy text-sm break-all">{row.number}</span><span className={'px-2 py-1 rounded-md text-xs font-semibold ring-1 '+colors[invoiceStatus(row)]}>{invoiceStatus(row)}</span></div><p className="mt-1 font-medium truncate">{row.client}</p><p className="mt-1 text-xs text-muted-foreground break-words">{row.description} · {row.date}</p></div>
   <div><p className="text-xs text-muted-foreground">Total</p><strong className="tabular-nums text-lg">{money(row.total)}</strong></div>
   <div><p className="text-xs text-muted-foreground">Por cobrar</p><strong className="tabular-nums">{money(remaining(row))}</strong><p className="text-xs text-muted-foreground">Vence {row.due}</p></div>
   <ChevronRight className="hidden sm:block text-muted-foreground" size={22}/></button>)}</div>;
}
