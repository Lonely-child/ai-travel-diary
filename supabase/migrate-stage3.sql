-- 已有项目（阶段 0～2 建过库）请在 SQL Editor 中执行本文件。
-- 新项目只需执行 schema.sql，不必再跑这一段。

alter table public.entries
  add column if not exists share_token uuid unique;

create or replace function public.get_shared_journal(p_token uuid)
returns table (
  id uuid,
  title text,
  content text,
  entry_date date
)
language sql
stable
security definer
set search_path = public
as $$
  select e.id, e.title, e.content, e.entry_date
  from public.entries e
  where e.share_token = p_token
    and e.status = 'published'
  limit 1;
$$;

create or replace function public.get_shared_journal_photos(p_token uuid)
returns table (
  storage_path text,
  taken_at timestamptz,
  file_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select p.storage_path, p.taken_at, p.file_name
  from public.entries e
  join public.photos p on p.trip_id = e.trip_id
  where e.share_token = p_token
    and e.status = 'published'
  order by p.taken_at asc nulls last;
$$;

grant execute on function public.get_shared_journal(uuid) to anon, authenticated;
grant execute on function public.get_shared_journal_photos(uuid) to anon, authenticated;
