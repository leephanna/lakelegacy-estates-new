begin;
grant usage on schema estate to authenticated;
grant select on estate.members,estate.leads to authenticated;
create policy own_memberships on estate.members for select to authenticated
  using (user_id = auth.uid());
create policy member_leads on estate.leads for select to authenticated
  using (exists (select 1 from estate.members m where m.tenant_id=leads.tenant_id and m.user_id=auth.uid()));

alter table estate.outbox
  add column lease uuid,
  add column available_at timestamptz not null default now(),
  add column failed_at timestamptz;
create index pending_notifications on estate.outbox(available_at)
  where delivered_at is null and failed_at is null;
commit;
