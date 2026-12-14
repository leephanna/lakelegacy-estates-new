import {validateLead} from './lead-validation.mjs';
export async function intake(req, env, persist, verifyAbuse) {
 const reply=(status,body={ok:false})=>({status,body});
 if(!env.origin||req.headers.get('origin')!==env.origin)return reply(403);
 if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(415);
 if(!env.enabled||typeof verifyAbuse!=='function')return reply(503);
 const reader=req.body?.getReader();if(!reader)return reply(400);
 let raw='',size=0;const decoder=new TextDecoder('utf-8',{fatal:true});
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();return reply(413)}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode()}catch{return reply(400)}
 let body;try{body=JSON.parse(raw)}catch{return reply(400)}
 const lead=validateLead(body);if(!lead)return reply(400);
 try{
 if(await verifyAbuse(req,body)!==true)return reply(429);
 const id=await persist(lead);
 if(typeof id!=='string'||!id)return reply(503);
 return reply(201,{ok:true,id});
 }catch{return reply(503)}
}
