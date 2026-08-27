-- =============================================================
-- 旅记 · AI 旅行日记 —— 数据库 schema
-- 在 Supabase 控制台 → SQL Editor 中整段执行即可。
-- =============================================================

-- ---------- 业务表 ----------

-- 用户资料（注册时由触发器自动创建）
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  journal_style text default '日记体',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 旅行（一次旅行 = 一条记录）
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '未命名旅行',
  cover_photo_url text,
  start_date date,
  end_date date,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 照片及其元数据
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete set null,
  storage_path text not null,
  thumb_path text,
  file_name text,
  mime_type text,
  size_bytes bigint,
  taken_at timestamptz,
  exif jsonb,
  ai_tags jsonb,
  created_at timestamptz not null default now()
);

-- 游记（AI 生成 / 用户编辑）
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete cascade,
  title text,
  content text,
  cover_photo_url text,
  entry_date date,
  style text default '日记体',
  status text default 'draft',
  share_token uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 存储桶 ----------

-- 照片公开桶（缩略图/原图可直接通过 URL 访问）
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

-- ---------- 行级安全（RLS）----------
-- 关键：所有数据只允许用户访问自己的记录，多设备同步但互相隔离。

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.photos enable row level security;
alter table public.entries enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

create policy "trips_all_own" on public.trips
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "photos_all_own" on public.photos
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "entries_all_own" on public.entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- 存储 RLS：用户只能读写自己目录下的文件 ----------
-- 上传路径约定为 {user_id}/{filename}，因此按首段目录做归属校验。

create policy "photos_storage_read" on storage.objects
  for select using (bucket_id = 'photos');

create policy "photos_storage_insert" on storage.objects
  for insert with check (
    bucket_id = 'photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "photos_storage_update" on storage.objects
  for update using (
    bucket_id = 'photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "photos_storage_delete" on storage.objects
  for delete using (
    bucket_id = 'photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ---------- 注册时自动创建 profile ----------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------- 公开分享：凭 token 读取一篇已发布游记（匿名不可列举全部）----------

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
