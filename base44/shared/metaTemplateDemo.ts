// Synthetic demo records; deliberately isolated from PROMAN's live work orders.
export const ORDERS = [
 {id:"DEMO-001",customer:"Ana Demo",service:"Mantenimiento de tubería",status:"Agendada",date:"30 de diciembre de 2026",time:"10:00 a. m."},
 {id:"DEMO-002",customer:"Carlos Demo",service:"Revisión de instalación",status:"Agendada",date:"31 de diciembre de 2026",time:"2:00 p. m."}
];
export const TEMPLATE = {id:"1196934979557482",name:"confirmacion_visita_demo",language:"es",trigger:"visit_scheduled",mode:"manual",fields:["customer","id","date","time"],body:"Hola {{1}}, su visita de mantenimiento correspondiente a la orden {{2}} está confirmada para el {{3}} a las {{4}}. Gracias por confiar en PROMAN Services."};
export function parameters(order){return TEMPLATE.fields.map(field=>({type:"text",text:order[field]}));}
export function preview(order){return TEMPLATE.body.replace(/\{\{([1-4])\}\}/g,(_,n)=>parameters(order)[Number(n)-1].text);}
export function validConfig(input){return input?.templateName===TEMPLATE.name && input?.trigger===TEMPLATE.trigger && input?.mode===TEMPLATE.mode;}
