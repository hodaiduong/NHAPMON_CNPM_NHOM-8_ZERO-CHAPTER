-- Safe hardening migration for existing ZeroChapter Supabase DB (PostgreSQL 17).
-- 1. Move public.is_admin() into zerochapter_private schema (matches schema.sql & verify_tv3.sql).
-- 2. Revoke excess default privileges (MAINTAIN, REFERENCES, TRIGGER, TRUNCATE) from anon/authenticated/service_role.

begin;

create schema if not exists zerochapter_private;
revoke all on schema zerochapter_private from public, anon;
grant usage on schema zerochapter_private to authenticated;

do $$
begin
  if to_regprocedure('public.is_admin()') is not null then
    alter function public.is_admin() set schema zerochapter_private;
  end if;
end;
$$;

do $$
begin
  if to_regprocedure('zerochapter_private.is_admin()') is not null then
    revoke all on function zerochapter_private.is_admin() from public, anon, service_role;
    grant execute on function zerochapter_private.is_admin() to authenticated;
  end if;
end;
$$;

-- Tighten table privileges on existing application tables in public schema.
revoke maintain, references, trigger, truncate on table
  public.admin_activity_logs,
  public.authors,
  public.chapter_pages,
  public.chapters,
  public.favorites,
  public.genres,
  public.profiles,
  public.reading_history,
  public.stories,
  public.story_authors,
  public.story_genres
from anon, authenticated;

-- Re-ensure minimal expected grants match backend/database/schema.sql.
revoke insert, update, delete on table
  public.favorites,
  public.reading_history,
  public.profiles,
  public.admin_activity_logs
from anon;

grant select on table
  public.authors,
  public.genres,
  public.stories,
  public.chapters,
  public.chapter_pages,
  public.story_authors,
  public.story_genres
to anon, authenticated;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, delete on table public.favorites to authenticated;
grant select, insert, update, delete on table public.reading_history to authenticated;
grant select, insert on table public.admin_activity_logs to authenticated;

grant insert, update, delete on table
  public.authors,
  public.genres,
  public.stories,
  public.chapters,
  public.chapter_pages,
  public.story_authors,
  public.story_genres
to authenticated;

-- Remove excess default privileges for future tables created by postgres in public.
alter default privileges for role postgres in schema public
  revoke maintain, references, trigger, truncate on tables from anon, authenticated, service_role;

commit;
