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
  where token = p_token
    and revoked_at is null
    and (expires_at is null or expires_at > now())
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
    where r.id = v_link.target_id
      and r.user_id = v_link.user_id
      and not exists (
        select 1 from public.custom_types ct
        where ct.user_id = v_link.user_id
          and ct.is_cycle = true
          and r.type = 'custom:' || ct.id::text
      );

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
          and (v_link.filter_type is null or r.type = v_link.filter_type)
          and not exists (
            select 1 from public.custom_types ct
            where ct.user_id = v_link.user_id
              and ct.is_cycle = true
              and r.type = 'custom:' || ct.id::text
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

-- 5. 好友档案室（极简互访，预留 role='editor' 支持后续双人共享空间）
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_owner_all" on public.profiles;
create policy "profiles_owner_all" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  addressee_id uuid references auth.users(id) on delete cascade,
  invite_token text unique not null default encode(gen_random_bytes(10), 'hex'),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  role text not null default 'viewer' check (role in ('viewer', 'editor')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create index if not exists idx_friendships_users
  on public.friendships (requester_id, addressee_id, status);

alter table public.friendships enable row level security;

drop policy if exists "friendships_member_all" on public.friendships;
create policy "friendships_member_all" on public.friendships
  for all
  using (auth.uid() = requester_id or auth.uid() = addressee_id)
  with check (auth.uid() = requester_id or auth.uid() = addressee_id);

grant select, insert, update, delete on public.profiles, public.friendships to authenticated;

-- 接受好友邀请 RPC
create or replace function public.accept_friend_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_invite public.friendships%rowtype;
  v_existing uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', '请先登录');
  end if;

  select * into v_invite
  from public.friendships
  where invite_token = p_token and status = 'pending'
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', '邀请链接已失效或已被使用');
  end if;

  if v_invite.requester_id = v_uid then
    return jsonb_build_object('ok', false, 'error', '不能添加自己为好友');
  end if;

  select id into v_existing
  from public.friendships
  where status = 'accepted'
    and (
      (requester_id = v_invite.requester_id and addressee_id = v_uid)
      or (requester_id = v_uid and addressee_id = v_invite.requester_id)
    )
  limit 1;

  if v_existing is not null then
    update public.friendships set status = 'revoked' where id = v_invite.id;
    return jsonb_build_object('ok', true, 'already_friends', true);
  end if;

  update public.friendships
  set addressee_id = v_uid,
      status = 'accepted',
      accepted_at = now()
  where id = v_invite.id;

  return jsonb_build_object('ok', true, 'friend_id', v_invite.requester_id);
end;
$$;

-- 列出当前用户所有已确认好友 RPC
create or replace function public.list_my_friends()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'friendship_id', f.id,
      'friend_id', case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end,
      'display_name', coalesce(nullif(p.display_name, ''), 'Archive Friend'),
      'role', f.role,
      'accepted_at', f.accepted_at
    ) order by f.accepted_at desc nulls last
  ), '[]'::jsonb)
  from public.friendships f
  left join public.profiles p
    on p.id = (case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end)
  where f.status = 'accepted'
    and (f.requester_id = auth.uid() or f.addressee_id = auth.uid());
$$;

-- 获取好友的只读档案室（自动隔离 is_cycle = true 私密周期记录）
create or replace function public.get_friend_archive(p_friend_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_friend boolean;
  v_name text;
  v_records jsonb;
  v_types jsonb;
begin
  if v_uid is null then
    return null;
  end if;

  select exists (
    select 1 from public.friendships
    where status = 'accepted'
      and (
        (requester_id = v_uid and addressee_id = p_friend_id)
        or (requester_id = p_friend_id and addressee_id = v_uid)
      )
  ) into v_is_friend;

  if not v_is_friend then
    return null;
  end if;

  select coalesce(nullif(display_name, ''), 'Archive Friend')
  into v_name
  from public.profiles
  where id = p_friend_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', ct.id,
      'name', ct.name,
      'color', ct.color,
      'is_cycle', ct.is_cycle
    ) order by ct.created_at asc
  ), '[]'::jsonb)
  into v_types
  from public.custom_types ct
  where ct.user_id = p_friend_id and ct.is_cycle = false;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', r.id,
      'type', r.type,
      'title', r.title,
      'status', r.status,
      'tier', r.tier,
      'tier_order', r.tier_order,
      'completed_at', r.completed_at,
      'tags', r.tags,
      'notes', r.notes,
      'cover_url', r.cover_url,
      'metadata', r.metadata,
      'created_at', r.created_at
    ) order by r.completed_at desc nulls last, r.created_at desc
  ), '[]'::jsonb)
  into v_records
  from public.records r
  where r.user_id = p_friend_id
    and not exists (
      select 1 from public.custom_types ct
      where ct.user_id = p_friend_id
        and ct.is_cycle = true
        and r.type = 'custom:' || ct.id::text
    );

  return jsonb_build_object(
    'display_name', coalesce(v_name, 'Archive Friend'),
    'custom_types', v_types,
    'records', v_records
  );
end;
$$;

grant execute on function public.accept_friend_invite(text) to authenticated;
grant execute on function public.list_my_friends() to authenticated;
grant execute on function public.get_friend_archive(uuid) to authenticated;

-- 6. 分享链接有效期支持
alter table public.share_links add column if not exists expires_at timestamptz;

-- 7. 私有化 photos 存储桶与对象级 RLS 策略（在 Supabase SQL Editor 中执行）
update storage.buckets
set public = false
where id = 'photos';

drop policy if exists "photos_owner_insert" on storage.objects;
create policy "photos_owner_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "photos_owner_update" on storage.objects;
create policy "photos_owner_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "photos_owner_delete" on storage.objects;
create policy "photos_owner_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "photos_owner_and_friends_select" on storage.objects;
create policy "photos_owner_and_friends_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and (
            (f.requester_id = auth.uid() and f.addressee_id::text = (storage.foldername(name))[1])
            or (f.addressee_id = auth.uid() and f.requester_id::text = (storage.foldername(name))[1])
          )
      )
    )
  );
