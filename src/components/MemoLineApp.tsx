'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, LogOut, Plus, Search, Share2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { AuthGate } from './AuthGate';
import { Cover } from './Cover';
import { RecordModal } from './RecordModal';
import { ShareModal } from './ShareModal';
import {
  STATUS_META,
  TIER_LIST,
  TIER_META,
  type RecordStatus,
  type Tier,
  type TimelineRecord,
} from '@/lib/types';

export function MemoLineApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [records, setRecords] = useState<TimelineRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<RecordStatus | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<Tier | 'all'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TimelineRecord | null>(null);
  const [shareTarget, setShareTarget] = useState<{
    type: 'item' | 'timeline';
    id?: string | null;
    label: string;
  } | null>(null);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from('records')
      .select('*')
      .order('completed_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });
    setRecords((data as TimelineRecord[]) ?? []);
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
      fetchRecords();
    }
  }, [fetchRecords]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (tierFilter !== 'all' && r.tier !== tierFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.notes ?? ''} ${(r.tags ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, keyword, statusFilter, tierFilter]);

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

  async function handleSave(payload: Omit<TimelineRecord, 'id'> & { id?: string }) {
    if (!userId) return;
    const supabase = createClient();
    const { id, ...rest } = payload;
    if (id) {
      await supabase.from('records').update(rest).eq('id', id);
    } else {
      await supabase.from('records').insert({ ...rest, user_id: userId });
    }
    await fetchRecords();
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    await supabase.from('records').delete().eq('id', id);
    await fetchRecords();
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(records, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `memo-line-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserId(null);
    setRecords([]);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-400">
        加载中...
      </div>
    );
  }

  if (!userId) {
    return <AuthGate onAuthenticated={checkSession} />;
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 pb-24">
      <header className="sticky top-0 z-30 bg-zinc-50/85 dark:bg-zinc-950/85 backdrop-blur-md border-b border-zinc-200/70 dark:border-zinc-800/70">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-semibold tracking-tight">Memo Line</span>
            <span className="text-xs text-zinc-400">{records.length}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setShareTarget({ type: 'timeline', id: null, label: '完整时间线' })
              }
              title="分享时间线"
              className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={exportJson}
              title="导出 JSON"
              className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="退出登录"
              className="p-2 rounded-lg text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-4 space-y-5">
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索标题、标签、备注..."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-10 pr-4 py-2 text-sm outline-none focus:border-zinc-400"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['all', 'completed', 'in_progress', 'planned', 'revisited', 'dropped'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition ${
                    statusFilter === st
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {st === 'all' ? '全部' : STATUS_META[st].label}
                </button>
              )
            )}
            <span className="w-px h-4 bg-zinc-200 dark:bg-zinc-800 mx-1 shrink-0" />
            {TIER_LIST.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTierFilter(tierFilter === t ? 'all' : t)}
                className={`w-7 h-7 rounded-lg text-xs font-bold shrink-0 transition ${
                  tierFilter === t
                    ? TIER_META[t].pillClass
                    : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {loading && records.length === 0 ? (
          <p className="text-center text-sm text-zinc-400 py-16">加载记录中...</p>
        ) : grouped.length === 0 ? (
          <div className="text-center py-20 space-y-3">
            <p className="text-sm text-zinc-400">还没有记录</p>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2 text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              记下第一笔
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {grouped.map(([month, items]) => (
              <section key={month} className="space-y-2.5">
                <h2 className="text-xs font-semibold tracking-wider text-zinc-400 px-1">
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
                      className="group flex items-start gap-3.5 p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800/80 hover:border-zinc-300 dark:hover:border-zinc-700 cursor-pointer transition"
                    >
                      <Cover
                        title={item.title}
                        coverUrl={item.cover_url}
                        className="w-12 h-16"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium text-sm truncate">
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
                            {STATUS_META[item.status].label}
                          </span>
                        </div>

                        {item.notes && (
                          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                            {item.notes}
                          </p>
                        )}

                        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-zinc-400">
                          {item.completed_at && <span>{item.completed_at}</span>}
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
                        title="分享此条"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
                      >
                        <Share2 className="w-3.5 h-3.5" />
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
        className="fixed bottom-6 right-6 z-40 w-13 h-13 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition"
      >
        <Plus className="w-6 h-6" />
      </button>

      <RecordModal
        open={modalOpen}
        initial={editing}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        onDelete={handleDelete}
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
