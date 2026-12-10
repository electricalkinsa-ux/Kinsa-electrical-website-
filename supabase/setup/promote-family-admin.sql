-- Run only after the family member has been invited in Supabase Auth.
-- Replace the email placeholder, then run this in Supabase SQL editor.
update public.profiles p
set role = 'admin', is_active = true, updated_at = now()
from auth.users u
where u.id = p.id
  and lower(u.email) = lower('REPLACE_FAMILY_EMAIL_HERE');
