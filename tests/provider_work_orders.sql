-- Run after 024 in an isolated Supabase test project with two test users.
-- All rows are rolled back. A failure must abort the transaction.
begin;
do $$
declare ids uuid[];
begin
  select array_agg(id) into ids from (select id from auth.users limit 2) u;
  if coalesce(array_length(ids,1),0) < 2 then raise exception 'Two test users required'; end if;
  perform set_config('request.jwt.claim.sub', ids[1]::text, true);
  perform set_config('test.org', gen_random_uuid()::text, true);
  insert into public.provider_work_orders (organization_id,source_ticket_id,provider_user_id,title,revoked_at)
  values (current_setting('test.org')::uuid,gen_random_uuid(),ids[1],'own',null),
         (current_setting('test.org')::uuid,gen_random_uuid(),ids[2],'other',null),
         (current_setting('test.org')::uuid,gen_random_uuid(),ids[1],'revoked',now());
end $$;
set local role authenticated;
do $$
declare org uuid := current_setting('test.org')::uuid;
begin
  if (select count(*) from public.provider_work_orders where organization_id=org) <> 1
    then raise exception 'Unexpected visibility'; end if;
  update public.provider_work_orders set status='accepted' where organization_id=org and title <> 'own';
  if found then raise exception 'Changed inaccessible assignment'; end if;
  begin
    update public.provider_work_orders set status='completed' where organization_id=org;
    raise exception 'Skipped acceptance';
  exception when raise_exception then
    if sqlerrm <> 'invalid assignment transition' then raise; end if;
  end;
  update public.provider_work_orders set status='accepted' where organization_id=org;
  update public.provider_work_orders set status='completed' where organization_id=org;
  if not exists (select from public.provider_work_orders where organization_id=org and title='own'
    and status='completed' and completed_at >= accepted_at) then raise exception 'Progress failed'; end if;
end $$;
rollback;
