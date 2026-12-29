-- One assignment per source ticket. Only trusted dispatchers using the
-- backend may insert or revoke assignments. Never copy tenant contact data.
begin;
create table public.provider_work_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  source_ticket_id uuid not null,
  provider_user_id uuid not null references auth.users(id),
  title text not null check (length(trim(title)) between 1 and 160),
  status text not null default 'assigned' check (status in ('assigned','accepted','completed')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  completed_at timestamptz,
  revoked_at timestamptz,
  unique(organization_id, source_ticket_id)
);
create index provider_orders_queue on public.provider_work_orders(provider_user_id,created_at desc)
  where revoked_at is null;
alter table public.provider_work_orders enable row level security;
revoke all on public.provider_work_orders from public, anon, authenticated;
grant select, update(status) on public.provider_work_orders to authenticated;
grant select, insert, update(revoked_at) on public.provider_work_orders to service_role;
create policy read_assignment on public.provider_work_orders for select to authenticated
  using (provider_user_id = (select auth.uid()) and revoked_at is null);
create policy progress_assignment on public.provider_work_orders for update to authenticated
  using (provider_user_id = (select auth.uid()) and revoked_at is null)
  with check (provider_user_id = (select auth.uid()) and revoked_at is null);

create function public.provider_order_progress() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.revoked_at is not null then
    raise exception 'assignment revoked';
  elsif old.status = 'assigned' and new.status = 'accepted' then
    new.accepted_at := clock_timestamp();
  elsif old.status = 'accepted' and new.status = 'completed' then
    new.completed_at := clock_timestamp();
  else
    raise exception 'invalid assignment transition';
  end if;
  return new;
end;
$$;
revoke execute on function public.provider_order_progress() from public, anon, authenticated;
create trigger enforce_provider_progress before update of status on public.provider_work_orders
  for each row execute function public.provider_order_progress();
commit;
