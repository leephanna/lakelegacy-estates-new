import { NextRequest, NextResponse } from 'next/server';
import { validateLead } from '../../../../lib/lead-validation.mjs';
export const runtime = 'nodejs';
export async function POST(req: NextRequest) {
 const fail=(status:number)=>NextResponse.json({ok:false},{status});
 const origin=process.env.ESTATE_ALLOWED_ORIGIN;
 if (!origin || req.headers.get('origin')!==origin) return fail(403);
 if (!req.headers.get('content-type')?.startsWith('application/json')) return fail(415);
 const reader=req.body?.getReader();
 if(!reader) return fail(400);
 let size=0; const decoder=new TextDecoder(); let raw='';
 try { while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();return fail(413)}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode(); } catch {return fail(400)}
 let body;try{body=JSON.parse(raw)}catch{return fail(400)}
 const lead=validateLead(body);if(!lead)return fail(400);
 const url=process.env.ESTATE_SUPABASE_URL, key=process.env.ESTATE_SUPABASE_SERVICE_KEY, tenant=process.env.ESTATE_TENANT_ID;
 // Disabled until an independently verified abuse-control layer is installed.
 if(process.env.ESTATE_INTAKE_ENABLED!=='true'||!url||!key||!tenant)return fail(503);
 try{
 const response=await fetch(new URL('/rest/v1/rpc/estate_capture_lead',url),{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_tenant:tenant,p_request:lead.request_id,p_kind:lead.kind,p_name:lead.name,p_email:lead.email,p_message:lead.message,p_consent:lead.consent}),cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!response.ok)return fail(503);
 const id=await response.json();if(typeof id!=='string')return fail(503);
 return NextResponse.json({ok:true,id},{status:201});
 }catch{return fail(503)}
}
