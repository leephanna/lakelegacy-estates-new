import 'server-only';
import {previewAllowed} from './staging.mjs';
import { cookies } from 'next/headers';

export const sessionName = '__Host-estate-session';

export async function workspaceRequest(path: string, body: object, token?: string) {
  const url = process.env.ESTATE_SUPABASE_URL;
  const key = process.env.ESTATE_SUPABASE_PUBLISHABLE_KEY;
  if (!previewAllowed(process.env) || !url || !key || !url.startsWith('https://') || process.env.ESTATE_WORKSPACE_ENABLED !== 'true')
    throw Error('Workspace unavailable');
  const response = await fetch(new URL(path,url), {
    method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: { apikey:key, 'Content-Type':'application/json',
      ...(token ? { Authorization:'Bearer '+token } : {}) },
    body:JSON.stringify(body)
  });
  if (!response.ok) throw Error('Workspace request declined');
  return response.status === 204 ? null : response.json();
}

export async function rpc(name: string, args: object = {}) {
  const token = (await cookies()).get(sessionName)?.value;
  const tenant = process.env.ESTATE_TENANT_ID;
  if (!token || !tenant) throw Error('Sign in required');
  return workspaceRequest('/rest/v1/rpc/estate_'+name,{...args,p_tenant:tenant},token);
}

export async function isMember() {
  try { return await rpc('member') === true; } catch { return false; }
}
