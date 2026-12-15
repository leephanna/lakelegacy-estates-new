begin;
alter table estate.members add column can_edit boolean not null default false;
alter table estate.leads add column status text not null default 'new'
  check (status in ('new','reviewed','waiting','closed'));
alter table estate.leads add column updated_at timestamptz not null default now();

create table estate.revisions(
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references estate.tenants,
  headline text not null check(char_length(btrim(headline)) between 1 and 110),
  description text not null check(char_length(btrim(description)) between 1 and 240),
  author uuid not null, created_at timestamptz not null default clock_timestamp(),
  approved_by uuid, approved_at timestamptz, restored_from uuid references estate.revisions,
  active boolean not null default false,
  check(not active or approved_at is not null)
);
create unique index one_active on estate.revisions(tenant_id) where active;
alter table estate.revisions enable row level security;
grant select on estate.revisions to authenticated;
create policy member_revisions on estate.revisions for select to authenticated
  using (public.estate_member(tenant_id));

create function public.estate_dashboard(p_tenant uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
   'editor',m.can_edit,
   'leads',coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at desc) from
     (select id,kind,name,email,message,created_at,status,updated_at from estate.leads
       where tenant_id=p_tenant order by created_at desc limit 100) l),'[]'::jsonb),
   'history',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc)
     from estate.revisions r where r.tenant_id=p_tenant),'[]'::jsonb))
 from estate.members m where tenant_id=p_tenant and user_id=auth.uid()
$$;

create function public.estate_status(p_tenant uuid,p_id uuid,p_status text,p_version timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from estate.members where user_id=auth.uid() and tenant_id=p_tenant)
    then return false; end if;
  update estate.leads set status=p_status,updated_at=clock_timestamp()
    where id=p_id and tenant_id=p_tenant and updated_at=p_version;
  return found;
end $$;

create function public.estate_revision(p_tenant uuid,p_mode text,p_id uuid,p_headline text,
  p_description text,p_current uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare target estate.revisions%rowtype; result uuid; actor uuid:=auth.uid();
begin
  if not exists(select 1 from estate.members where tenant_id=p_tenant and user_id=actor and can_edit)
    then raise exception 'Editor required'; end if;
  perform 1 from estate.tenants where id=p_tenant for update;
  if p_mode='draft' then
    insert into estate.revisions(tenant_id,headline,description,author)
      values(p_tenant,btrim(p_headline),btrim(p_description),actor) returning id into result;
    return result;
  end if;
  if (select id from estate.revisions where tenant_id=p_tenant and active) is distinct from p_current
    then raise exception 'Refresh required'; end if;
  select * into strict target from estate.revisions where id=p_id and tenant_id=p_tenant;
  update estate.revisions set active=false where tenant_id=p_tenant and active;
  if p_mode='approve' and target.approved_at is null then
    update estate.revisions set active=true,approved_by=actor,approved_at=clock_timestamp()
      where id=target.id returning id into result;
  elsif p_mode='restore' and target.approved_at is not null and not target.active then
    insert into estate.revisions(tenant_id,headline,description,author,approved_by,approved_at,restored_from,active)
      values(p_tenant,target.headline,target.description,actor,actor,clock_timestamp(),target.id,true)
      returning id into result;
  else raise exception 'Invalid transition'; end if;
  return result;
end $$;
revoke all on function public.estate_dashboard(uuid),public.estate_status(uuid,uuid,text,timestamptz),
  public.estate_revision(uuid,text,uuid,text,text,uuid) from public,anon;
grant execute on function public.estate_dashboard(uuid),public.estate_status(uuid,uuid,text,timestamptz),
  public.estate_revision(uuid,text,uuid,text,text,uuid) to authenticated;
commit;
