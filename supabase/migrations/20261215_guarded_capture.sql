begin;
-- Remove the unmetered entry point. Older application versions fail closed.
drop function public.estate_capture_lead(uuid,uuid,text,text,text,text,boolean);
create index leads_recent on estate.leads (tenant_id, created_at);

create function public.estate_capture_guarded(
  p_tenant uuid, p_request uuid, p_kind text, p_name text,
  p_email text, p_message text, p_consent boolean
) returns uuid language plpgsql security invoker set search_path='' as $$
declare
  prior estate.leads%rowtype;
  result uuid;
  total bigint;
  sender bigint;
begin
  if p_consent is distinct from true then raise exception 'Consent required'; end if;
  -- Serialize check and insert per tenant under PostgREST READ COMMITTED.
  perform 1 from estate.tenants where id=p_tenant for update;
  if not found then raise exception 'Unknown tenant'; end if;
  select * into prior from estate.leads where tenant_id=p_tenant and request_id=p_request;
  if found then
    if (prior.kind,prior.name,prior.email,prior.message)
        is distinct from (p_kind,p_name,p_email,p_message) then
      raise exception 'Request conflict';
    end if;
    return prior.id;
  end if;

  select count(*), count(*) filter (where lower(email)=lower(p_email))
    into total, sender from estate.leads
    where tenant_id=p_tenant and created_at >= now() - interval '10 minutes';
  if total >= 60 or sender >= 3 then raise exception 'Capture limit'; end if;
  insert into estate.leads(tenant_id,request_id,kind,name,email,message,consent_at)
    values(p_tenant,p_request,p_kind,p_name,p_email,p_message,now()) returning id into result;
  insert into estate.outbox(lead_id) values(result);
  return result;
end $$;
revoke all on function public.estate_capture_guarded(uuid,uuid,text,text,text,text,boolean)
  from public,anon,authenticated;
grant execute on function public.estate_capture_guarded(uuid,uuid,text,text,text,text,boolean)
  to service_role;
commit;
