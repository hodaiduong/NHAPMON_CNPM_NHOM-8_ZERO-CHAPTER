-- Chạy trong SQL Editor sau khi khởi tạo. Chỉ kiểm tra cấu trúc và quyền đọc.
begin read only;
do $check$
declare
  t text;
begin
  foreach t in array array['profiles','authors','genres','stories','chapters',
    'chapter_pages','story_authors','story_genres','favorites','reading_history',
    'admin_activity_logs','comments']
  loop
    if not exists (select from pg_tables where schemaname = 'public' and tablename = t and rowsecurity) then
      raise exception 'Thiếu bảng hoặc chưa bật RLS: %', t;
    end if;
  end loop;
  if not exists (select from pg_trigger where tgrelid = 'auth.users'::regclass
                 and tgname = 'on_auth_user_created' and tgenabled in ('O','A')) then
    raise exception 'Thiếu trigger tạo hồ sơ';
  end if;
  if to_regprocedure('zerochapter_private.is_admin()') is null
     or to_regprocedure('public.is_admin()') is not null then
    raise exception 'Kiểm tra vị trí hàm is_admin';
  end if;
end;
$check$;

set local role anon;
select exists(select from public.stories) as co_truyen,
       exists(select from public.chapters) as co_chuong,
       exists(select from public.chapter_pages) as co_trang,
       exists(select from public.story_authors) as co_tac_gia,
       exists(select from public.story_genres) as co_the_loai,
       exists(select from public.comments) as co_binh_luan;
reset role;
set local role authenticated;
select id, display_name, role, account_status, reading_taste from public.profiles limit 0;
select user_id, story_id, last_chapter_id, last_page_number, last_read_at
from public.reading_history limit 0;
rollback;
