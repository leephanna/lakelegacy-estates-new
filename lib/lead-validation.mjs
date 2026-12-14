export function validateLead(body) {
 if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
 const {request_id,kind,name,email,message='',consent}=body;
 if (consent !== true || typeof request_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request_id)) return null;
 if (!['buyer','seller','partner','referral','private_match'].includes(kind)) return null;
 if (typeof name !== 'string' || !name.trim() || name.trim().length>120) return null;
 if (typeof email !== 'string' || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
 if (typeof message !== 'string' || message.length>4000) return null;
 return {request_id,kind,name:name.trim(),email:email.trim().toLowerCase(),message,consent};
}
