const sources = new Map([
  ['buyers','Buyer inquiry'],['sellers','Seller inquiry'],['partners','Partnership'],
  ['referral','Referral'],['private-sell','Private sale'],['private-match','Private match'],
  ['off-market','Off-market alerts']
]);
const labels = {phone:'Phone',address:'Address',propertyType:'Property type',timeline:'Timeline',
  priceRange:'Price range',budget:'Budget',occupancy:'Occupancy',privacyPrefs:'Privacy',
  lakes:'Lakes',priorities:'Priorities',situation:'Situation',message:'Message',notes:'Notes'};

export function leadView(lead) {
  let parsed;
  try { parsed=JSON.parse(lead.message); } catch { /* plain text */ }
  const known=sources.has(parsed?.source) && parsed?.details && typeof parsed.details==='object';
  const details=known?parsed.details:{message:lead.message};
  const fields=Object.entries(labels).flatMap(([key,label])=>{
    const v=details[key];
    const text=Array.isArray(v)?v.filter(x=>typeof x==='string').join(', '):v;
    return typeof text==='string' && text.trim()?[[label,text]]:[];
  });
  const next = lead.status==='closed'?'No action needed.':
    lead.status==='waiting'?'Wait for a reply before following up.':
    lead.status==='reviewed'?'Check consent and record the agreed next step.':
    lead.kind==='private_match'||parsed?.source==='private-sell'?'Review privacy preferences before discussing any property.':
    lead.kind==='referral'?'Confirm permission before contacting anyone referred.':
    'Review the inquiry and confirm the requested timing.';
  return {source:known?sources.get(parsed.source):'Direct inquiry',fields,next};
}
