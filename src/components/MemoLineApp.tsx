'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Gamepad2, Link2, LogOut, Pencil, Search, Trophy, Users, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { deletePhotoFromStorage, resolveSignedUrls, toCanonicalStorageUrl } from '@/lib/storage';
import { AuthGate } from './AuthGate';
import { Cover } from './Cover';
import { CustomTypeModal } from './CustomTypeModal';
import { FriendsModal } from './FriendsModal';
import { PhotoWall } from './PhotoWall';
import { RecordModal } from './RecordModal';
import { SearchSheet } from './SearchSheet';
import { ShareManageModal } from './ShareManageModal';
import { ShareModal } from './ShareModal';
import { StatsView } from './StatsView';
import { TierBoard } from './TierBoard';
import {
  RECORD_TYPES,
  getStatusLabel,
  getTypeColor,
  getTypeLabel,
  recordsToCsv,
  type CustomType,
  type FriendSummary,
  type RecordStatus,
  type RecordType,
  type Tier,
  type TimelineRecord,
} from '@/lib/types';

function getGalleryAspect(type: string, isLead: boolean): string {
  if (type === 'music') return 'aspect-square';
  if (isLead) return 'aspect-[4/5]';
  if (type === 'game') return 'aspect-[3/4]';
  if (type === 'event' || type.startsWith('custom:')) return 'aspect-[4/5]';
  return 'aspect-[2/3]';
}

function formatShortMonthDay(dateStr: string | null): string {
  if (!dateStr) return '';
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length === 3) {
    const curYear = String(new Date().getFullYear());
    return parts[0] === curYear
      ? `${parts[1]}.${parts[2]}`
      : `${parts[0]}.${parts[1]}.${parts[2]}`;
  }
  return dateStr.slice(0, 10);
}

export function MemoLineApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string>('');
  const [profileName, setProfileName] = useState<string>('');
  const [profileInput, setProfileInput] = useState<string>('');
  const [records, setRecords] = useState<TimelineRecord[]>([]);
  const [customTypes, setCustomTypes] = useState<CustomType[]>([]);
  const [loading, setLoading] = useState(false);

  const [viewMode, setViewMode] = useState<'gallery' | 'photos' | 'tier' | 'stats'>('gallery');
  const [typeFilter, setTypeFilter] = useState<RecordType | 'all'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInitialStatus, setSearchInitialStatus] = useState<RecordStatus | 'all'>('all');
  const [searchInitialTag, setSearchInitialTag] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inspectItem, setInspectItem] = useState<TimelineRecord | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [customTypeOpen, setCustomTypeOpen] = useState(false);
  const [editing, setEditing] = useState<TimelineRecord | null>(null);
  const [shareTarget, setShareTarget] = useState<{
    type: 'item' | 'timeline';
    id?: string | null;
    filterType?: string | null;
    viewHint?: 'gallery' | 'tier' | 'photos';
    label: string;
  } | null>(null);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [shareManageOpen, setShareManageOpen] = useState(false);
  const [visitingFriend, setVisitingFriend] = useState<FriendSummary | null>(null);
  const [trackPickerOpen, setTrackPickerOpen] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState<RecordType>('movie_tv');
  const [quickCycleOpen, setQuickCycleOpen] = useState(false);
  const [quickCycleNote, setQuickCycleNote] = useState('');
  const [quickCycleSaving, setQuickCycleSaving] = useState(false);

  const openSearch = useCallback((opts?: { status?: RecordStatus | 'all'; tag?: string | null }) => {
    setSearchInitialStatus(opts?.status ?? 'all');
    setSearchInitialTag(opts?.tag ?? null);
    setSearchOpen(true);
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const [recRes, ctRes] = await Promise.all([
      supabase
        .from('records')
        .select('*')
        .order('completed_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('custom_types')
        .select('*')
        .order('created_at', { ascending: true }),
    ]);
    const rawRecords = (recRes.data as TimelineRecord[]) ?? [];
    const signedRecords = await resolveSignedUrls(rawRecords);
    setRecords(signedRecords);
    if (!ctRes.error) {
      setCustomTypes((ctRes.data as CustomType[]) ?? []);
    }
    setLoading(false);
  }, []);

  const visitFriend = useCallback(async (friend: FriendSummary) => {
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase.rpc('get_friend_archive', {
      p_friend_id: friend.friend_id,
    });
    const payload = data as {
      display_name?: string;
      custom_types?: CustomType[];
      records?: TimelineRecord[];
    } | null;
    if (payload) {
      setVisitingFriend(friend);
      const signedRecords = await resolveSignedUrls(payload.records ?? []);
      setRecords(signedRecords);
      setCustomTypes(payload.custom_types ?? []);
      setTypeFilter('all');
      setViewMode('gallery');
    }
    setLoading(false);
  }, []);

  const exitFriendVisit = useCallback(() => {
    setVisitingFriend(null);
    setTypeFilter('all');
    setViewMode('gallery');
    fetchAll();
  }, [fetchAll]);

  const checkSession = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    setUserId(user?.id ?? null);
    setUserEmail(user?.email ?? '');
    setAuthChecked(true);
    if (user) {
      const fallbackName = (user.email ?? '').split('@')[0] || 'Archive';
      const { data: prof } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', user.id)
        .maybeSingle();
      const resolved = (prof?.display_name as string | undefined)?.trim() || fallbackName;
      setProfileName(resolved);
      setProfileInput(resolved);
      if (!prof?.display_name) {
        supabase
          .from('profiles')
          .upsert({ id: user.id, display_name: resolved })
          .then(() => {});
      }
      fetchAll();
    }
  }, [fetchAll]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [viewMode, typeFilter]);

  const cycleTypeKeys = useMemo(
    () => new Set(customTypes.filter((c) => c.is_cycle).map((c) => `custom:${c.id}`)),
    [customTypes]
  );

  const nonCycleCustomTypes = useMemo(
    () => customTypes.filter((c) => !c.is_cycle),
    [customTypes]
  );

  const cycleCustomTypes = useMemo(
    () => customTypes.filter((c) => c.is_cycle),
    [customTypes]
  );

  const filtered = useMemo(() => {
    const mediaTypes = new Set(['movie_tv', 'book', 'game', 'music']);
    return records.filter((r) => {
      // 节奏榜严格只展示媒体档案，绝不混入生活照片、事件或周期记录
      if (viewMode === 'tier' && !mediaTypes.has(r.type)) return false;
      if (
        (viewMode === 'gallery' || viewMode === 'stats') &&
        typeFilter === 'all' &&
        cycleTypeKeys.has(r.type)
      ) {
        return false;
      }
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      return true;
    });
  }, [records, typeFilter, viewMode, cycleTypeKeys]);

  const onThisDayRecords = useMemo(() => {
    if (viewMode !== 'gallery' || typeFilter !== 'all' || records.length === 0) return [];
    const now = new Date();
    const curYear = now.getFullYear();
    const mmdd = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return records.filter((r) => {
      if (cycleTypeKeys.has(r.type)) return false;
      if (!r.completed_at || r.completed_at.length < 10) return false;
      const y = Number(r.completed_at.slice(0, 4));
      return y > 0 && y < curYear && r.completed_at.slice(5, 10) === mmdd;
    });
  }, [records, viewMode, typeFilter, cycleTypeKeys]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<string, { year: string; month: string; items: TimelineRecord[] }>();
    for (const item of filtered) {
      const dateStr = item.completed_at || item.created_at?.slice(0, 10) || '';
      const year = dateStr ? dateStr.slice(0, 4) : '2026';
      const month = dateStr ? dateStr.slice(5, 7) : '00';
      const key = `${year}-${month}`;
      const existing = map.get(key) ?? { year, month, items: [] };
      existing.items.push(item);
      map.set(key, existing);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const activeCustomType = useMemo(
    () => customTypes.find((c) => `custom:${c.id}` === typeFilter) ?? null,
    [customTypes, typeFilter]
  );

  const activeAccentColor = useMemo(
    () => (typeFilter === 'all' ? '#002FA7' : getTypeColor(typeFilter, customTypes)),
    [typeFilter, customTypes]
  );

  async function handleSave(payload: Omit<TimelineRecord, 'id'> & { id?: string }) {
    if (!userId) return;
    const supabase = createClient();
    const { id, ...rest } = payload;
    const normalized = {
      ...rest,
      cover_url: toCanonicalStorageUrl(rest.cover_url),
    };
    if (id) {
      await supabase.from('records').update(normalized).eq('id', id);
    } else {
      await supabase.from('records').insert({ ...normalized, user_id: userId });
    }
    await fetchAll();
  }

  async function handleSaveMany(payloads: Omit<TimelineRecord, 'id'>[]) {
    if (!userId || payloads.length === 0) return;
    const supabase = createClient();
    await supabase
      .from('records')
      .insert(
        payloads.map((p) => ({
          ...p,
          cover_url: toCanonicalStorageUrl(p.cover_url),
          user_id: userId,
        }))
      );
    await fetchAll();
  }

  async function handleChangeTier(id: string, nextTier: Tier | null) {
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, tier: nextTier } : r))
    );
    const supabase = createClient();
    await supabase.from('records').update({ tier: nextTier }).eq('id', id);
  }

  async function handleDelete(id: string) {
    const target = records.find((r) => r.id === id);
    const supabase = createClient();
    await supabase.from('records').delete().eq('id', id);
    if (target?.cover_url) {
      await deletePhotoFromStorage(target.cover_url);
    }
    await fetchAll();
  }

  async function handleCreateCustomType(payload: {
    name: string;
    color: string;
    is_cycle: boolean;
  }) {
    if (!userId) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('custom_types')
      .insert({ ...payload, user_id: userId })
      .select()
      .single();
    if (data) {
      setCustomTypes((prev) => [...prev, data as CustomType]);
    }
  }

  async function handleSaveProfileName() {
    const trimmed = profileInput.trim();
    if (!userId || !trimmed || trimmed === profileName) return;
    setProfileName(trimmed);
    const supabase = createClient();
    await supabase
      .from('profiles')
      .upsert({ id: userId, display_name: trimmed, updated_at: new Date().toISOString() });
  }

  async function handleRenameCustomType(id: string, name: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from('custom_types')
      .update({ name })
      .eq('id', id);
    if (!error) {
      setCustomTypes((prev) =>
        prev.map((c) => (c.id === id ? { ...c, name } : c))
      );
    }
  }

  async function handleDeleteCustomType(id: string) {
    const supabase = createClient();
    await supabase.from('custom_types').delete().eq('id', id);
    setCustomTypes((prev) => prev.filter((c) => c.id !== id));
    if (typeFilter === `custom:${id}`) setTypeFilter('all');
  }

  function downloadFile(content: string, mime: string, ext: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `memo-line-${new Date().toISOString().slice(0, 10)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserId(null);
    setRecords([]);
    setCustomTypes([]);
    setDrawerOpen(false);
  }

  function switchView(next: 'gallery' | 'photos' | 'tier' | 'stats') {
    setViewMode(next);
    if (next === 'photos') {
      setTypeFilter('photo');
    } else if (next === 'tier' && (typeFilter === 'all' || cycleTypeKeys.has(typeFilter))) {
      const firstNonCycle = records.find((r) => !cycleTypeKeys.has(r.type))?.type;
      setTypeFilter(firstNonCycle ?? 'movie_tv');
    } else if (next === 'gallery' && typeFilter === 'photo') {
      setTypeFilter('all');
    }
    setDrawerOpen(false);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] dark:bg-[#0B0B0C] text-xs tracking-[0.2em] uppercase text-[#767570]">
        Loading
      </div>
    );
  }

  if (!userId) {
    return <AuthGate onAuthenticated={checkSession} />;
  }

  const displayName = profileName
    ? `${profileName}'s Archive`
    : userEmail
      ? `${userEmail.split('@')[0]}'s Archive`
      : 'Memo Line';
  const avatarInitial = (userEmail[0] || 'T').toUpperCase();
  const activeFilterLabel =
    typeFilter === 'all' ? null : getTypeLabel(typeFilter, customTypes);

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#111111] dark:bg-[#0B0B0C] dark:text-[#F4F3EF] selection:bg-[#002FA7] selection:text-white">
      <div className="mx-auto max-w-md min-h-screen pb-32">
        {/* 顶部：极简大写馆名 + 唯一几何分享图标（点击馆名呼出策展抽屉） */}
        <header className="sticky top-0 z-30 flex items-center justify-between px-6 py-5 pt-[calc(1.25rem+env(safe-area-inset-top))] bg-[#F7F6F2]/85 dark:bg-[#0B0B0C]/85 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex items-center gap-3 text-left min-w-0 group"
          >
            <div className="w-8 h-8 rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-[#F7F6F2] dark:text-[#0B0B0C] flex items-center justify-center text-xs font-semibold tracking-wider shrink-0 uppercase">
              {visitingFriend
                ? visitingFriend.display_name.slice(0, 1)
                : avatarInitial}
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-bold tracking-[0.14em] uppercase truncate group-hover:text-[#002FA7] dark:group-hover:text-[#4C7DFF] transition-colors">
                {visitingFriend
                  ? `${visitingFriend.display_name}'S ARCHIVE`
                  : displayName}
              </div>
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#767570] dark:text-[#8E8D88] mt-0.5">
                {[
                  visitingFriend ? 'VISITING' : null,
                  viewMode === 'tier'
                    ? 'TIER ARCHIVE'
                    : viewMode === 'stats'
                      ? 'INDEX & STATS'
                      : viewMode === 'photos'
                        ? 'PHOTO WALL'
                        : 'GALLERY',
                  activeFilterLabel,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
          </button>

          {visitingFriend ? (
            <button
              type="button"
              onClick={exitFriendVisit}
              className="min-h-[44px] px-3.5 py-1.5 rounded-full border border-black/15 dark:border-white/20 text-[11px] tracking-[0.14em] uppercase hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors"
            >
              返回我的
            </button>
          ) : (
            <div className="flex items-center -mr-2">
              <button
                type="button"
                onClick={() => openSearch()}
                aria-label="搜索档案"
                className="w-11 h-11 flex items-center justify-center text-[#111111] dark:text-[#F4F3EF] hover:text-[#002FA7] dark:hover:text-[#4C7DFF] transition-colors"
              >
                <Search className="w-[18px] h-[18px] stroke-[1.7]" />
              </button>
              {!cycleTypeKeys.has(typeFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    const currentFilter =
                      viewMode === 'photos'
                        ? 'photo'
                        : typeFilter === 'all'
                          ? null
                          : typeFilter;
                    const label =
                      currentFilter === 'photo'
                        ? '照片墙'
                        : viewMode === 'tier' && currentFilter
                          ? `${getTypeLabel(currentFilter, customTypes)}节奏榜`
                          : currentFilter
                            ? `${getTypeLabel(currentFilter, customTypes)}藏品`
                            : displayName;
                    setShareTarget({
                      type: 'timeline',
                      id: null,
                      filterType: currentFilter,
                      viewHint:
                        viewMode === 'photos'
                          ? 'photos'
                          : viewMode === 'tier'
                            ? 'tier'
                            : 'gallery',
                      label,
                    });
                  }}
                  aria-label="分享当前视图"
                  className="w-11 h-11 flex items-center justify-center text-[#111111] dark:text-[#F4F3EF] hover:text-[#002FA7] dark:hover:text-[#4C7DFF] transition-colors"
                >
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="square"
                  >
                    <path d="M4 17V20H20V17" />
                    <path d="M12 15V4" />
                    <path d="M7 9L12 4L17 9" />
                  </svg>
                </button>
              )}
            </div>
          )}
        </header>

        {/* 三轨核心切换：时间线 / 照片 / 回顾（周期页隐藏） */}
        {!cycleTypeKeys.has(typeFilter) && (
          <nav
            role="tablist"
            aria-label="主导航"
            className="flex items-center justify-center gap-8 px-6 pb-3"
          >
            {(
              [
                { id: 'gallery', label: '时间线' },
                { id: 'photos', label: '照片' },
                { id: 'stats', label: '回顾' },
              ] as const
            ).map((tab) => {
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setViewMode(tab.id);
                    if (tab.id === 'photos') {
                      setTypeFilter('photo');
                    } else if (typeFilter === 'photo' || cycleTypeKeys.has(typeFilter)) {
                      setTypeFilter('all');
                    }
                  }}
                  className={`relative min-h-[44px] px-1 flex items-center text-xs tracking-[0.18em] transition-colors motion-reduce:transition-none ${
                    active
                      ? 'font-semibold text-[#111111] dark:text-[#F4F3EF]'
                      : 'text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute left-0 right-0 bottom-2 h-[1.5px] bg-[#111111] dark:bg-[#F4F3EF]" />
                  )}
                </button>
              );
            })}
          </nav>
        )}

        <main className="px-6 pt-2">
          {loading && records.length === 0 ? (
            <p className="text-center text-xs tracking-[0.2em] uppercase text-[#767570] py-24">
              Loading
            </p>
          ) : viewMode === 'stats' ? (
            <StatsView
              records={filtered}
              accentColor={activeAccentColor}
              activeCustomType={activeCustomType}
              onSelectRecord={(item) => setInspectItem(item)}
            />
          ) : viewMode === 'photos' ? (
            <PhotoWall
              records={filtered}
              onEdit={(item) => {
                setEditing(item);
                setModalOpen(true);
              }}
              onShare={(item) =>
                setShareTarget({ type: 'item', id: item.id, label: item.title })
              }
            />
          ) : viewMode === 'tier' ? (
            <TierBoard
              records={filtered}
              onChangeTier={handleChangeTier}
              onSelectRecord={(item) => setInspectItem(item)}
            />
          ) : filtered.length === 0 ? (
            <div className="py-28 text-center space-y-4">
              <p className="text-xs tracking-[0.22em] uppercase text-[#767570]">
                Empty Archive
              </p>
              <p className="text-sm text-[#767570] dark:text-[#8E8D88]">
                点击下方 + 收藏第一件作品
              </p>
            </div>
          ) : typeFilter === 'event' || typeFilter.startsWith('custom:') ? (
            <div className="space-y-12 pt-4">
              {groupedByMonth.map(([key, group]) => (
                <section key={key} className="relative">
                  <div className="flex items-baseline justify-between pb-2 border-b border-black/[0.08] dark:border-white/[0.10]">
                    <span className="font-serif text-2xl tracking-tight">
                      {group.year}.{group.month}
                    </span>
                    <span className="text-[11px] tabular-nums text-[#767570] dark:text-[#8E8D88]">
                      {String(group.items.length).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setEditing(item);
                          setModalOpen(true);
                        }}
                        className="w-full py-4 flex items-baseline justify-between gap-4 text-left hover:opacity-75 transition-opacity"
                      >
                        <div className="min-w-0">
                          <div className="text-[15px] font-medium truncate">
                            {item.title}
                          </div>
                          {item.notes && (
                            <p className="mt-1 text-xs text-[#767570] dark:text-[#8E8D88] line-clamp-2">
                              {item.notes}
                            </p>
                          )}
                        </div>
                        <span className="text-xs tabular-nums text-[#767570] dark:text-[#8E8D88] shrink-0">
                          {item.completed_at ?? ''}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="space-y-20 pt-4">
              {/* 一年前的今天 / ON THIS DAY */}
              {onThisDayRecords.length > 0 && (
                <section
                  aria-label="一年前的今天"
                  className="border border-black/[0.08] dark:border-white/[0.10] bg-white/45 dark:bg-white/[0.03] px-4 py-4 space-y-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#002FA7] dark:bg-[#6B8FFF]" />
                      <span className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                        一年前的今天 · ON THIS DAY
                      </span>
                    </div>
                    <span className="text-[11px] tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
                      {String(onThisDayRecords.length).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="flex gap-3 overflow-x-auto no-scrollbar pb-0.5">
                    {onThisDayRecords.map((item) => {
                      const catLabel = getTypeLabel(item.type, customTypes);
                      const yearsAgo =
                        new Date().getFullYear() - Number(item.completed_at?.slice(0, 4) ?? 0);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setInspectItem(item)}
                          className="shrink-0 w-44 p-2.5 border border-black/[0.07] dark:border-white/[0.09] hover:border-[#111111] dark:hover:border-white transition-colors flex items-center gap-3 text-left"
                        >
                          <Cover
                            title={item.title}
                            coverUrl={item.cover_url}
                            recordType={item.type}
                            categoryLabel={catLabel}
                            gallery
                            className="w-10 aspect-[2/3] shrink-0"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-[10px] tracking-[0.12em] uppercase text-[#002FA7] dark:text-[#6B8FFF]">
                              {yearsAgo > 0 ? `${yearsAgo} 年前` : item.completed_at?.slice(0, 4)}
                            </p>
                            <p className="text-xs font-medium truncate text-[#111111] dark:text-[#F4F3EF]">
                              {item.title}
                            </p>
                            <p className="text-[10px] text-[#5C5B57] dark:text-[#A1A09A] truncate">
                              {catLabel}
                              {item.tier ? ` · ${item.tier}级` : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {groupedByMonth.map(([key, group]) => {
                const ordered = group.items;

                return (
                  <section key={key} className="relative">
                    {/* 巨大半透明月份数字水印 */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute -top-10 -left-2 text-[132px] font-black leading-none tracking-[-0.06em] text-black/[0.045] dark:text-white/[0.05]"
                    >
                      {group.month}
                    </div>

                    <div className="relative z-10 grid grid-cols-2 gap-x-6 gap-y-14 pt-10 items-start">
                      {ordered.map((item, idx) => {
                        const isLead =
                          idx === 0 &&
                          (ordered.length === 1 ||
                            ordered.length % 2 === 1 ||
                            item.tier === 'S');
                        const offsetClass = !isLead && idx % 2 === 1 ? 'mt-12' : '';
                        const catLabel = getTypeLabel(item.type, customTypes);
                        const isPhoto = item.type === 'photo';
                        const isGame = item.type === 'game';
                        const isMedia = item.type === 'movie_tv' || item.type === 'book';
                        const statusLabel =
                          item.status === 'in_progress'
                            ? getStatusLabel(item.type, item.status)
                            : null;

                        const photoNote = item.notes?.trim() || '';
                        const photoDate = formatShortMonthDay(item.completed_at);

                        const gamePlatform = item.metadata?.platform?.trim();
                        const gameHours = item.metadata?.play_hours;
                        const gameAllAch = item.metadata?.all_achievements;

                        return (
                          <article
                            key={item.id}
                            onClick={() => setInspectItem(item)}
                            className={`group cursor-pointer ${
                              isLead ? 'col-span-2' : ''
                            } ${offsetClass}`}
                          >
                            {isPhoto && item.cover_url ? (
                              <div className="relative w-full overflow-hidden bg-black/[0.04] dark:bg-white/[0.05] shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
                                <img
                                  src={item.cover_url}
                                  alt={item.title}
                                  loading="lazy"
                                  className="w-full h-auto block object-cover transition-transform duration-500 group-hover:scale-[1.015]"
                                />
                              </div>
                            ) : (
                              <div className="relative">
                                <Cover
                                  title={item.title}
                                  coverUrl={item.cover_url}
                                  recordType={item.type}
                                  categoryLabel={catLabel}
                                  gallery
                                  className={`w-full ${getGalleryAspect(item.type, isLead)}`}
                                />
                                {statusLabel && (
                                  <span className="pointer-events-none absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/45 text-white/95 backdrop-blur-md text-[10px] tracking-[0.08em]">
                                    {statusLabel}
                                  </span>
                                )}
                              </div>
                            )}

                            {/* 摄影/生活类：不展示评分，备注即短句或日期作标题 */}
                            {isPhoto ? (
                              <div className="mt-3 space-y-1">
                                <h2
                                  className={`font-serif tracking-[-0.01em] leading-[1.3] text-[#1D1D1F] dark:text-[#F4F3EF] ${
                                    isLead ? 'text-xl' : 'text-[15px]'
                                  }`}
                                >
                                  {photoNote || photoDate || item.title}
                                </h2>
                                <p className="text-[10px] tracking-[0.14em] uppercase text-[#8E8D88]/80 dark:text-[#767570]">
                                  {photoNote && photoDate
                                    ? `${photoDate} · ${catLabel}`
                                    : `${group.year} · ${catLabel}`}
                                </p>
                              </div>
                            ) : isGame ? (
                              /* 游戏类：平台 + 游玩数据 + 精致星标评级 */
                              <div className="mt-3.5 space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <h2
                                    className={`font-bold tracking-[-0.03em] leading-[1.15] ${
                                      isLead ? 'text-2xl' : 'text-[17px]'
                                    }`}
                                  >
                                    {item.title}
                                  </h2>
                                  {item.tier && (
                                    <span className="shrink-0 mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-medium tracking-[0.06em] text-[#1D1D1F] dark:text-[#F4F3EF]">
                                      <span className="text-[9px] text-[#002FA7] dark:text-[#6B8FFF]">★</span>
                                      {item.tier}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] tracking-[0.06em] text-[#8E8D88] dark:text-[#767570]">
                                  {gamePlatform && (
                                    <span className="inline-flex items-center gap-1">
                                      <Gamepad2 className="w-3 h-3 stroke-[1.75]" />
                                      {gamePlatform}
                                    </span>
                                  )}
                                  {typeof gameHours === 'number' && gameHours > 0 && (
                                    <span>游玩 {gameHours} 小时</span>
                                  )}
                                  {gameAllAch && (
                                    <span className="inline-flex items-center gap-0.5 text-[#1D1D1F]/80 dark:text-[#F4F3EF]/80">
                                      <Trophy className="w-2.5 h-2.5 stroke-[1.75]" />
                                      已全成就
                                    </span>
                                  )}
                                  {!gamePlatform && !gameHours && !gameAllAch && (
                                    <span className="uppercase tracking-[0.14em]">
                                      {catLabel} · {photoDate || group.year}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : isMedia ? (
                              /* 影视/书籍类：大字号标题 + 影视 · A级 · 12.08 */
                              <div className="mt-3.5 space-y-1">
                                <h2
                                  className={`font-bold tracking-[-0.03em] leading-[1.15] ${
                                    isLead ? 'text-2xl' : 'text-[17px]'
                                  }`}
                                >
                                  {item.title}
                                </h2>
                                <p className="text-[10px] tracking-[0.12em] text-[#8E8D88]/85 dark:text-[#767570]">
                                  {[
                                    catLabel,
                                    item.tier ? `${item.tier}级` : null,
                                    photoDate || group.year,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              </div>
                            ) : (
                              /* 其他媒介（音乐等） */
                              <div className="mt-3.5 space-y-1">
                                <h2
                                  className={`font-bold tracking-[-0.03em] leading-[1.15] ${
                                    isLead ? 'text-2xl' : 'text-[17px]'
                                  }`}
                                >
                                  {item.title}
                                </h2>
                                <p className="text-[10px] tracking-[0.14em] uppercase text-[#8E8D88]/80 dark:text-[#767570]">
                                  {[
                                    catLabel,
                                    item.tier ? `${item.tier}级` : null,
                                    photoDate || group.year,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </main>

        {/* 底部：无 Tab 栏，低调纯黑微毛玻璃悬浮 "+"（拜访好友时隐藏） */}
        {!visitingFriend && (
          <div className="fixed bottom-[calc(1.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                if (cycleTypeKeys.has(typeFilter)) {
                  setQuickCycleNote('');
                  setQuickCycleOpen(true);
                } else if (viewMode === 'photos') {
                  setModalDefaultType('photo');
                  setModalOpen(true);
                } else if (typeFilter !== 'all') {
                  setModalDefaultType(typeFilter);
                  setModalOpen(true);
                } else {
                  setTrackPickerOpen(true);
                }
              }}
              aria-label={cycleTypeKeys.has(typeFilter) ? '记录今天' : '新增藏品'}
              className="h-11 w-24 rounded-full bg-[#111111]/88 dark:bg-[#F4F3EF]/90 text-white dark:text-[#111111] backdrop-blur-xl border border-white/10 dark:border-black/10 shadow-[0_12px_32px_rgba(0,0,0,0.22)] flex items-center justify-center hover:scale-[1.03] active:scale-[0.97] transition-transform"
            >
              <span className="text-2xl font-light leading-none">+</span>
            </button>
            {cycleTypeKeys.has(typeFilter) && (
              <span className="text-[10px] tracking-[0.16em] text-[#8E8D88] select-none">
                记录今天
              </span>
            )}
          </div>
        )}

        {/* 策展工具抽屉（视图、分类、搜索、导出） */}
        {drawerOpen && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
            className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-md"
          >
            <div className="w-full max-w-xs h-full bg-[#F7F6F2] dark:bg-[#121214] p-6 flex flex-col justify-between overflow-y-auto">
              <div className="space-y-7">
                <div className="flex items-center justify-between">
                  <span className="text-xs tracking-[0.2em] uppercase text-[#767570]">
                    Curate
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="关闭菜单"
                    className="w-11 h-11 -mr-2.5 flex items-center justify-center text-[#767570] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
                  >
                    <X className="w-5 h-5 stroke-[1.5]" />
                  </button>
                </div>

                {/* 昵称 / 馆名设置 */}
                {!visitingFriend && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] tracking-[0.16em] uppercase text-[#767570]">
                      昵称 / 馆名
                    </div>
                    <input
                      value={profileInput}
                      onChange={(e) => setProfileInput(e.target.value)}
                      onBlur={handleSaveProfileName}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.currentTarget.blur();
                        }
                      }}
                      placeholder="输入你的昵称..."
                      className="w-full py-1.5 text-sm bg-transparent border-b border-black/15 dark:border-white/15 outline-none focus:border-[#111111] dark:focus:border-[#F4F3EF] transition-colors"
                    />
                  </div>
                )}

                {/* 视图切换 */}
                <div className="space-y-2">
                  <div className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                    视图
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'gallery', label: '画廊' },
                        { id: 'photos', label: '照片墙' },
                        { id: 'stats', label: '回顾' },
                        { id: 'tier', label: '节奏榜' },
                      ] as const
                    ).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => switchView(v.id)}
                        className={`min-h-[40px] py-2.5 text-xs font-medium border transition-colors ${
                          viewMode === v.id
                            ? 'bg-[#111111] border-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:border-[#F4F3EF] dark:text-[#111111]'
                            : 'border-black/12 dark:border-white/15'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 快捷清单（想看 / 在追） */}
                <div className="space-y-2">
                  <div className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                    快捷清单
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        openSearch({ status: 'planned' });
                      }}
                      className="min-h-[40px] py-2.5 text-xs font-medium border border-black/12 dark:border-white/15 hover:border-[#111111] dark:hover:border-white transition-colors"
                    >
                      想看 / 计划
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        openSearch({ status: 'in_progress' });
                      }}
                      className="min-h-[40px] py-2.5 text-xs font-medium border border-black/12 dark:border-white/15 hover:border-[#111111] dark:hover:border-white transition-colors"
                    >
                      在追 / 进行中
                    </button>
                  </div>
                </div>

                {/* 分类筛选 */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                      分类
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        setCustomTypeOpen(true);
                      }}
                      className="text-xs text-[#002FA7] dark:text-[#4C7DFF] font-medium py-1"
                    >
                      + 自定义
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTypeFilter('all');
                        if (viewMode === 'photos') setViewMode('gallery');
                        setDrawerOpen(false);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 text-xs border transition-colors ${
                        typeFilter === 'all'
                          ? 'bg-[#111111] text-white border-[#111111] dark:bg-white dark:text-[#111111]'
                          : 'border-black/12 dark:border-white/15'
                      }`}
                    >
                      全部
                    </button>
                    {RECORD_TYPES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setTypeFilter(t.id);
                          if (t.id === 'photo') setViewMode('photos');
                          else if (viewMode === 'photos') setViewMode('gallery');
                          setDrawerOpen(false);
                        }}
                        className={`min-h-[36px] px-3 py-1.5 text-xs border transition-colors ${
                          typeFilter === t.id
                            ? 'bg-[#111111] text-white border-[#111111] dark:bg-white dark:text-[#111111]'
                            : 'border-black/12 dark:border-white/15'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                    {nonCycleCustomTypes.map((ct) => {
                      const key = `custom:${ct.id}`;
                      return (
                        <button
                          key={ct.id}
                          type="button"
                          onClick={() => {
                            setTypeFilter(key);
                            if (viewMode === 'photos') setViewMode('gallery');
                            setDrawerOpen(false);
                          }}
                          className={`min-h-[36px] px-3 py-1.5 text-xs border transition-colors ${
                            typeFilter === key
                              ? 'bg-[#111111] text-white border-[#111111] dark:bg-white dark:text-[#111111]'
                              : 'border-black/12 dark:border-white/15'
                          }`}
                        >
                          {ct.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 私密周期（与画廊分类完全隔离） */}
                {cycleCustomTypes.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-black/[0.08] dark:border-white/[0.10]">
                    <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                      私密周期
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {cycleCustomTypes.map((ct) => {
                        const key = `custom:${ct.id}`;
                        return (
                          <button
                            key={ct.id}
                            type="button"
                            onClick={() => {
                              setTypeFilter(key);
                              setViewMode('stats');
                              setDrawerOpen(false);
                            }}
                            className={`min-h-[36px] px-3 py-1.5 text-xs border transition-colors ${
                              typeFilter === key
                                ? 'bg-[#111111] text-white border-[#111111] dark:bg-white dark:text-[#111111]'
                                : 'border-black/12 dark:border-white/15'
                            }`}
                          >
                            {ct.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 底部好友、导出与退出 */}
              <div className="pt-6 border-t border-black/10 dark:border-white/10 space-y-2 text-xs">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setFriendsOpen(true);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 border border-black/12 dark:border-white/15 font-medium"
                  >
                    <Users className="w-3.5 h-3.5" />
                    好友档案室
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setShareManageOpen(true);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 border border-black/12 dark:border-white/15 font-medium"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    分享管理
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        JSON.stringify(records, null, 2),
                        'application/json',
                        'json'
                      )
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 border border-black/12 dark:border-white/15"
                  >
                    <Download className="w-3.5 h-3.5" />
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        recordsToCsv(records, customTypes),
                        'text/csv;charset=utf-8',
                        'csv'
                      )
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 border border-black/12 dark:border-white/15"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-[#767570] hover:text-[#111111] dark:hover:text-white"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  退出登录
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 点击海报展开的杂志级底部详情抽屉 */}
        {inspectItem && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setInspectItem(null);
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-md"
          >
            <div className="relative w-full max-w-md rounded-t-[28px] bg-[#F7F6F2] dark:bg-[#121214] px-7 pt-5 pb-[calc(2.25rem+env(safe-area-inset-bottom))] shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="w-8" />
                <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20" />
                <button
                  type="button"
                  onClick={() => setInspectItem(null)}
                  aria-label="关闭"
                  className="w-8 h-8 flex items-center justify-center text-[#767570] hover:text-[#111111] dark:hover:text-white transition-colors"
                >
                  <X className="w-4 h-4 stroke-[1.5]" />
                </button>
              </div>

              {/* 居中巨幅封面 */}
              <div className="mt-5 flex justify-center">
                <div className="shadow-[0_20px_48px_rgba(0,0,0,0.14)] dark:shadow-[0_20px_48px_rgba(0,0,0,0.55)]">
                  <Cover
                    title={inspectItem.title}
                    coverUrl={inspectItem.cover_url}
                    recordType={inspectItem.type}
                    categoryLabel={getTypeLabel(inspectItem.type, customTypes)}
                    gallery
                    className={
                      inspectItem.type === 'music'
                        ? 'w-52 aspect-square'
                        : 'w-44 aspect-[2/3]'
                    }
                  />
                </div>
              </div>

              {/* 衬线大标题 + 极简大写副信息 */}
              <div className="mt-7 text-center space-y-2.5">
                <h3 className="font-serif text-[28px] leading-[1.15] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF]">
                  {inspectItem.title}
                </h3>
                <p className="text-[10px] tracking-[0.22em] uppercase text-[#767570] dark:text-[#8E8D88]">
                  {[
                    inspectItem.tier ? `TIER ${inspectItem.tier}` : null,
                    inspectItem.completed_at?.slice(0, 4),
                    getTypeLabel(inspectItem.type, customTypes),
                    getStatusLabel(inspectItem.type, inspectItem.status),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>

              {inspectItem.notes && (
                <p className="mt-5 text-center text-[14px] leading-relaxed text-[#4A4945] dark:text-[#B5B4AE] max-w-xs mx-auto whitespace-pre-wrap">
                  {inspectItem.notes}
                </p>
              )}

              {inspectItem.tags && inspectItem.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs tracking-[0.04em]">
                  {inspectItem.tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setInspectItem(null);
                        openSearch({ tag: t });
                      }}
                      className="px-2.5 py-1 border border-black/12 dark:border-white/15 text-[#5C5B57] dark:text-[#A1A09A] hover:border-[#002FA7] hover:text-[#002FA7] dark:hover:border-[#6B8FFF] dark:hover:text-[#6B8FFF] transition-colors"
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              )}

              {/* 底部极简操作：图标 + 文字，大面积留白 */}
              <div className="mt-9 flex items-center justify-center gap-12">
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectItem;
                    setInspectItem(null);
                    setEditing(target);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 py-2 text-[11px] tracking-[0.2em] uppercase text-[#111111]/75 dark:text-white/75 hover:text-[#002FA7] dark:hover:text-[#4C7DFF] transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5 stroke-[1.6]" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectItem;
                    setInspectItem(null);
                    setShareTarget({
                      type: 'item',
                      id: target.id,
                      label: target.title,
                    });
                  }}
                  className="inline-flex items-center gap-2 py-2 text-[11px] tracking-[0.2em] uppercase text-[#111111]/75 dark:text-white/75 hover:text-[#002FA7] dark:hover:text-[#4C7DFF] transition-colors"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="square"
                  >
                    <path d="M4 17V20H20V17" />
                    <path d="M12 15V4" />
                    <path d="M7 9L12 4L17 9" />
                  </svg>
                  Share
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <RecordModal
        open={modalOpen}
        userId={userId}
        initial={editing}
        defaultType={modalDefaultType}
        customTypes={customTypes}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        onSaveMany={handleSaveMany}
        onDelete={handleDelete}
      />

      {/* 双轨制新增入口选择器 */}
      {trackPickerOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setTrackPickerOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-md"
        >
          <div className="w-full max-w-md rounded-t-[28px] bg-[#F7F6F2] dark:bg-[#121214] px-7 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="w-8" />
              <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20" />
              <button
                type="button"
                onClick={() => setTrackPickerOpen(false)}
                aria-label="关闭"
                className="w-8 h-8 flex items-center justify-center text-[#767570]"
              >
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-1">
              <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88]">
                NEW ENTRY
              </p>
              <h3 className="font-serif text-2xl tracking-[-0.02em]">
                记录什么？
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setTrackPickerOpen(false);
                  setModalDefaultType('movie_tv');
                  setModalOpen(true);
                }}
                className="p-4 text-left border border-black/12 dark:border-white/15 hover:border-[#111111] dark:hover:border-white transition-colors space-y-1.5"
              >
                <p className="text-[10px] tracking-[0.16em] uppercase text-[#8E8D88]">
                  MEDIA
                </p>
                <p className="text-sm font-semibold">搜电影 / 游戏</p>
                <p className="text-[11px] text-[#8E8D88] leading-snug">
                  影视、书籍、游戏、音乐 · 含进度与评级
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTrackPickerOpen(false);
                  setModalDefaultType('photo');
                  setModalOpen(true);
                }}
                className="p-4 text-left border border-black/12 dark:border-white/15 hover:border-[#111111] dark:hover:border-white transition-colors space-y-1.5"
              >
                <p className="text-[10px] tracking-[0.16em] uppercase text-[#8E8D88]">
                  MOMENT
                </p>
                <p className="text-sm font-semibold">发照片 / 随笔</p>
                <p className="text-[11px] text-[#8E8D88] leading-snug">
                  原图直出 + 短句 · 无进度无评级
                </p>
              </button>
            </div>

            {customTypes.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[10px] tracking-[0.14em] uppercase text-[#8E8D88]">
                  自定义：
                </span>
                {customTypes.map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    onClick={() => {
                      setTrackPickerOpen(false);
                      setModalDefaultType(`custom:${ct.id}`);
                      setModalOpen(true);
                    }}
                    className="px-2.5 py-1 text-[11px] border border-black/10 dark:border-white/15 text-[#767570] hover:text-[#111111] dark:hover:text-white"
                  >
                    {ct.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <CustomTypeModal
        open={customTypeOpen}
        customTypes={customTypes}
        onClose={() => setCustomTypeOpen(false)}
        onCreate={handleCreateCustomType}
        onRename={handleRenameCustomType}
        onDelete={handleDeleteCustomType}
      />

      <ShareModal
        open={Boolean(shareTarget)}
        targetType={shareTarget?.type ?? 'item'}
        targetId={shareTarget?.id ?? null}
        filterType={shareTarget?.filterType ?? null}
        viewHint={shareTarget?.viewHint ?? 'gallery'}
        targetLabel={shareTarget?.label ?? ''}
        onClose={() => setShareTarget(null)}
      />

      <FriendsModal
        open={friendsOpen}
        onClose={() => setFriendsOpen(false)}
        onVisitFriend={visitFriend}
      />

      <ShareManageModal
        open={shareManageOpen}
        records={records}
        customTypes={customTypes}
        onClose={() => setShareManageOpen(false)}
      />

      {searchOpen && (
        <SearchSheet
          open={searchOpen}
          records={records}
          customTypes={customTypes}
          initialStatus={searchInitialStatus}
          initialTag={searchInitialTag}
          onClose={() => setSearchOpen(false)}
          onSelectRecord={(item) => setInspectItem(item)}
        />
      )}

      {/* 周期型「记录今天」极简快捷抽屉 */}
      {quickCycleOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickCycleOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-md"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!activeCustomType) return;
              setQuickCycleSaving(true);
              const now = new Date();
              const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
              await handleSave({
                type: `custom:${activeCustomType.id}`,
                title: activeCustomType.name,
                status: 'completed',
                tier: null,
                completed_at: today,
                tags: [],
                notes: quickCycleNote.trim() || null,
                cover_url: null,
                cover_source: 'none',
                metadata: {},
              });
              setQuickCycleSaving(false);
              setQuickCycleOpen(false);
            }}
            className="w-full max-w-md rounded-t-[28px] bg-[#F7F6F2] dark:bg-[#121214] px-7 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="w-8" />
              <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20" />
              <button
                type="button"
                onClick={() => setQuickCycleOpen(false)}
                aria-label="关闭"
                className="w-8 h-8 flex items-center justify-center text-[#767570]"
              >
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>

            <div className="space-y-1">
              <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88]">
                QUICK LOG · TODAY
              </p>
              <h3 className="font-serif text-2xl tracking-[-0.02em]">
                记录今天 · {activeCustomType?.name}
              </h3>
            </div>

            <input
              autoFocus
              value={quickCycleNote}
              onChange={(e) => setQuickCycleNote(e.target.value)}
              placeholder="可选备注，如：稍有痛感 / 状态不错..."
              className="w-full py-2.5 text-sm bg-transparent border-b border-black/15 dark:border-white/15 outline-none focus:border-[#111111] dark:focus:border-white"
            />

            <button
              type="submit"
              disabled={quickCycleSaving}
              className="w-full h-11 rounded-full bg-[#111111] dark:bg-[#F4F3EF] text-white dark:text-[#111111] text-xs tracking-[0.2em] uppercase font-medium hover:opacity-90 disabled:opacity-50 transition"
            >
              {quickCycleSaving ? '保存中...' : '确认记录'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
