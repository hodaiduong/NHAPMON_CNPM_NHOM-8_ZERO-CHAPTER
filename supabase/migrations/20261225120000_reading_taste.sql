-- B1.2: Thêm cột gu đọc (thể loại yêu thích) vào profiles.
alter table public.profiles
  add column if not exists reading_taste text[] not null default '{}';

-- RLS không cần đổi: policy update hiện tại chỉ cho phép chủ sở hữu hồ sơ sửa.
