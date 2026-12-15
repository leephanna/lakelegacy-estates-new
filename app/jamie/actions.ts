'use server';

import {cookies, headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {rpc, sessionName, workspaceRequest} from '../../lib/workspace';

async function trusted() {
  const origin = process.env.ESTATE_ALLOWED_ORIGIN;
  if (!origin?.startsWith('https://') || (await headers()).get('origin') !== origin)
    throw Error('Request declined');
}

export async function login(form: FormData) {
  await trusted();
  const jar = await cookies();
  try {
    const auth = await workspaceRequest('/auth/v1/token?grant_type=password',
      {email:form.get('email'),password:form.get('password')});
    if (!auth?.access_token || !process.env.ESTATE_TENANT_ID ||
        await workspaceRequest('/rest/v1/rpc/estate_member',
          {p_tenant:process.env.ESTATE_TENANT_ID},auth.access_token) !== true) throw Error();
    jar.set(sessionName,auth.access_token,{httpOnly:true,secure:true,sameSite:'lax',
      path:'/',maxAge:Math.min(auth.expires_in || 900,1800)});
  } catch {
    redirect('/jamie?notice=denied');
  }
  redirect('/jamie');
}

export async function logout() {
  await trusted();
  const jar = await cookies();
  const token = jar.get(sessionName)?.value;
  jar.set(sessionName,'',{secure:true,httpOnly:true,sameSite:'lax',path:'/',maxAge:0});
  if(token) await workspaceRequest('/auth/v1/logout?scope=local',{},token).catch(()=>null);
  redirect('/jamie');
}

export async function save(form:FormData) {
  await trusted();
  const value = (key:string) => String(form.get(key)||'').trim() || null;
  const mode=value('mode');
  let result;
  try {
    result = mode==='status'
      ? await rpc('status',{p_id:value('id'),p_status:value('status'),p_version:value('version')})
      : await rpc('revision',{p_id:value('id'),p_mode:mode,p_current:value('current'),
          p_headline:value('headline'),p_description:value('description')});
  } catch { result=false; }
  if (!result) redirect('/jamie?notice=refresh');
  redirect(mode==='status'?'/jamie?notice=saved':'/jamie?notice=saved&preview='+encodeURIComponent(result));
}
