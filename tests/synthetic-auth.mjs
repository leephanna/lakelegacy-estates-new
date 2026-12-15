// Loaded only by the disposable test server. No connection to hosted auth.
const original=globalThis.fetch;
const tenant=process.env.ESTATE_TENANT_ID;
const lead={id:'synthetic',name:'Synthetic buyer',email:'synthetic@example.test',
  kind:'buyer',status:'new',created_at:new Date().toISOString(),updated_at:new Date().toISOString(),
  message:JSON.stringify({source:'buyers',details:{budget:'Synthetic budget'}})};
const history=[];
globalThis.fetch=async(input,init)=>{
  const req=new Request(input,init);
  const url=new URL(req.url);
  if(url.hostname!=='auth.synthetic.test')return original(req);
  const body=await req.json();
  const denied=()=>new Response(null,{status:403});
  if(url.pathname==='/auth/v1/token')
    return body.password==='synthetic-only'?Response.json({access_token:'synthetic-session',expires_in:900}):denied();
  if(req.headers.get('authorization')!=='Bearer synthetic-session')return denied();
  if(url.pathname==='/auth/v1/logout')return new Response(null,{status:204});
  if(body.p_tenant!==tenant)return denied();
  switch(url.pathname.split('/').pop()){
    case 'estate_member':return Response.json(true);
    case 'estate_dashboard':return Response.json({editor:true,leads:[lead],history});
    case 'estate_status':lead.status=body.p_status;return Response.json(true);
    case 'estate_revision':{
      if(body.p_mode==='draft'){
        const id=crypto.randomUUID();
        history.unshift({id,headline:body.p_headline,description:body.p_description,created_at:new Date().toISOString()});
        return Response.json(id);
      }
      const row=history.find(r=>r.id===body.p_id);
      row.active=true;
      row.approved_at=new Date().toISOString();
      return Response.json(row.id);
    }
    default:return denied();
  }
};
