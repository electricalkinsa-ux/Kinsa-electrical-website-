create or replace function private.is_kinsa_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role = 'owner'
  )
$$;

alter function private.is_kinsa_owner() owner to postgres;
revoke all on function private.is_kinsa_owner() from public, anon;
grant execute on function private.is_kinsa_owner() to authenticated;

drop policy if exists "admins insert profiles" on public.profiles;
drop policy if exists "admins update profiles" on public.profiles;
drop policy if exists "admins delete profiles" on public.profiles;
drop policy if exists "owners insert profiles" on public.profiles;
drop policy if exists "owners update profiles" on public.profiles;
drop policy if exists "owners delete profiles" on public.profiles;

create policy "owners insert profiles" on public.profiles
for insert to authenticated with check ((select private.is_kinsa_owner()));
create policy "owners update profiles" on public.profiles
for update to authenticated using ((select private.is_kinsa_owner()))
with check ((select private.is_kinsa_owner()));
create policy "owners delete profiles" on public.profiles
for delete to authenticated using ((select private.is_kinsa_owner()));

create or replace function private.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, role, is_active)
  values (
    new.id,
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1), 'KINSA Staff')), ''),
    'staff', false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

alter function private.handle_new_auth_user() owner to postgres;
revoke all on function private.handle_new_auth_user() from public, anon, authenticated;
