import { previewAllowed } from './staging.mjs';
import { intake } from './lead-intake.mjs';

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function handleLead(request, env, send = fetch) {
  const origin = env.ESTATE_ALLOWED_ORIGIN;
  const tenant = env.ESTATE_TENANT_ID;
  const key = env.ESTATE_SUPABASE_SERVICE_KEY;
  const secret = env.ESTATE_TURNSTILE_SECRET;
  const url = env.ESTATE_SUPABASE_URL;
  const enabled = Boolean(previewAllowed(env) && env.ESTATE_INTAKE_ENABLED === 'true' &&
    uuid.test(tenant) && key?.trim() && secret?.trim() && url);

  async function post(endpoint, body, headers = {}) {
    return send(endpoint, {
      method: 'POST', redirect: 'error', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body), signal: AbortSignal.timeout(8000)
    });
  }

  async function verify(req) {
    const token = req.headers.get('x-turnstile-token');
    if (!token || token.length > 2048) return false;
    const site = new URL(origin);
    if (site.protocol !== 'https:' || site.origin !== origin) return false;
    const response = await post('https://challenges.cloudflare.com/turnstile/v0/siteverify',
      { secret, response: token });
    if (!response.ok) throw new Error('Verification unavailable');
    const result = await response.json();
    return result.success === true && result.hostname === site.hostname &&
      result.action === 'estate_lead';
  }

  async function persist(lead) {
    const endpoint = new URL('/rest/v1/rpc/estate_capture_guarded', url);
    if (endpoint.protocol !== 'https:') return null;
    const response = await post(endpoint, {
      p_tenant: tenant, p_request: lead.request_id, p_kind: lead.kind,
      p_name: lead.name, p_email: lead.email, p_message: lead.message,
      p_consent: lead.consent
    }, { apikey: key, Authorization: 'Bearer ' + key });
    if (!response.ok) return null;
    const id = await response.json();
    return typeof id === 'string' && uuid.test(id) ? id : null;
  }

  return intake(request, { origin, enabled }, persist, verify);
}
