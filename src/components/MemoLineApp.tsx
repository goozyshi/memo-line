'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, LogOut, Plus, Search, Share2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AuthGate } from './AuthGate';
import { Cover } from './Cover';
import { CustomTypeModal } from './CustomTypeModal';
import { RecordModal } from './RecordModal';
import { ShareModal } from './ShareModal';
import { StatsView } from './StatsView';
import { TierBoard } from './TierBoard';
import {
  RECORD_TYPES,
  STATUS_META,
  TIER_LIST,
  TIER_META,
  getStatusLabel,
  getTypeColor,
  getTypeLabel,
  recordsToCsv,
  type CustomType,
  type RecordStatus,
  type RecordType,
  type Tier,
  type TimelineRecord,
} from '@/lib/types';

export function MemoLineApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [records, setRecords] = useState<TimelineRecord[]>([]);
  const [customTypes, setCustomTypes] = useState<CustomType[]>([]);
  const [loading, setLoading] = useState(false);

  const [viewMode, setViewMode] = useState<'timeline' | 'tier' | 'stats'>('timeline');
  const [typeFilter, setTypeFilter] = useState<RecordType | 'all'>('all');
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<RecordStatus | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<Tier | 'all'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [customTypeOpen, setCustomTypeOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [editing, setEditing] = useState<TimelineRecord | null>(null);
  const [shareTarget, setShareTarget] = useState<{
    type: 'item' | 'timeline';
    id?: string | null;
    label: string;
  } | null>(null);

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
    setRecords((recRes.data as TimelineRecord[]) ?? []);
    if (!ctRes.error) {
      setCustomTypes((ctRes.data as CustomType[]) ?? []);
    }
    setLoading(false);
  }, []);

  const checkSession = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    setUserId(user?.id ?? null);
    setAuthChecked(true);
    if (user) {
      fetchAll();
    }
  }, [fetchAll]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const cycleTypeKeys = useMemo(
    () => new Set(customTypes.filter((c) => c.is_cycle).map((c) => `custom:${c.id}`)),
    [customTypes]
  );

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return records.filter((r) => {
      if (viewMode === 'tier' && cycleTypeKeys.has(r.type)) return false;
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (viewMode === 'timeline' && statusFilter !== 'all' && r.status !== statusFilter) {
        return false;
      }
      if (viewMode === 'timeline' && tierFilter !== 'all' && r.tier !== tierFilter) {
        return false;
      }
      if (q) {
        const hay = `${r.title} ${r.notes ?? ''} ${(r.tags ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, typeFilter, keyword, statusFilter, tierFilter, viewMode, cycleTypeKeys]);

  const grouped = useMemo(() => {
    const map = new Map<string, TimelineRecord[]>();
    for (const item of filtered) {
      const dateStr = item.completed_at || item.created_at?.slice(0, 10) || '';
      const key = dateStr ? dateStr.slice(0, 7) : '未设日期';
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const activeCustomType = useMemo(
    () => customTypes.find((c) => `custom:${c.id}` === typeFilter) ?? null,
    [customTypes, typeFilter]
  );

  const activeAccentColor = useMemo(
    () => (typeFilter === 'all' ? '#0071e3' : getTypeColor(typeFilter, customTypes)),
    [typeFilter, customTypes]
  );

  async function handleSave(payload: Omit<TimelineRecord, 'id'> & { id?: string }) {
    if (!userId) return;
    const supabase = createClient();
    const { id, ...rest } = payload;
    if (id) {
      await supabase.from('records').update(rest).eq('id', id);
    } else {
      await supabase.from('records').insert({ ...rest, user_id: userId });
    }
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
    const supabase = createClient();
    await supabase.from('records').delete().eq('id', id);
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
    setExportMenuOpen(false);
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserId(null);
    setRecords([]);
    setCustomTypes([]);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[#6e6e73] dark:text-[#98989d]">
        加载中...
      </div>
    );
  }

  if (!userId) {
    return <AuthGate onAuthenticated={checkSession} />;
  }

  return (
    <div className="min-h-screen pb-28">
      <header className="sticky top-0 z-30 bg-[#f5f5f7]/80 dark:bg-black/80 backdrop-blur-xl border-b border-black/6 dark:border-white/10 pt-[env(safe-area-inset-top)]">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[16px] font-semibold tracking-tight truncate">
              Memo Line
            </span>
          </div>

          <div
            role="tablist"
            aria-label="视图切换"
            className="inline-flex items-center p-0.5 rounded-xl bg-black/[0.06] dark:bg-white/[0.10]"
          >
            {(
              [
                { id: 'timeline', label: '时间线' },
                { id: 'tier', label: '节奏榜' },
                { id: 'stats', label: '统计' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={viewMode === tab.id}
                onClick={() => {
                  setViewMode(tab.id);
                  if (tab.id === 'tier' && (typeFilter === 'all' || cycleTypeKeys.has(typeFilter))) {
                    const firstNonCycle = records.find((r) => !cycleTypeKeys.has(r.type))?.type;
                    setTypeFilter(firstNonCycle ?? 'movie_tv');
                  }
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-[10px] text-xs font-medium transition ${
                  viewMode === tab.id
                    ? 'bg-white dark:bg-[#2c2c2e] text-[#1d1d1f] dark:text-white shadow-xs'
                    : 'text-[#6e6e73] dark:text-[#98989d]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center relative">
            <button
              type="button"
              onClick={() =>
                setShareTarget({ type: 'timeline', id: null, label: '完整时间线' })
              }
              aria-label="分享时间线"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#6e6e73] dark:text-[#98989d] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Share2 className="w-[17px] h-[17px]" />
            </button>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              aria-label="导出数据"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#6e6e73] dark:text-[#98989d] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Download className="w-[17px] h-[17px]" />
            </button>
            {exportMenuOpen && (
              <div className="absolute right-8 top-11 z-40 w-32 rounded-2xl bg-white/95 dark:bg-[#2c2c2e]/95 backdrop-blur-xl shadow-lg border border-black/10 dark:border-white/15 p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      JSON.stringify(records, null, 2),
                      'application/json',
                      'json'
                    )
                  }
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10"
                >
                  导出 JSON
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
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10"
                >
                  导出 CSV
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              aria-label="退出登录"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#6e6e73] dark:text-[#98989d] hover:bg-black/5 dark:hover:bg-white/10"
            >
              <LogOut className="w-[17px] h-[17px]" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-4 space-y-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`min-h-[34px] px-3.5 rounded-full text-[13px] font-medium shrink-0 transition ${
                typeFilter === 'all'
                  ? 'bg-[#1d1d1f] text-white dark:bg-white dark:text-[#1d1d1f]'
                  : 'bg-white dark:bg-[#1c1c1e] text-[#6e6e73] dark:text-[#aeaeb2] border border-black/6 dark:border-white/10'
              }`}
            >
              全部
            </button>
            {RECORD_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`min-h-[34px] px-3.5 rounded-full text-[13px] font-medium shrink-0 transition ${
                  typeFilter === t.id
                    ? 'bg-[#1d1d1f] text-white dark:bg-white dark:text-[#1d1d1f]'
                    : 'bg-white dark:bg-[#1c1c1e] text-[#6e6e73] dark:text-[#aeaeb2] border border-black/6 dark:border-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
            {customTypes.map((ct) => {
              const key = `custom:${ct.id}`;
              const active = typeFilter === key;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => setTypeFilter(key)}
                  className={`min-h-[34px] px-3.5 rounded-full text-[13px] font-medium shrink-0 inline-flex items-center gap-1.5 transition ${
                    active
                      ? 'text-white'
                      : 'bg-white dark:bg-[#1c1c1e] text-[#6e6e73] dark:text-[#aeaeb2] border border-black/6 dark:border-white/10'
                  }`}
                  style={active ? { backgroundColor: ct.color } : undefined}
                >
                  {!active && (
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: ct.color }}
                    />
                  )}
                  {ct.name}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setCustomTypeOpen(true)}
              className="min-h-[34px] px-3 rounded-full text-[13px] font-medium shrink-0 border border-dashed border-black/15 dark:border-white/20 text-[#6e6e73] dark:text-[#aeaeb2] hover:text-[#1d1d1f] dark:hover:text-white"
            >
              + 分类
            </button>
          </div>

          {viewMode !== 'stats' && (
            <div className="relative">
              <Search className="w-4 h-4 text-[#6e6e73] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜索标题、标签、备注..."
                className="w-full min-h-[42px] rounded-xl bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/10 pl-10 pr-4 text-[15px] outline-none focus:ring-2 focus:ring-[#0071e3]/35"
              />
            </div>
          )}

          {viewMode === 'timeline' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(['all', 'completed', 'in_progress', 'planned', 'revisited', 'dropped'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`min-h-[32px] px-3 rounded-full text-xs font-medium shrink-0 transition ${
                      statusFilter === st
                        ? 'bg-[#0071e3] dark:bg-[#0a84ff] text-white'
                        : 'bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/10 text-[#6e6e73] dark:text-[#aeaeb2]'
                    }`}
                  >
                    {st === 'all'
                      ? '全状态'
                      : getStatusLabel(typeFilter === 'all' ? 'movie_tv' : typeFilter, st)}
                  </button>
                )
              )}
              <span className="w-px h-4 bg-black/10 dark:bg-white/15 mx-1 shrink-0" />
              {TIER_LIST.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTierFilter(tierFilter === t ? 'all' : t)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold shrink-0 transition ${
                    tierFilter === t
                      ? TIER_META[t].pillClass
                      : 'bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/10 text-[#6e6e73] dark:text-[#aeaeb2]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading && records.length === 0 ? (
          <p className="text-center text-sm text-[#6e6e73] dark:text-[#98989d] py-16">
            加载记录中...
          </p>
        ) : viewMode === 'stats' ? (
          <StatsView
            records={filtered}
            accentColor={activeAccentColor}
            activeCustomType={activeCustomType}
            onSelectRecord={(item) => {
              setEditing(item);
              setModalOpen(true);
            }}
          />
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 space-y-3">
            <p className="text-sm text-[#6e6e73] dark:text-[#98989d]">还没有记录</p>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-full bg-[#0071e3] dark:bg-[#0a84ff] text-white px-5 text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              记下第一笔
            </button>
          </div>
        ) : viewMode === 'tier' ? (
          <TierBoard
            records={filtered}
            onChangeTier={handleChangeTier}
            onSelectRecord={(item) => {
              setEditing(item);
              setModalOpen(true);
            }}
          />
        ) : (
          <div className="space-y-6">
            {grouped.map(([month, items]) => (
              <section key={month} className="space-y-2.5">
                <h2 className="text-xs font-semibold tracking-wider text-[#6e6e73] dark:text-[#98989d] px-1">
                  {month}
                </h2>
                <div className="space-y-2">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setEditing(item);
                        setModalOpen(true);
                      }}
                      className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white dark:bg-[#1c1c1e] border border-black/6 dark:border-white/10 hover:border-black/15 dark:hover:border-white/20 cursor-pointer transition"
                    >
                      <Cover
                        title={item.title}
                        coverUrl={item.cover_url}
                        className={item.type === 'music' ? 'w-14 h-14' : 'w-12 h-16'}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-medium text-[15px] leading-snug truncate max-w-full">
                            {item.title}
                          </h3>
                          {item.tier && (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold leading-none ${TIER_META[item.tier].pillClass}`}
                            >
                              {item.tier}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${STATUS_META[item.status].badgeClass}`}
                          >
                            {getStatusLabel(item.type, item.status)}
                          </span>
                        </div>

                        {item.notes && (
                          <p className="mt-1 text-[13px] text-[#6e6e73] dark:text-[#aeaeb2] line-clamp-2">
                            {item.notes}
                          </p>
                        )}

                        <div className="mt-1.5 flex items-center gap-2 text-xs text-[#6e6e73] dark:text-[#98989d]">
                          <span>{getTypeLabel(item.type, customTypes)}</span>
                          {item.completed_at && <span>· {item.completed_at}</span>}
                          {item.tags?.slice(0, 3).map((tag) => (
                            <span key={tag}>#{tag}</span>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShareTarget({
                            type: 'item',
                            id: item.id,
                            label: item.title,
                          });
                        }}
                        aria-label={`分享 ${item.title}`}
                        className="w-10 h-10 -mr-1.5 -mt-1 rounded-full flex items-center justify-center text-[#6e6e73] dark:text-[#98989d] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      <button
        type="button"
        onClick={() => {
          setEditing(null);
          setModalOpen(true);
        }}
        aria-label="新增记录"
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-6 z-40 w-14 h-14 rounded-full bg-[#0071e3] dark:bg-[#0a84ff] text-white shadow-lg shadow-[#0071e3]/30 flex items-center justify-center hover:scale-105 active:scale-95 transition"
      >
        <Plus className="w-6 h-6" />
      </button>

      <RecordModal
        open={modalOpen}
        initial={editing}
        defaultType={typeFilter === 'all' ? 'movie_tv' : typeFilter}
        customTypes={customTypes}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        onDelete={handleDelete}
      />

      <CustomTypeModal
        open={customTypeOpen}
        customTypes={customTypes}
        onClose={() => setCustomTypeOpen(false)}
        onCreate={handleCreateCustomType}
        onDelete={handleDeleteCustomType}
      />

      <ShareModal
        open={Boolean(shareTarget)}
        targetType={shareTarget?.type ?? 'item'}
        targetId={shareTarget?.id ?? null}
        targetLabel={shareTarget?.label ?? ''}
        onClose={() => setShareTarget(null)}
      />
    </div>
  );
}
