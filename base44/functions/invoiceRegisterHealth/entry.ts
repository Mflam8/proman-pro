import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
Deno.serve(async (req) => { try { const user = await createClientFromRequest(req).auth.me(); if (user?.role !== 'admin') return Response.json({error:'Unauthorized'}, {status:403}); return Response.json({ok:true}); } catch { return Response.json({error:'Unauthorized'}, {status:401}); } });
