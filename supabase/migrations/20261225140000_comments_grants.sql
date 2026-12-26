-- Cấp quyền cho bảng comments (schema public mặc định đã REVOKE quyền cho anon/authenticated).
grant select on public.comments to anon, authenticated;
grant insert, update, delete on public.comments to authenticated;
grant usage, select on sequence public.comments_id_seq to authenticated;
