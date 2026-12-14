begin;
create schema if not exists estate;
revoke all on schema estate from public, anon, authenticated;
create table estate.tenants(id uuid primary key default gen_random_uuid(), name text not null);
create table estate.members(tenant_id uuid references estate.tenants on delete cascade, user_id uuid references auth.users on delete cascade, primary key(tenant_id,user_id));
create table estate.leads(id uuid primary key default gen_random_uuid(), tenant_id uuid not null references estate.tenants, request_id uuid not null, kind text not null check(kind in ('buyer','seller','partner','referral','private_match')), name text not null check(char_length(name) between 1 and 120), email text not null check(char_length(email) between 3 and 254), message text not null default '' check(char_length(message)<=4000), consent_at timestamptz not null, created_at timestamptz not null default now(), unique(tenant_id,request_id));
create table estate.outbox(id uuid primary key default gen_random_uuid(), lead_id uuid not null unique references estate.leads on delete cascade, created_at timestamptz not null default now(), delivered_at timestamptz, attempts integer not null default 0);
alter table estate.tenants enable row level security;
alter table estate.members enable row level security;
alter table estate.leads enable row level security;
alter table estate.outbox enable row level security;
grant usage on schema estate to service_role;
grant select,insert,update,delete on all tables in schema estate to service_role;
create function public.estate_capture_lead(p_tenant uuid,p_request uuid,p_kind text,p_name text,p_email text,p_message text,p_consent boolean) returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid;
begin
if p_consent is distinct from true then raise exception 'Consent required'; end if;
insert into estate.leads(tenant_id,request_id,kind,name,email,message,consent_at) values(p_tenant,p_request,p_kind,p_name,p_email,p_message,now()) on conflict(tenant_id,request_id) do nothing returning id into v_id;
if v_id is null then select id into v_id from estate.leads where tenant_id=p_tenant and request_id=p_request; end if;
insert into estate.outbox(lead_id) values(v_id) on conflict(lead_id) do nothing;
return v_id;
end $$;
revoke all on function public.estate_capture_lead(uuid,uuid,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.estate_capture_lead(uuid,uuid,text,text,text,text,boolean) to service_role;
commit;
