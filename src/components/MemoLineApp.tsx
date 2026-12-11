'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Download, Link2, LogOut, Pause, Pencil, Play, Search, Trophy, Users, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { deletePhotoFromStorage, resolveSignedUrls, toCanonicalStorageUrl } from '@/lib/storage';
import { AuthGate } from './AuthGate';
import { Cover } from './Cover';
import { BookShrinkWrapCover } from './BookShrinkWrapCover';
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
  TIER_LIST,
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

const MEDIA_TYPE_SET = new Set(['movie_tv', 'book', 'game', 'music']);
const QUICK_STATUSES: RecordStatus[] = [
  'planned',
  'in_progress',
  'completed',
  'revisited',
  'dropped',
];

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
  const [timelineLayout, setTimelineLayout] = useState<'timeline' | 'wall'>('timeline');
  const [reviewSubView, setReviewSubView] = useState<'stats' | 'tier'>('stats');
  const [typeFilter, setTypeFilter] = useState<RecordType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<RecordStatus | 'all'>('all');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [searchInitialStatus, setSearchInitialStatus] = useState<RecordStatus | 'all'>('all');
  const [searchInitialTag, setSearchInitialTag] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inspectItem, setInspectItem] = useState<TimelineRecord | null>(null);
  const [noteExpanded, setNoteExpanded] = useState(false);
  const [musicPreview, setMusicPreview] = useState<{
    url: string | null;
    trackName: string | null;
    loading: boolean;
  }>({ url: null, trackName: null, loading: false });
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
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
  const [quickCycleIntensity, setQuickCycleIntensity] = useState<number>(3);
  const [quickCycleSymptoms, setQuickCycleSymptoms] = useState<string[]>([]);
  const [quickCycleSaving, setQuickCycleSaving] = useState(false);
  const [p1Toast, setP1Toast] = useState<string | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; lock?: 'x' | 'y' } | null>(null);
  const inspectScrollRef = useRef<HTMLDivElement | null>(null);
  const prevBookStatusRef = useRef<Record<string, RecordStatus>>({});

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
      setStatusFilter('all');
      setTagFilter(null);
      setViewMode('gallery');
    }
    setLoading(false);
  }, []);

  const exitFriendVisit = useCallback(() => {
    setVisitingFriend(null);
    setTypeFilter('all');
    setStatusFilter('all');
    setTagFilter(null);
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
  }, [viewMode, typeFilter, statusFilter, tagFilter]);

  const anyModalOpen = Boolean(
    drawerOpen ||
      inspectItem ||
      modalOpen ||
      searchOpen ||
      trackPickerOpen ||
      quickCycleOpen ||
      customTypeOpen ||
      shareTarget ||
      friendsOpen ||
      shareManageOpen
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlayingPreview(false);

    if (!inspectItem || inspectItem.type !== 'music') {
      setMusicPreview({ url: null, trackName: null, loading: false });
      return;
    }

    let cancelled = false;
    setMusicPreview({ url: null, trackName: null, loading: true });

    const creator = inspectItem.metadata?.creators?.[0] ?? '';
    const q = [inspectItem.title, creator].filter(Boolean).join(' ');
    const extId = inspectItem.metadata?.external_id ?? '';
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (extId) params.set('id', extId);

    fetch(`/api/music-preview?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : { previewUrl: null, trackName: null }))
      .then((data: { previewUrl?: string | null; trackName?: string | null }) => {
        if (cancelled) return;
        setMusicPreview({
          url: data.previewUrl ?? null,
          trackName: data.trackName ?? null,
          loading: false,
        });
      })
      .catch(() => {
        if (!cancelled) setMusicPreview({ url: null, trackName: null, loading: false });
      });

    return () => {
      cancelled = true;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [inspectItem]);

  const toggleMusicPreview = useCallback(() => {
    if (!musicPreview.url) return;
    if (isPlayingPreview && audioRef.current) {
      audioRef.current.pause();
      setIsPlayingPreview(false);
      return;
    }
    if (!audioRef.current) {
      const audio = new Audio(musicPreview.url);
      audio.onended = () => setIsPlayingPreview(false);
      audio.onerror = () => setIsPlayingPreview(false);
      audioRef.current = audio;
    }
    audioRef.current
      .play()
      .then(() => setIsPlayingPreview(true))
      .catch(() => setIsPlayingPreview(false));
  }, [isPlayingPreview, musicPreview.url]);

  useEffect(() => {
    if (!anyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [anyModalOpen]);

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
    return records.filter((r) => {
      // 节奏榜严格只展示媒体档案，绝不混入生活照片、事件或周期记录
      if (viewMode === 'tier' && !MEDIA_TYPE_SET.has(r.type)) return false;
      if (
        (viewMode === 'gallery' || viewMode === 'stats' || viewMode === 'photos') &&
        typeFilter === 'all' &&
        cycleTypeKeys.has(r.type)
      ) {
        return false;
      }
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (tagFilter && !(r.tags ?? []).includes(tagFilter)) return false;
      return true;
    });
  }, [records, typeFilter, statusFilter, tagFilter, viewMode, cycleTypeKeys]);

  const memoryCapsule = useMemo<{
    mode: 'on_this_day' | 'archive_pick';
    items: TimelineRecord[];
  }>(() => {
    if (
      viewMode !== 'gallery' ||
      typeFilter !== 'all' ||
      statusFilter !== 'all' ||
      tagFilter ||
      records.length === 0
    ) {
      return { mode: 'on_this_day', items: [] };
    }
    const now = new Date();
    const curYear = now.getFullYear();
    const mmdd = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const nonCycle = records.filter((r) => !cycleTypeKeys.has(r.type));

    const exact = nonCycle.filter((r) => {
      if (!r.completed_at || r.completed_at.length < 10) return false;
      const y = Number(r.completed_at.slice(0, 4));
      return y > 0 && y < curYear && r.completed_at.slice(5, 10) === mmdd;
    });
    if (exact.length > 0) {
      return { mode: 'on_this_day', items: exact };
    }

    const cutoffMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    const isOlderThan30Days = (r: TimelineRecord) => {
      const dateStr = r.completed_at || r.created_at?.slice(0, 10);
      if (!dateStr) return false;
      const t = Date.parse(dateStr);
      return !Number.isNaN(t) && t <= cutoffMs;
    };
    const isTopTier = (r: TimelineRecord) => r.tier === 'S' || r.tier === 'A';

    const candidates = nonCycle.filter((r) => isOlderThan30Days(r) || isTopTier(r));
    if (candidates.length === 0) {
      return { mode: 'archive_pick', items: [] };
    }
    // 优先展示 S/A 级旧藏，其次 30 天前记录，按日期稳定轮换取 1–3 条
    const ranked = [...candidates].sort((a, b) => {
      const score = (r: TimelineRecord) =>
        (r.tier === 'S' ? 4 : r.tier === 'A' ? 2 : 0) + (isOlderThan30Days(r) ? 1 : 0);
      return score(b) - score(a);
    });
    const daySeed = now.getFullYear() * 366 + now.getMonth() * 31 + now.getDate();
    const start = ranked.length > 3 ? daySeed % ranked.length : 0;
    const picked: TimelineRecord[] = [];
    for (let i = 0; i < Math.min(3, ranked.length); i++) {
      picked.push(ranked[(start + i) % ranked.length]);
    }
    return { mode: 'archive_pick', items: picked };
  }, [records, viewMode, typeFilter, statusFilter, tagFilter, cycleTypeKeys]);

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
    if (!userId || visitingFriend) return;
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
    if (!userId || visitingFriend || payloads.length === 0) return;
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
    if (visitingFriend) return;
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, tier: nextTier } : r))
    );
    setInspectItem((prev) =>
      prev && prev.id === id ? { ...prev, tier: nextTier } : prev
    );
    const supabase = createClient();
    await supabase.from('records').update({ tier: nextTier }).eq('id', id);
  }

  async function handleChangeStatus(id: string, nextStatus: RecordStatus) {
    if (visitingFriend) return;
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r))
    );
    setInspectItem((prev) =>
      prev && prev.id === id ? { ...prev, status: nextStatus } : prev
    );
    const supabase = createClient();
    await supabase.from('records').update({ status: nextStatus }).eq('id', id);
  }

  async function handleDelete(id: string) {
    if (visitingFriend) return;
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
    if (!userId || visitingFriend) return;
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
    if (visitingFriend) return;
    const trimmed = profileInput.trim();
    if (!userId || !trimmed || trimmed === profileName) return;
    setProfileName(trimmed);
    const supabase = createClient();
    await supabase
      .from('profiles')
      .upsert({ id: userId, display_name: trimmed, updated_at: new Date().toISOString() });
  }

  async function handleRenameCustomType(id: string, name: string) {
    if (visitingFriend) return;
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
    if (visitingFriend) return;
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
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2] dark:bg-[#0B0B0C] text-xs tracking-[0.2em] uppercase text-[#6B6963]">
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
      <div className="mx-auto max-w-md md:max-w-3xl lg:max-w-5xl xl:max-w-6xl min-h-screen pb-32">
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
              <div className="text-[12px] font-bold tracking-[0.14em] uppercase truncate text-[#111111] dark:text-[#F4F3EF]">
                {visitingFriend
                  ? `${visitingFriend.display_name}'S ARCHIVE`
                  : displayName}
              </div>
              <div className="text-[10px] tracking-[0.18em] uppercase text-[#5C5B57] dark:text-[#A1A09A] mt-0.5">
                {[
                  visitingFriend ? 'VISITING' : null,
                  viewMode === 'tier'
                    ? 'TIER ARCHIVE'
                    : viewMode === 'stats'
                      ? 'REVIEW'
                      : viewMode === 'photos'
                        ? typeFilter === 'photo'
                          ? 'PHOTO WALL'
                          : 'WALL'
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
                className="min-w-[44px] min-h-[44px] p-3 flex items-center justify-center text-[#111111] dark:text-[#F4F3EF] hover:opacity-65 transition-opacity"
              >
                <Search className="w-[18px] h-[18px] stroke-[1.7]" />
              </button>
              {!cycleTypeKeys.has(typeFilter) && viewMode !== 'stats' && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setFilterMenuOpen((v) => !v)}
                    aria-label="筛选分类"
                    aria-expanded={filterMenuOpen}
                    aria-haspopup="menu"
                    className="relative min-w-[44px] min-h-[44px] p-3 flex items-center justify-center text-[#111111] dark:text-[#F4F3EF] hover:opacity-65 transition-opacity"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.65"
                      strokeLinecap="round"
                    >
                      <line x1="4" y1="7" x2="20" y2="7" />
                      <line x1="7" y1="12" x2="17" y2="12" />
                      <line x1="10" y1="17" x2="14" y2="17" />
                    </svg>
                    {typeFilter !== 'all' && (
                      <span className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full bg-[#002FA7] dark:bg-[#6B8FFF]" />
                    )}
                  </button>
                  {filterMenuOpen && (
                    <div
                      role="menu"
                      aria-label="选择分类"
                      className="absolute right-0 mt-1.5 z-50 w-44 py-2 rounded-xl bg-[#FAF9F5]/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl shadow-[0_18px_44px_rgba(0,0,0,0.12)]"
                    >
                        {(
                          [
                            { id: 'all', label: '全部藏品' },
                            ...RECORD_TYPES.map((t) => ({ id: t.id, label: t.label })),
                            ...nonCycleCustomTypes.map((ct) => ({
                              id: `custom:${ct.id}`,
                              label: ct.name,
                            })),
                          ] as { id: RecordType | 'all'; label: string }[]
                        ).map((opt) => {
                          const active = typeFilter === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="menuitemradio"
                              aria-checked={active}
                              onClick={() => {
                                setTypeFilter(opt.id);
                                if (opt.id !== 'all') {
                                  setTimelineLayout('wall');
                                }
                                if (
                                  viewMode === 'tier' &&
                                  opt.id !== 'all' &&
                                  !MEDIA_TYPE_SET.has(opt.id)
                                ) {
                                  setViewMode(opt.id === 'photo' ? 'photos' : 'gallery');
                                }
                                setFilterMenuOpen(false);
                              }}
                              className={`w-full px-4 py-2.5 text-left text-[12px] tracking-[0.12em] uppercase flex items-center justify-between transition-colors ${
                                active
                                  ? 'font-semibold text-[#111111] dark:text-[#F4F3EF]'
                                  : 'text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                              }`}
                            >
                              <span className="truncate">{opt.label}</span>
                              {active && (
                                <span
                                  aria-hidden="true"
                                  className="w-1.5 h-1.5 rounded-full bg-[#111111] dark:bg-[#F4F3EF] shrink-0"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                  )}
                </div>
              )}
              {!cycleTypeKeys.has(typeFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    const currentFilter =
                      typeFilter === 'all' ? null : typeFilter;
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
                  className="min-w-[44px] min-h-[44px] p-3 flex items-center justify-center text-[#111111] dark:text-[#F4F3EF] hover:opacity-65 transition-opacity"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.65"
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

        {filterMenuOpen && (
          <div
            aria-hidden="true"
            className="fixed inset-0 z-20"
            onClick={() => setFilterMenuOpen(false)}
          />
        )}

        {/* 视图切换 Tab：时间轴 / 回顾（周期页隐藏）；局部布局切换图标放同行右侧，0 额外垂直占位且不挤占顶部标题 */}
        {!cycleTypeKeys.has(typeFilter) && (
          <div className="relative flex items-center justify-center px-6 pb-3">
            <nav
              role="tablist"
              aria-label="视图切换"
              className="flex items-center justify-center gap-7"
            >
              {(
                [
                  { id: 'gallery', label: '时间轴' },
                  { id: 'stats', label: '回顾' },
                ] as const
              ).map((tab) => {
                const active =
                  tab.id === 'gallery'
                    ? viewMode === 'gallery' || viewMode === 'photos'
                    : viewMode === 'stats' || viewMode === 'tier';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setViewMode(tab.id);
                      if (cycleTypeKeys.has(typeFilter)) {
                        setTypeFilter('all');
                      }
                    }}
                    className={`relative min-h-[44px] px-1 flex items-center text-xs tracking-[0.16em] transition-colors motion-reduce:transition-none ${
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
          </div>
        )}

        <main className="px-6 pt-2">
          {viewMode === 'stats' && !activeCustomType?.is_cycle && (
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[10px] tracking-[0.2em] uppercase text-[#8E8D88] tabular-nums">
                {filtered.length} WORKS
              </span>
              <div
                role="group"
                aria-label="回顾视图切换"
                className="inline-grid grid-cols-2 p-0.5 rounded-lg bg-black/[0.05] dark:bg-white/[0.08]"
              >
                <button
                  type="button"
                  aria-pressed={reviewSubView === 'stats'}
                  onClick={() => setReviewSubView('stats')}
                  className={`px-3 py-1 rounded-[6px] text-[12px] tracking-[0.04em] transition-all ${
                    reviewSubView === 'stats'
                      ? 'bg-white dark:bg-[#242428] text-[#111111] dark:text-[#F4F3EF] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                      : 'text-[#6B6963] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  统计
                </button>
                <button
                  type="button"
                  aria-pressed={reviewSubView === 'tier'}
                  onClick={() => setReviewSubView('tier')}
                  className={`px-3 py-1 rounded-[6px] text-[12px] tracking-[0.04em] transition-all ${
                    reviewSubView === 'tier'
                      ? 'bg-white dark:bg-[#242428] text-[#111111] dark:text-[#F4F3EF] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                      : 'text-[#6B6963] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  节奏榜
                </button>
              </div>
            </div>
          )}
          {(viewMode === 'gallery' || viewMode === 'photos') &&
            !cycleTypeKeys.has(typeFilter) && (
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[10px] tracking-[0.2em] uppercase text-[#8E8D88] tabular-nums">
                  {filtered.length} WORKS
                </span>
                <div
                  role="group"
                  aria-label="视图切换"
                  className="inline-grid grid-cols-2 p-0.5 rounded-lg bg-black/[0.05] dark:bg-white/[0.08]"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === 'gallery' && timelineLayout === 'timeline'}
                    onClick={() => {
                      setTimelineLayout('timeline');
                      setViewMode('gallery');
                    }}
                    className={`px-3 py-1 rounded-[6px] text-[12px] tracking-[0.04em] transition-all ${
                      viewMode === 'gallery' && timelineLayout === 'timeline'
                        ? 'bg-white dark:bg-[#242428] text-[#111111] dark:text-[#F4F3EF] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                        : 'text-[#6B6963] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                    }`}
                  >
                    时间线
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === 'photos' || timelineLayout === 'wall'}
                    onClick={() => {
                      setTimelineLayout('wall');
                      setViewMode('gallery');
                    }}
                    className={`px-3 py-1 rounded-[6px] text-[12px] tracking-[0.04em] transition-all ${
                      viewMode === 'photos' || timelineLayout === 'wall'
                        ? 'bg-white dark:bg-[#242428] text-[#111111] dark:text-[#F4F3EF] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                        : 'text-[#6B6963] dark:text-[#8E8D88] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                    }`}
                  >
                    陈列墙
                  </button>
                </div>
              </div>
            )}
          {((typeFilter !== 'all' && !cycleTypeKeys.has(typeFilter) && viewMode !== 'photos') ||
            statusFilter !== 'all' ||
            tagFilter) && (
            <div className="mb-4 flex items-center justify-between gap-2 px-3.5 py-2 rounded-md bg-black/[0.045] dark:bg-white/[0.07] text-xs">
              <span className="text-[#111111] dark:text-[#F4F3EF] font-medium truncate">
                {[
                  typeFilter !== 'all' && !cycleTypeKeys.has(typeFilter)
                    ? getTypeLabel(typeFilter, customTypes)
                    : null,
                  statusFilter === 'planned'
                    ? '想看 / 计划'
                    : statusFilter === 'in_progress'
                      ? '在追 / 进行中'
                      : null,
                  tagFilter ? `#${tagFilter}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                <span className="ml-2 text-[#5C5B57] dark:text-[#A1A09A] font-normal tabular-nums">
                  {filtered.length} 件
                </span>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                {statusFilter === 'planned' && filtered.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      const pick = filtered[Math.floor(Math.random() * filtered.length)];
                      if (pick) setInspectItem(pick);
                    }}
                    className="text-[11px] tracking-[0.06em] px-2 py-0.5 rounded-full bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] font-medium hover:opacity-85 transition-opacity"
                  >
                    随机抽一个
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!cycleTypeKeys.has(typeFilter)) setTypeFilter('all');
                    setStatusFilter('all');
                    setTagFilter(null);
                  }}
                  className="text-[11px] tracking-[0.08em] text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-white py-0.5 px-1"
                >
                  清除 ×
                </button>
              </div>
            </div>
          )}
          {loading && records.length === 0 ? (
            <p className="text-center text-xs tracking-[0.2em] uppercase text-[#6B6963] py-24">
              Loading
            </p>
          ) : viewMode === 'stats' ? (
            activeCustomType?.is_cycle || reviewSubView === 'stats' ? (
              <StatsView
                records={filtered}
                accentColor={activeAccentColor}
                activeCustomType={activeCustomType}
                readOnly={Boolean(visitingFriend)}
                onSelectRecord={(item) => setInspectItem(item)}
              />
            ) : (
              <TierBoard
                records={filtered.filter((r) => MEDIA_TYPE_SET.has(r.type))}
                readOnly={Boolean(visitingFriend)}
                onChangeTier={visitingFriend ? async () => {} : handleChangeTier}
                onSelectRecord={(item) => setInspectItem(item)}
              />
            )
          ) : viewMode === 'photos' || (viewMode === 'gallery' && timelineLayout === 'wall') ? (
            <div className="space-y-5">
              <PhotoWall
                records={filtered}
                typeFilter={typeFilter}
                onSelectRecord={(item) => setInspectItem(item)}
                onEdit={
                  !visitingFriend
                    ? (item) => {
                        setEditing(item);
                        setModalOpen(true);
                      }
                    : undefined
                }
                onShare={
                  !visitingFriend
                    ? (item) =>
                        setShareTarget({ type: 'item', id: item.id, label: item.title })
                    : undefined
                }
              />
            </div>
          ) : viewMode === 'tier' ? (
            <TierBoard
              records={filtered}
              readOnly={Boolean(visitingFriend)}
              onChangeTier={visitingFriend ? async () => {} : handleChangeTier}
              onSelectRecord={(item) => setInspectItem(item)}
            />
          ) : filtered.length === 0 ? (
            <div className="py-28 text-center space-y-4">
              <p className="text-xs tracking-[0.22em] uppercase text-[#6B6963]">
                Empty Archive
              </p>
              <p className="text-sm text-[#6B6963] dark:text-[#8E8D88]">
                {visitingFriend ? '好友暂未公开此类作品' : '点击下方 + 收藏第一件作品'}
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
                    <span className="text-[11px] tabular-nums text-[#6B6963] dark:text-[#8E8D88]">
                      {String(group.items.length).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {group.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (visitingFriend) {
                            setInspectItem(item);
                            return;
                          }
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
                            <p className="mt-1 text-xs text-[#6B6963] dark:text-[#8E8D88] line-clamp-2">
                              {item.notes}
                            </p>
                          )}
                        </div>
                        <span className="text-xs tabular-nums text-[#6B6963] dark:text-[#8E8D88] shrink-0">
                          {item.completed_at ?? ''}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="pt-2">
              {/* 动态回忆胶囊：一年前的今天 / 旧藏重温 */}
              {memoryCapsule.items.length > 0 && (
                <section
                  aria-label={
                    memoryCapsule.mode === 'on_this_day' ? '一年前的今天' : '旧藏重温'
                  }
                  className="mb-10 rounded-md bg-[#F2F1EC] dark:bg-white/[0.04] px-4 py-4 space-y-3.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#002FA7] dark:bg-[#6B8FFF]" />
                      <span className="text-[11px] font-medium tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                        {memoryCapsule.mode === 'on_this_day'
                          ? '一年前的今天 · ON THIS DAY'
                          : '旧藏重温 · ARCHIVE PICK'}
                      </span>
                    </div>
                    <span className="text-[11px] tabular-nums text-black/30 dark:text-white/30">
                      {String(memoryCapsule.items.length).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="flex gap-4 overflow-x-auto no-scrollbar pb-0.5 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible">
                    {memoryCapsule.items.map((item) => {
                      const catLabel = getTypeLabel(item.type, customTypes);
                      const yearsAgo =
                        new Date().getFullYear() - Number(item.completed_at?.slice(0, 4) ?? 0);
                      const dateText =
                        memoryCapsule.mode === 'on_this_day'
                          ? yearsAgo > 0
                            ? `${yearsAgo} 年前`
                            : item.completed_at?.slice(0, 4)
                          : formatShortMonthDay(item.completed_at) ||
                            (item.tier ? `${item.tier}级旧藏` : 'ARCHIVE');
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setInspectItem(item)}
                          className="shrink-0 w-44 md:w-auto py-1 pr-2 md:pr-0 flex items-center gap-3 text-left group transition-opacity hover:opacity-80 active:opacity-65"
                        >
                          <Cover
                            title={item.title}
                            coverUrl={item.cover_url}
                            recordType={item.type}
                            categoryLabel={catLabel}
                            gallery
                            className="w-9 aspect-[2/3] shrink-0 shadow-xs"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[13px] font-semibold leading-snug truncate text-[#111111] dark:text-[#F4F3EF]">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[#5C5B57] dark:text-[#A1A09A] truncate">
                              {catLabel}
                              {item.tier ? ` · ${item.tier}级` : ''}
                            </p>
                            <p className="text-[10px] tracking-[0.06em] tabular-nums text-gray-400 dark:text-white/35">
                              {dateText}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="space-y-20">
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

                    <div
                      className={`relative z-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 pt-10 items-start ${
                        typeFilter === 'game'
                          ? 'gap-x-4 md:gap-x-5 gap-y-8'
                          : 'gap-x-6 md:gap-x-7 gap-y-14'
                      }`}
                    >
                      {ordered.map((item, idx) => {
                        const isLead =
                          idx === 0 &&
                          (ordered.length === 1 ||
                            ordered.length % 2 === 1 ||
                            item.tier === 'S');
                        const offsetClass =
                          typeFilter === 'game'
                            ? ''
                            : !isLead && idx % 2 === 1
                              ? 'mt-12 md:mt-0'
                              : '';
                        const catLabel = getTypeLabel(item.type, customTypes);
                        const isPhoto = item.type === 'photo';
                        const isGame = item.type === 'game';
                        const isMedia = item.type === 'movie_tv' || item.type === 'book';
                        const statusLabel = isGame
                          ? item.status !== 'completed'
                            ? getStatusLabel(item.type, item.status)
                            : null
                          : item.status === 'in_progress'
                            ? getStatusLabel(item.type, item.status)
                            : null;

                        const photoNote = item.notes?.trim() || '';
                        const photoDate = formatShortMonthDay(item.completed_at);

                        const gamePlatform = item.metadata?.platform?.trim();
                        const gameHours = item.metadata?.play_hours;
                        const gameAllAch = item.metadata?.all_achievements;
                        const gameMetaParts = [
                          gamePlatform || null,
                          typeof gameHours === 'number' && gameHours > 0
                            ? `${gameHours} 小时`
                            : null,
                          gameAllAch ? '白金' : null,
                        ].filter(Boolean);
                        const gameFallbackDate =
                          item.completed_at?.slice(0, 10).replace(/-/g, '.') ||
                          group.year;

                        return (
                          <article
                            key={item.id}
                            onClick={() => setInspectItem(item)}
                            className={`group cursor-pointer ${
                              isLead ? 'col-span-2 md:col-span-1' : ''
                            } ${offsetClass}`}
                          >
                            {isPhoto && item.cover_url ? (
                              <div className="relative w-full overflow-hidden rounded-none bg-[#E9E7E1] dark:bg-[#171719] shadow-sm">
                                <img
                                  src={item.cover_url}
                                  alt={item.title}
                                  loading="lazy"
                                  decoding="async"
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
                                  <span className="pointer-events-none absolute top-2.5 right-2.5 z-30 px-2.5 py-0.5 rounded-full bg-black/30 text-white backdrop-blur-md text-[10px] tracking-[0.06em]">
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
                                <p className="text-[10px] tracking-[0.14em] uppercase text-[#8E8D88]/80 dark:text-[#6B6963]">
                                  {photoNote && photoDate
                                    ? `${photoDate} · ${catLabel}`
                                    : `${group.year} · ${catLabel}`}
                                </p>
                              </div>
                            ) : (
                              /* 全部媒体档案（影视/书籍/游戏/音乐）：强制统一「类型 · 评级 · 日期」排版 */
                              <div className="mt-3.5 space-y-1.5">
                                <h2
                                  className={`font-bold tracking-[-0.025em] leading-[1.2] text-[#111111] dark:text-[#F4F3EF] ${
                                    isLead ? 'text-[22px]' : 'text-[17px]'
                                  }`}
                                >
                                  {item.title}
                                </h2>
                                <p className="text-[11px] tracking-[0.08em] tabular-nums text-gray-400 dark:text-[#8E8D88]">
                                  {[
                                    catLabel,
                                    item.tier ? `${item.tier}级` : null,
                                    item.completed_at?.replace(/-/g, '.') || photoDate || group.year,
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
            </div>
          )}
        </main>

        {/* 底部：无 Tab 栏，低调纯黑微毛玻璃悬浮 "+"（拜访好友时隐藏） */}
        {!visitingFriend && (
          <div className="fixed bottom-[calc(1.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 md:left-auto md:right-8 md:translate-x-0 z-40 flex flex-col items-center md:items-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                if (cycleTypeKeys.has(typeFilter)) {
                  setQuickCycleNote('');
                  setQuickCycleOpen(true);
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
                  <span className="text-xs tracking-[0.2em] uppercase text-[#6B6963]">
                    Curate
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="关闭菜单"
                    className="w-11 h-11 -mr-2.5 flex items-center justify-center text-[#6B6963] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
                  >
                    <X className="w-5 h-5 stroke-[1.5]" />
                  </button>
                </div>

                {/* 昵称 / 馆名设置 */}
                {!visitingFriend && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] tracking-[0.16em] uppercase text-[#6B6963]">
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

                {/* 快捷清单（浅灰底色精致 Tag） */}
                <div className="space-y-2.5">
                  <div className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                    快捷清单
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter(statusFilter === 'planned' ? 'all' : 'planned');
                        setTypeFilter('all');
                        setViewMode('gallery');
                        setDrawerOpen(false);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        statusFilter === 'planned'
                          ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111]'
                          : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-[#F4F3EF] hover:bg-black/[0.09] dark:hover:bg-white/[0.14]'
                      }`}
                    >
                      想看 / 计划
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter(statusFilter === 'in_progress' ? 'all' : 'in_progress');
                        setTypeFilter('all');
                        setViewMode('gallery');
                        setDrawerOpen(false);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                        statusFilter === 'in_progress'
                          ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111]'
                          : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-[#F4F3EF] hover:bg-black/[0.09] dark:hover:bg-white/[0.14]'
                      }`}
                    >
                      在追 / 进行中
                    </button>
                  </div>
                </div>

                {/* 分类筛选（极简 Tag 样式） */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                      分类
                    </span>
                    {!visitingFriend && (
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          setCustomTypeOpen(true);
                        }}
                        className="text-xs text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF] font-medium py-1 transition-colors"
                      >
                        + 自定义
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTypeFilter('all');
                        if (viewMode === 'photos') setViewMode('gallery');
                        setDrawerOpen(false);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs transition-colors ${
                        typeFilter === 'all'
                          ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] font-medium'
                          : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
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
                          setTimelineLayout('wall');
                          if (t.id === 'photo') setViewMode('photos');
                          else if (viewMode === 'photos') setViewMode('gallery');
                          setDrawerOpen(false);
                        }}
                        className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs transition-colors ${
                          typeFilter === t.id
                            ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] font-medium'
                            : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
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
                            setTimelineLayout('wall');
                            if (viewMode === 'photos') setViewMode('gallery');
                            setDrawerOpen(false);
                          }}
                          className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs transition-colors ${
                            typeFilter === key
                              ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] font-medium'
                              : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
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
                  {!visitingFriend && (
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
                  )}
                </div>
                {!visitingFriend && (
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
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-[#6B6963] hover:text-[#111111] dark:hover:text-white"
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
            className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-6 bg-black/45 backdrop-blur-md"
          >
            <div
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchMove={(e) => {
                const start = swipeStartRef.current;
                const t = e.touches[0];
                if (!start || !t) return;
                const dx = Math.abs(t.clientX - start.x);
                const dy = Math.abs(t.clientY - start.y);
                if (!start.lock && (dx > 8 || dy > 8)) {
                  start.lock = dx > dy * 1.15 ? 'x' : 'y';
                }
              }}
              onTouchEnd={(e) => {
                const start = swipeStartRef.current;
                swipeStartRef.current = null;
                const t = e.changedTouches[0];
                if (!start || !t || start.lock === 'y') return;
                const dx = t.clientX - start.x;
                const dy = t.clientY - start.y;
                if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
                const idx = filtered.findIndex((r) => r.id === inspectItem.id);
                if (idx === -1) return;
                if (dx < 0 && idx < filtered.length - 1) {
                  setInspectItem(filtered[idx + 1]);
                  setNoteExpanded(false);
                  inspectScrollRef.current?.scrollTo({ top: 0 });
                } else if (dx > 0 && idx > 0) {
                  setInspectItem(filtered[idx - 1]);
                  setNoteExpanded(false);
                  inspectScrollRef.current?.scrollTo({ top: 0 });
                }
              }}
              className="relative w-full max-w-md md:max-w-4xl lg:max-w-5xl h-[min(82dvh,596px)] md:h-auto md:max-h-[85vh] flex flex-col overflow-hidden rounded-t-[28px] md:rounded-[28px] bg-[#F7F6F2] dark:bg-[#121214] shadow-2xl md:border md:border-black/[0.06] dark:md:border-white/[0.08]"
            >
              <div className="relative shrink-0 h-9 md:h-12 flex items-center justify-center px-6 md:px-10 md:border-b md:border-black/[0.05] dark:md:border-white/[0.06]">
                <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/20 md:hidden" />
                <span className="hidden md:block text-[10px] tracking-[0.24em] uppercase text-[#8E8D88] mr-auto">
                  {getTypeLabel(inspectItem.type, customTypes)} · ARCHIVE
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setInspectItem(null);
                    setNoteExpanded(false);
                  }}
                  aria-label="关闭"
                  className="absolute right-3 md:right-5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full text-[#6B6963] hover:text-[#111111] hover:bg-black/[0.04] dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors"
                >
                  <X className="w-4 h-4 stroke-[1.5]" />
                </button>
              </div>

              <div
                ref={inspectScrollRef}
                className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden overscroll-contain flex flex-col md:flex-row"
              >
                {/* 左侧：视觉陈列区（移动端在顶部，PC 端占 44% 独立展台） */}
                <div
                  className={`shrink-0 px-6 pt-1 pb-2 md:w-[44%] md:px-10 md:py-8 md:bg-black/[0.02] dark:md:bg-white/[0.02] md:border-r md:border-black/[0.06] dark:md:border-white/[0.08] flex items-center justify-center ${
                    !MEDIA_TYPE_SET.has(inspectItem.type) ? 'mt-auto md:mt-0' : ''
                  }`}
                >
                  <div
                    className={
                      inspectItem.type === 'photo'
                        ? 'shrink-0 w-full flex items-center justify-center'
                        : 'shrink-0 h-[clamp(216px,32dvh,272px)] md:h-auto w-full flex items-center justify-center'
                    }
                  >
                    {inspectItem.type === 'photo' && inspectItem.cover_url ? (
                      <div className="shadow-[0_18px_40px_rgba(0,0,0,0.14)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.55)] overflow-hidden bg-[#E9E7E1] dark:bg-[#171719]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={inspectItem.cover_url}
                          alt={inspectItem.title}
                          className="max-h-[min(40dvh,320px)] md:max-h-[min(62vh,500px)] max-w-full w-auto h-auto block object-contain"
                        />
                      </div>
                    ) : inspectItem.type === 'music' ? (
                      <div className="flex flex-col items-center gap-2.5 md:gap-4">
                        <button
                          type="button"
                          onClick={toggleMusicPreview}
                          disabled={!musicPreview.url}
                          aria-label={isPlayingPreview ? '暂停试听' : '试听 30 秒原声'}
                          className={`relative pr-14 md:pr-20 text-left focus:outline-none ${
                            musicPreview.url ? 'cursor-pointer' : 'cursor-default'
                          }`}
                        >
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[152px] md:w-[216px] aspect-square"
                          >
                            <div
                              className={`w-full h-full rounded-full bg-[#141416] shadow-[0_14px_30px_rgba(0,0,0,0.3)] flex items-center justify-center motion-reduce:animate-none ${
                                isPlayingPreview
                                  ? 'animate-[spin_6s_linear_infinite]'
                                  : ''
                              }`}
                              style={{
                                backgroundImage:
                                  'conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.16) 24deg, transparent 56deg, transparent 180deg, rgba(255,255,255,0.11) 204deg, transparent 236deg), repeating-radial-gradient(circle at center, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 4px)',
                              }}
                            >
                              <div className="w-[34%] h-[34%] rounded-full bg-[#B84A39] ring-1 ring-black/25 flex items-center justify-center shadow-inner">
                                <div className="w-2 h-2 rounded-full bg-[#F7F6F2] dark:bg-[#141416]" />
                              </div>
                            </div>
                          </div>
                          <div className="relative z-10 shadow-[0_18px_40px_rgba(0,0,0,0.16)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.55)]">
                            <Cover
                              title={inspectItem.title}
                              coverUrl={inspectItem.cover_url}
                              recordType={inspectItem.type}
                              categoryLabel={getTypeLabel(inspectItem.type, customTypes)}
                              gallery
                              className="w-[168px] md:w-[236px] aspect-square"
                            />
                          </div>
                        </button>
                        <div className="h-7 flex items-center justify-center">
                          {musicPreview.url && (
                            <button
                              type="button"
                              onClick={toggleMusicPreview}
                              className={`inline-flex items-center gap-1.5 h-7 md:h-8 px-3 md:px-4 rounded-full text-[11px] md:text-xs tracking-[0.06em] transition-colors ${
                                isPlayingPreview
                                  ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111]'
                                  : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#111111] dark:text-[#F4F3EF] hover:bg-black/[0.09] dark:hover:bg-white/[0.14]'
                              }`}
                            >
                              {isPlayingPreview ? (
                                <Pause className="w-3 h-3 fill-current" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                              <span className="max-w-[180px] truncate">
                                {isPlayingPreview
                                  ? musicPreview.trackName || '正在试听'
                                  : '试听 30s'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : inspectItem.type === 'book' ? (
                      <div className="md:scale-125 md:origin-center transition-transform">
                        <BookShrinkWrapCover
                          key={inspectItem.id}
                          title={inspectItem.title}
                          coverUrl={inspectItem.cover_url}
                          categoryLabel={getTypeLabel(inspectItem.type, customTypes)}
                          isSealed={
                            inspectItem.status === 'planned' ||
                            inspectItem.status === 'completed'
                          }
                          showNewBadge={inspectItem.status === 'planned'}
                          onUnwrap={
                            !visitingFriend
                              ? () => {
                                  prevBookStatusRef.current[inspectItem.id] =
                                    inspectItem.status;
                                  handleChangeStatus(inspectItem.id, 'in_progress');
                                }
                              : undefined
                          }
                          onReseal={
                            !visitingFriend
                              ? () => {
                                  const restore =
                                    prevBookStatusRef.current[inspectItem.id];
                                  handleChangeStatus(
                                    inspectItem.id,
                                    restore === 'planned' ? 'planned' : 'completed'
                                  );
                                }
                              : undefined
                          }
                        />
                      </div>
                    ) : (
                      <div className="relative overflow-hidden shadow-[0_16px_36px_rgba(0,0,0,0.14)] dark:shadow-[0_16px_36px_rgba(0,0,0,0.55)]">
                        <Cover
                          title={inspectItem.title}
                          coverUrl={inspectItem.cover_url}
                          recordType={inspectItem.type}
                          categoryLabel={getTypeLabel(inspectItem.type, customTypes)}
                          gallery
                          className="h-[clamp(212px,30dvh,264px)] md:h-[min(56vh,430px)] w-auto aspect-[2/3]"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* 右侧：信息与操作区（移动端在封面下方，PC 端占 56% 独立滚动面板） */}
                <div
                  className={`flex-1 min-w-0 px-6 pb-3 md:px-10 md:py-8 md:overflow-y-auto flex flex-col items-center md:items-stretch md:justify-between md:gap-8 ${
                    !MEDIA_TYPE_SET.has(inspectItem.type) ? 'mb-auto md:mb-0' : ''
                  }`}
                >
                  <div className="w-full flex flex-col items-center md:items-start">
                    {/* 衬线大标题 + 极简大写副信息 */}
                    <div className="mt-3.5 md:mt-0 text-center md:text-left space-y-1 md:space-y-2.5 w-full">
                      <h3 className="font-serif text-[22px] md:text-4xl lg:text-[42px] leading-[1.2] md:leading-[1.12] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF] line-clamp-2 md:line-clamp-none">
                        {inspectItem.title}
                      </h3>
                      <p className="text-[11px] md:text-xs tracking-[0.14em] uppercase text-[#6B6963] dark:text-[#8E8D88]">
                        {[
                          visitingFriend || !MEDIA_TYPE_SET.has(inspectItem.type)
                            ? inspectItem.tier
                              ? `TIER ${inspectItem.tier}`
                              : null
                            : null,
                          inspectItem.completed_at?.slice(0, 4),
                          getTypeLabel(inspectItem.type, customTypes),
                          visitingFriend || !MEDIA_TYPE_SET.has(inspectItem.type)
                            ? getStatusLabel(inspectItem.type, inspectItem.status)
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>

                    {/* 品类扩展元数据（游戏平台/时长/白金、创作者等） */}
                    {(inspectItem.metadata?.platform ||
                      inspectItem.metadata?.play_hours != null ||
                      inspectItem.metadata?.all_achievements ||
                      (inspectItem.metadata?.creators &&
                        inspectItem.metadata.creators.length > 0)) && (
                      <div className="mt-3 md:mt-5 w-full flex flex-wrap items-center justify-center md:justify-start gap-x-5 gap-y-2 md:py-3.5 md:border-y md:border-black/[0.06] dark:md:border-white/[0.08]">
                        {inspectItem.metadata?.platform && (
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-[10px] tracking-[0.16em] uppercase text-[#8E8D88]">
                              平台
                            </span>
                            <span className="text-xs md:text-[13px] font-medium text-[#111111] dark:text-[#F4F3EF]">
                              {inspectItem.metadata.platform}
                            </span>
                          </div>
                        )}
                        {inspectItem.metadata?.play_hours != null && (
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-[10px] tracking-[0.16em] uppercase text-[#8E8D88]">
                              时长
                            </span>
                            <span className="text-xs md:text-[13px] font-medium tabular-nums text-[#111111] dark:text-[#F4F3EF]">
                              {inspectItem.metadata.play_hours} 小时
                            </span>
                          </div>
                        )}
                        {inspectItem.metadata?.all_achievements && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium tracking-[0.06em] bg-[#002FA7]/10 text-[#002FA7] dark:bg-[#4C7DFF]/15 dark:text-[#7FA4FF]">
                            ✦ 白金全成就
                          </span>
                        )}
                        {inspectItem.metadata?.creators &&
                          inspectItem.metadata.creators.length > 0 && (
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-[10px] tracking-[0.16em] uppercase text-[#8E8D88]">
                                创作者
                              </span>
                              <span className="text-xs md:text-[13px] text-[#3F3E3A] dark:text-[#C5C4BE]">
                                {inspectItem.metadata.creators.slice(0, 3).join(' / ')}
                              </span>
                            </div>
                          )}
                      </div>
                    )}

                    {inspectItem.tags && inspectItem.tags.length > 0 && (
                      <div className="mt-2 md:mt-4 flex flex-wrap justify-center md:justify-start gap-x-2.5 gap-y-1 text-[11px] md:text-xs tracking-[0.06em]">
                        {inspectItem.tags.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setInspectItem(null);
                              setTagFilter(t);
                              if (viewMode === 'stats') setViewMode('gallery');
                            }}
                            className="text-[#767570] dark:text-[#8E8D88] hover:text-[#002FA7] dark:hover:text-[#6B8FFF] transition-colors"
                          >
                            #{t}
                          </button>
                        ))}
                      </div>
                    )}

                    {inspectItem.notes && (
                      <div className="mt-2.5 md:mt-5 w-full max-w-xs md:max-w-none text-center md:text-left">
                        <button
                          type="button"
                          onClick={() => setNoteExpanded((v) => !v)}
                          className={`w-full text-[13px] md:text-[15px] leading-relaxed md:leading-[1.85] md:font-light text-[#4A4945] dark:text-[#B5B4AE] md:text-left transition-colors ${
                            noteExpanded
                              ? 'whitespace-pre-wrap'
                              : 'line-clamp-2 md:line-clamp-none md:whitespace-pre-wrap'
                          }`}
                        >
                          {inspectItem.notes}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* PC 端操作区（状态横向均分 + 评级圆环，位于右侧面板底部） */}
                  {!visitingFriend && MEDIA_TYPE_SET.has(inspectItem.type) && (
                    <div className="hidden md:block pt-6 border-t border-black/[0.06] dark:border-white/[0.08] space-y-4">
                      <div className="space-y-2">
                        <p className="text-[10px] tracking-[0.2em] uppercase text-[#8E8D88]">
                          STATUS
                        </p>
                        <div
                          role="group"
                          aria-label="快捷状态切换"
                          className="grid grid-cols-5 gap-2"
                        >
                          {QUICK_STATUSES.map((st) => {
                            const active = inspectItem.status === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  if (!active) handleChangeStatus(inspectItem.id, st);
                                }}
                                className={`min-h-[42px] px-3 rounded-full text-[13px] tracking-[0.04em] transition-all duration-150 ${
                                  active
                                    ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] font-medium shadow-sm'
                                    : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#5C5B57] dark:text-[#A1A09A] hover:bg-[#111111] hover:text-[#F7F6F2] dark:hover:bg-[#F4F3EF] dark:hover:text-[#111111]'
                                }`}
                              >
                                {getStatusLabel(inspectItem.type, st)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-[10px] tracking-[0.2em] uppercase text-[#8E8D88]">
                          TIER
                        </p>
                        <div
                          role="group"
                          aria-label="快捷评级"
                          className="flex items-center gap-2.5"
                        >
                          {TIER_LIST.map((tier) => {
                            const active = inspectItem.tier === tier;
                            return (
                              <button
                                key={tier}
                                type="button"
                                onClick={() =>
                                  handleChangeTier(inspectItem.id, active ? null : tier)
                                }
                                aria-pressed={active}
                                className={`w-11 h-11 rounded-full text-[14px] font-semibold tracking-[0.08em] transition-all duration-150 ${
                                  active
                                    ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] shadow-sm scale-105'
                                    : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#5C5B57] dark:text-[#A1A09A] hover:bg-[#111111] hover:text-[#F7F6F2] dark:hover:bg-[#F4F3EF] dark:hover:text-[#111111]'
                                }`}
                              >
                                {tier}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 移动端底部锚定控制台（一键状态 + 快捷评级）：锁死在抽屉底部，无论有无备注零抖动 */}
              {!visitingFriend && MEDIA_TYPE_SET.has(inspectItem.type) && (
                <div className="md:hidden shrink-0 px-6 pt-2 pb-3.5 space-y-2.5">
                  <div
                    role="group"
                    aria-label="快捷状态切换"
                    className="flex items-center justify-center gap-1.5 flex-wrap"
                  >
                    {QUICK_STATUSES.map((st) => {
                      const active = inspectItem.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            if (!active) handleChangeStatus(inspectItem.id, st);
                          }}
                          className={`min-h-[36px] px-3 rounded-full text-[12px] tracking-[0.04em] transition-colors ${
                            active
                              ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111] font-medium'
                              : 'bg-black/[0.04] dark:bg-white/[0.07] text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                          }`}
                        >
                          {getStatusLabel(inspectItem.type, st)}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    role="group"
                    aria-label="快捷评级"
                    className="flex items-center justify-center gap-2"
                  >
                    {TIER_LIST.map((tier) => {
                      const active = inspectItem.tier === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() =>
                            handleChangeTier(inspectItem.id, active ? null : tier)
                          }
                          aria-pressed={active}
                          className={`min-w-[40px] min-h-[36px] rounded-full text-[12px] font-semibold tracking-[0.08em] transition-colors ${
                            active
                              ? 'bg-[#111111] text-[#F7F6F2] dark:bg-[#F4F3EF] dark:text-[#111111]'
                              : 'bg-black/[0.04] dark:bg-white/[0.07] text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                          }`}
                        >
                          {tier}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 底部固定操作栏：EDIT · 页码 · SHARE 三段对称 */}
              {!visitingFriend ? (
                <div className="shrink-0 border-t border-black/[0.06] dark:border-white/[0.08] px-6 md:px-10 pt-2.5 md:py-3.5 pb-[calc(0.85rem+env(safe-area-inset-bottom))] grid grid-cols-3 items-center">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectItem;
                      setInspectItem(null);
                      setNoteExpanded(false);
                      setEditing(target);
                      setModalOpen(true);
                    }}
                    className="justify-self-start inline-flex items-center gap-2 py-2 text-[11px] tracking-[0.2em] uppercase text-[#111111]/75 dark:text-white/75 hover:text-[#002FA7] dark:hover:text-[#4C7DFF] transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5 stroke-[1.6]" />
                    Edit
                  </button>
                  <span className="justify-self-center text-[11px] tabular-nums tracking-[0.14em] text-[#8E8D88]">
                    {(() => {
                      const idx = filtered.findIndex((r) => r.id === inspectItem.id);
                      return idx >= 0 && filtered.length > 1
                        ? `${idx + 1} / ${filtered.length}`
                        : '';
                    })()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectItem;
                      setInspectItem(null);
                      setNoteExpanded(false);
                      setShareTarget({
                        type: 'item',
                        id: target.id,
                        label: target.title,
                      });
                    }}
                    className="justify-self-end inline-flex items-center gap-2 py-2 text-[11px] tracking-[0.2em] uppercase text-[#111111]/75 dark:text-white/75 hover:text-[#002FA7] dark:hover:text-[#4C7DFF] transition-colors"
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
              ) : filtered.length > 1 ? (
                <div className="shrink-0 border-t border-black/[0.06] dark:border-white/[0.08] px-6 pt-2.5 pb-[calc(0.85rem+env(safe-area-inset-bottom))] flex items-center justify-center">
                  <span className="text-[11px] tabular-nums tracking-[0.14em] text-[#8E8D88]">
                    {`${filtered.findIndex((r) => r.id === inspectItem.id) + 1} / ${filtered.length}`}
                  </span>
                </div>
              ) : null}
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
                className="w-8 h-8 flex items-center justify-center text-[#6B6963]"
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
                    className="px-2.5 py-1 text-[11px] border border-black/10 dark:border-white/15 text-[#6B6963] hover:text-[#111111] dark:hover:text-white"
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
          open={customTypeOpen && !visitingFriend}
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
        previewRecord={
          shareTarget?.type === 'item' && shareTarget.id
            ? (records.find((r) => r.id === shareTarget.id) ?? null)
            : null
        }
        ownerName={displayName}
        customTypes={customTypes}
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
                metadata: {
                  cycle_intensity: quickCycleIntensity,
                  ...(quickCycleSymptoms.length > 0
                    ? { cycle_symptoms: quickCycleSymptoms }
                    : {}),
                },
              });
              // 计算距上次间隔天数并给出即时反馈
              const prevDates = records
                .filter(
                  (r) =>
                    r.type === `custom:${activeCustomType.id}` &&
                    r.completed_at &&
                    r.completed_at < today
                )
                .map((r) => r.completed_at as string)
                .sort();
              const lastDate = prevDates[prevDates.length - 1];
              let feedback = '已记录今天';
              if (lastDate) {
                const gap = Math.round(
                  (Date.parse(today) - Date.parse(lastDate)) / 86_400_000
                );
                if (gap > 0) {
                  feedback =
                    gap >= 21 && gap <= 35
                      ? `已记录今天 · 距上次 ${gap} 天，处于正常区间`
                      : `已记录今天 · 距上次 ${gap} 天`;
                }
              }
              setP1Toast(feedback);
              window.setTimeout(() => setP1Toast(null), 4000);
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
                className="w-8 h-8 flex items-center justify-center text-[#6B6963]"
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

            {/* 强度 1–5 */}
            <div className="space-y-2">
              <span className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
                强度 (1–5)
              </span>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setQuickCycleIntensity(lv)}
                    className={`flex-1 h-9 rounded-lg text-xs tabular-nums border transition-colors ${
                      quickCycleIntensity === lv
                        ? 'bg-[#111111] text-[#F7F6F2] border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
                        : 'border-black/12 dark:border-white/15 text-[#767570]'
                    }`}
                  >
                    {lv}
                  </button>
                ))}
              </div>
            </div>

            {/* 症状标签 */}
            <div className="space-y-2">
              <span className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
                症状标签
              </span>
              <div className="flex flex-wrap gap-1.5">
                {['正常', '痛经', '疲惫', '情绪波动', '头痛', '失眠'].map((sym) => {
                  const active = quickCycleSymptoms.includes(sym);
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() =>
                        setQuickCycleSymptoms((prev) =>
                          active ? prev.filter((x) => x !== sym) : [...prev, sym]
                        )
                      }
                      className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
                        active
                          ? 'bg-[#111111] text-[#F7F6F2] border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
                          : 'border-black/12 dark:border-white/15 text-[#767570]'
                      }`}
                    >
                      {sym}
                    </button>
                  );
                })}
              </div>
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

      {p1Toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-full bg-[#111111]/92 dark:bg-[#F4F3EF]/95 text-[#F7F6F2] dark:text-[#111111] backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.22)] text-xs tracking-[0.06em] whitespace-nowrap"
        >
          {p1Toast}
        </div>
      )}
    </div>
  );
}
