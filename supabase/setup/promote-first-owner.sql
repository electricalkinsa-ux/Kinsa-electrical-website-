-- Run only after the first trusted owner has been invited in Supabase Auth.
-- Replace the placeholder with that person's exact invited email address.
do $$
declare
  target_user_id uuid;
begin
  select id into target_user_id
  from auth.users
  where lower(email) = lower('REPLACE_OWNER_EMAIL_HERE')
  order by created_at asc
  limit 1;

  if target_user_id is null then
    raise exception 'No Supabase Auth user found for the supplied owner email.';
  end if;

  insert into public.profiles (id, full_name, role, is_active)
  values (target_user_id, 'KINSA Owner', 'owner', true)
  on conflict (id) do update
    set role = 'owner', is_active = true, updated_at = now();
end;
$$;
