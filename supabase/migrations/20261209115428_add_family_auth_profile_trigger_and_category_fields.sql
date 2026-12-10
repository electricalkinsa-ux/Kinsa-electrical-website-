alter table public.categories
  add column if not exists icon text not null default '⚡';

alter table public.categories
  add column if not exists whatsapp_message text;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role, is_active)
  values (
    new.id,
    nullif(
      btrim(
        coalesce(
          new.raw_user_meta_data ->> 'full_name',
          split_part(coalesce(new.email, ''), '@', 1),
          'KINSA Staff'
        )
      ),
      ''
    ),
    'staff',
    true
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

alter function private.handle_new_auth_user() owner to postgres;
revoke all on function private.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();
