-- Memo Line MVP Schema (Generic Record + SABCD Tier + Collections + Share Links)

create extension if not exists "pgcrypto";

-- 1. 通用记录表
create table if not exists public.records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null default 'movie_tv',
  title text not null,
  status text not null default 'completed'
    check (status in ('planned', 'in_progress', 'completed', 'dropped', 'revisited')),
  tier text null
    check (tier in ('S', 'A', 'B', 'C', 'D')),
  tier_order integer not null default 0,
  started_at date null,
  completed_at date null,
  tags text[] not null default '{}',
  notes text null,
  cover_url text null,
  cover_source text not null default 'none'
    check (cover_source in ('external', 'uploaded', 'none')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_records_user_completed on public.records (user_id, completed_at desc nulls last, created_at desc);
create index if not exists idx_records_user_type on public.records (user_id, type);
create index if not exists idx_records_user_tier on public.records (user_id, tier);

-- 2. 清单表（片单/书单/年度清单）
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.collection_items (
  collection_id uuid not null references public.collections(id) on delete cascade,
  record_id uuid not null references public.records(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (collection_id, record_id)
);

-- 3. 显式分享凭证表（默认私密，按 token 访问、可随时撤销）
create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(16), 'hex'),
  target_type text not null check (target_type in ('item', 'collection', 'timeline')),
  target_id uuid null,
  filter_type text null,
  access_level text not null default 'link_only' check (access_level in ('link_only', 'public')),
  hide_notes boolean not null default false,
  hide_tier boolean not null default false,
  hide_date boolean not null default false,
  revoked_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists idx_share_links_token on public.share_links (token);

-- 自动更新 updated_at
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_records_updated_at on public.records;
create trigger trg_records_updated_at
  before update on public.records
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_collections_updated_at on public.collections;
create trigger trg_collections_updated_at
  before update on public.collections
  for each row execute function public.touch_updated_at();

-- 开启 RLS：默认所有表仅本人可读写
alter table public.records enable row level security;
alter table public.collections enable row level security;
alter table public.collection_items enable row level security;
alter table public.share_links enable row level security;

create policy "records_owner_all" on public.records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "collections_owner_all" on public.collections
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "collection_items_owner_all" on public.collection_items
  for all
  using (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.collections c where c.id = collection_id and c.user_id = auth.uid()));

create policy "share_links_owner_all" on public.share_links
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 公开只读分享查询函数（服务端脱敏：被隐藏字段直接置空，不泄露给前端）
create or replace function public.get_shared_content(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.share_links%rowtype;
  v_result jsonb;
begin
  select * into v_link
  from public.share_links
  where token = p_token and revoked_at is null
  limit 1;

  if not found then
    return null;
  end if;

  if v_link.target_type = 'item' then
    select jsonb_build_object(
      'target_type', 'item',
      'item', jsonb_build_object(
        'id', r.id,
        'type', r.type,
        'title', r.title,
        'status', r.status,
        'tier', case when v_link.hide_tier then null else r.tier end,
        'completed_at', case when v_link.hide_date then null else r.completed_at end,
        'tags', r.tags,
        'notes', case when v_link.hide_notes then null else r.notes end,
        'cover_url', r.cover_url,
        'metadata', r.metadata
      )
    ) into v_result
    from public.records r
    where r.id = v_link.target_id and r.user_id = v_link.user_id;

    return v_result;
  end if;

  if v_link.target_type = 'collection' then
    select jsonb_build_object(
      'target_type', 'collection',
      'collection', jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'description', c.description
      ),
      'items', coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', r.id,
            'type', r.type,
            'title', r.title,
            'status', r.status,
            'tier', case when v_link.hide_tier then null else r.tier end,
            'completed_at', case when v_link.hide_date then null else r.completed_at end,
            'tags', r.tags,
            'notes', case when v_link.hide_notes then null else r.notes end,
            'cover_url', r.cover_url,
            'metadata', r.metadata
          ) order by r.completed_at desc nulls last, r.created_at desc
        )
        from public.collection_items ci
        join public.records r on r.id = ci.record_id
        where ci.collection_id = c.id and r.user_id = v_link.user_id
      ), '[]'::jsonb)
    ) into v_result
    from public.collections c
    where c.id = v_link.target_id and c.user_id = v_link.user_id;

    return v_result;
  end if;

  if v_link.target_type = 'timeline' then
    select jsonb_build_object(
      'target_type', 'timeline',
      'filter_type', v_link.filter_type,
      'items', coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', r.id,
            'type', r.type,
            'title', r.title,
            'status', r.status,
            'tier', case when v_link.hide_tier then null else r.tier end,
            'completed_at', case when v_link.hide_date then null else r.completed_at end,
            'tags', r.tags,
            'notes', case when v_link.hide_notes then null else r.notes end,
            'cover_url', r.cover_url,
            'metadata', r.metadata
          ) order by r.completed_at desc nulls last, r.created_at desc
        )
        from public.records r
        where r.user_id = v_link.user_id
          and (
            (v_link.filter_type is not null and r.type = v_link.filter_type)
            or (
              v_link.filter_type is null
              and not exists (
                select 1 from public.custom_types ct
                where ct.user_id = v_link.user_id
                  and ct.is_cycle = true
                  and r.type = 'custom:' || ct.id::text
              )
            )
          )
      ), '[]'::jsonb)
    ) into v_result;

    return v_result;
  end if;

  return null;
end;
$$;

grant execute on function public.get_shared_content(text) to anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.records, public.collections, public.collection_items, public.share_links to authenticated;

-- 4. 自定义分类表（如生理期/运动/习惯等）
create table if not exists public.custom_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#ff2d55',
  is_cycle boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_custom_types_user on public.custom_types (user_id, created_at asc);

alter table public.custom_types enable row level security;

create policy "custom_types_owner_all" on public.custom_types
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.custom_types to authenticated;
