'use client';

import { useRef, useState } from 'react';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { createSubmission } from '../lib/public-lead.mjs';

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function useLead(source: string) {
  const [send] = useState(() => createSubmission(source));
  const [consent, setConsent] = useState(false);
  const [token, setToken] = useState('');
  const [failed, setFailed] = useState(false);
  const widget = useRef<TurnstileInstance>(null);

  async function submit(fields: object) {
    try {
      await send(fields, consent, token);
      setConsent(false);
    } finally {
      setToken('');
      widget.current?.reset();
    }
  }

  const controls = <div className="space-y-3">
    <label>
      <input type="checkbox" required checked={consent}
        onChange={e => setConsent(e.target.checked)} />{' '}
      I agree that Lake &amp; Legacy may store my information and contact me
      about {source === 'off-market' ? 'off-market alerts' : 'this request'}.
    </label>{' '}<a href="/privacy">Privacy policy</a>
    {siteKey ? <Turnstile ref={widget} siteKey={siteKey}
      options={{ action: 'estate_lead', size: 'flexible' }}
      onSuccess={value => { setToken(value); setFailed(false); }}
      onExpire={() => setToken('')}
      onError={() => { setToken(''); setFailed(true); }} />
      : <p role="status">Online submissions are currently unavailable.</p>}
    {failed && <p role="alert">Verification failed. Please refresh and try again.</p>}
  </div>;
  return { submit, controls, ready: Boolean(siteKey && consent && token) };
}
