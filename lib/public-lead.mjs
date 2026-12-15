const kinds = {
  buyers: 'buyer', sellers: 'seller', partners: 'partner', referral: 'referral',
  'private-match': 'private_match', 'private-sell': 'seller', 'off-market': 'buyer'
};

export function createSubmission(source, send = fetch) {
  let previous, requestId, pending = false;
  return async (fields, consent, token) => {
    if (pending || !Object.hasOwn(kinds, source) || consent !== true || !token || fields.website)
      throw new Error('Please check consent and complete verification.');
    const { name, email, website, ...details } = fields;
    // Preserve form-specific fields and arrays within the existing RPC text column.
    const message = JSON.stringify({ source, details });
    if (message.length > 4000) throw new Error('Please shorten your notes and try again.');
    const payload = { name, email, consent, kind: kinds[source], message };
    const fingerprint = JSON.stringify(payload);
    if (previous !== fingerprint) {
      requestId = crypto.randomUUID();
      previous = fingerprint;
    }
    pending = true;
    try {
      const response = await send('/api/v2/lead', {
        method: 'POST', redirect: 'error',
        headers: { 'Content-Type': 'application/json', 'X-Turnstile-Token': token },
        body: JSON.stringify({ ...payload, request_id: requestId })
      });
      if (response.status !== 201) throw new Error('Unable to confirm receipt. Please retry.');
      const result = await response.json();
      if (result.ok !== true || !result.id) throw new Error('Receipt unavailable. Please retry.');
      previous = undefined;
    } finally {
      pending = false;
    }
  };
}
