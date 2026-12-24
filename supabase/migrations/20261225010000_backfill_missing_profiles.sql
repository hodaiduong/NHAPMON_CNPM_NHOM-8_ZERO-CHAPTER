-- Backfill missing public.profiles rows for existing Supabase Auth users.
-- Safe and idempotent: never overwrites existing profiles or elevates role.

insert into public.profiles (id, display_name, role, account_status)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'username'), ''),
    split_part(coalesce(u.email, ''), '@', 1)
  ),
  'reader',
  'active'
from auth.users u
where not exists (
  select 1 from public.profiles p where p.id = u.id
)
on conflict (id) do nothing;
