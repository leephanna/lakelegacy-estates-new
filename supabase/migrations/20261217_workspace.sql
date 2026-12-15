begin;
create function public.estate_member(p_tenant uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from estate.members where tenant_id=p_tenant and user_id=auth.uid())
$$;
revoke all on function public.estate_member(uuid) from public,anon;
grant execute on function public.estate_member(uuid) to authenticated;
commit;
