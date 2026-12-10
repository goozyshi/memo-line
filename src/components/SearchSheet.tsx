'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Cover } from './Cover';
import {
  RECORD_TYPES,
  TIER_LIST,
  getStatusLabel,
  getTypeLabel,
  type CustomType,
  type RecordStatus,
  type RecordType,
  type Tier,
  type TimelineRecord,
} from '@/lib/types';

const RECENT_QUERIES_KEY = 'memo-line:recent-search-queries';
const RECENT_VIEWED_KEY = 'memo-line:recent-viewed-ids';

interface SearchSheetProps {
  open: boolean;
  records: TimelineRecord[];
  customTypes: CustomType[];
  initialStatus?: RecordStatus | 'all';
  initialTag?: string | null;
  onClose: () => void;
  onSelectRecord: (record: TimelineRecord) => void;
}

const STATUS_OPTIONS: { id: RecordStatus | 'all'; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'planned', label: '想看' },
  { id: 'in_progress', label: '在追' },
  { id: 'completed', label: '已完成' },
  { id: 'revisited', label: '重温' },
];

export function SearchSheet({
  open,
  records,
  customTypes,
  initialStatus = 'all',
  initialTag = null,
  onClose,
  onSelectRecord,
}: SearchSheetProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RecordStatus | 'all'>(initialStatus);
  const [typeFilter, setTypeFilter] = useState<RecordType | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<Tier | 'all'>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string | null>(initialTag);
  const [recentQueries, setRecentQueries] = useState<string[]>([]);
  const [recentViewedIds, setRecentViewedIds] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    try {
      const rq = JSON.parse(localStorage.getItem(RECENT_QUERIES_KEY) || '[]');
      const rv = JSON.parse(localStorage.getItem(RECENT_VIEWED_KEY) || '[]');
      if (Array.isArray(rq)) setRecentQueries(rq.slice(0, 5));
      if (Array.isArray(rv)) setRecentViewedIds(rv.slice(0, 5));
    } catch {
      // ignore storage errors
    }
  }, [open]);

  const recordRecentSelection = (item: TimelineRecord) => {
    if (typeof window === 'undefined') return;
    const q = query.trim();
    if (q) {
      const nextQ = [q, ...recentQueries.filter((x) => x !== q)].slice(0, 5);
      setRecentQueries(nextQ);
      try {
        localStorage.setItem(RECENT_QUERIES_KEY, JSON.stringify(nextQ));
      } catch {}
    }
    const nextV = [item.id, ...recentViewedIds.filter((x) => x !== item.id)].slice(0, 5);
    setRecentViewedIds(nextV);
    try {
      localStorage.setItem(RECENT_VIEWED_KEY, JSON.stringify(nextV));
    } catch {}
  };

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const cycleTypeKeys = useMemo(
    () => new Set(customTypes.filter((c) => c.is_cycle).map((c) => `custom:${c.id}`)),
    [customTypes]
  );

  const nonCycleCustomTypes = useMemo(
    () => customTypes.filter((c) => !c.is_cycle),
    [customTypes]
  );

  const searchableRecords = useMemo(
    () => records.filter((r) => !cycleTypeKeys.has(r.type)),
    [records, cycleTypeKeys]
  );

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const r of searchableRecords) {
      const dateStr = r.completed_at || r.created_at?.slice(0, 10) || '';
      const y = dateStr.slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [searchableRecords]);

  const topTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of searchableRecords) {
      for (const raw of r.tags ?? []) {
        const t = raw.trim();
        if (!t) continue;
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14)
      .map(([tag]) => tag);
  }, [searchableRecords]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return searchableRecords.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (tierFilter !== 'all' && r.tier !== tierFilter) return false;
      if (yearFilter !== 'all') {
        const dateStr = r.completed_at || r.created_at?.slice(0, 10) || '';
        if (!dateStr.startsWith(yearFilter)) return false;
      }
      if (tagFilter && !(r.tags ?? []).includes(tagFilter)) return false;
      if (q) {
        const creators = (r.metadata?.creators ?? []).join(' ');
        const hay = `${r.title} ${r.notes ?? ''} ${(r.tags ?? []).join(' ')} ${creators}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [searchableRecords, query, statusFilter, typeFilter, tierFilter, yearFilter, tagFilter]);

  const recentViewedRecords = useMemo(() => {
    const map = new Map(searchableRecords.map((r) => [r.id, r]));
    return recentViewedIds
      .map((id) => map.get(id))
      .filter((r): r is TimelineRecord => Boolean(r));
  }, [searchableRecords, recentViewedIds]);

  const hasActiveFilter =
    Boolean(query.trim()) ||
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    tierFilter !== 'all' ||
    yearFilter !== 'all' ||
    Boolean(tagFilter);

  if (!open) return null;

  const chipClass = (active: boolean) =>
    `min-h-[36px] px-3 py-1.5 text-xs border transition-colors motion-reduce:transition-none shrink-0 ${
      active
        ? 'bg-[#111111] text-[#F7F6F2] border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-medium'
        : 'border-black/15 dark:border-white/15 text-[#4A4945] dark:text-[#C8C7C2] hover:border-[#111111] dark:hover:border-white'
    }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="检索档案"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-md"
    >
      <div className="w-full max-w-md h-[90dvh] sm:h-[82dvh] rounded-t-[28px] sm:rounded-[24px] bg-[#F7F6F2] dark:bg-[#121214] text-[#111111] dark:text-[#F4F3EF] flex flex-col overflow-hidden shadow-2xl">
        {/* 顶部搜索栏 */}
        <div className="px-5 pt-4 pb-3 border-b border-black/[0.08] dark:border-white/[0.10] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-[0.2em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
              Search &amp; Filter
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭搜索"
              className="w-11 h-11 -mr-2.5 flex items-center justify-center text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF] transition-colors"
            >
              <X className="w-5 h-5 stroke-[1.6]" />
            </button>
          </div>

          <div className="relative flex items-center">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-[#5C5B57] dark:text-[#A1A09A] absolute left-3 pointer-events-none"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="检索标题、备注、标签或创作者..."
              aria-label="检索标题、备注、标签或创作者"
              className="w-full h-11 pl-10 pr-10 text-sm bg-black/[0.04] dark:bg-white/[0.06] border border-black/12 dark:border-white/15 outline-none focus:border-[#002FA7] dark:focus:border-[#4C7DFF] transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="清空搜索词"
                className="w-11 h-11 absolute right-0 flex items-center justify-center text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 筛选条件 + 结果滚动区 */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {/* 智能状态 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                智能状态
              </span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setStatusFilter('all');
                    setTypeFilter('all');
                    setYearFilter('all');
                    setTagFilter(null);
                  }}
                  className="text-xs text-[#002FA7] dark:text-[#6B8FFF] font-medium py-1 px-1.5"
                >
                  重置全部
                </button>
              )}
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={chipClass(statusFilter === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 分类 */}
          <div className="space-y-2">
            <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
              分类
            </span>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className={chipClass(typeFilter === 'all')}
              >
                全部
              </button>
              {RECORD_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTypeFilter(t.id)}
                  className={chipClass(typeFilter === t.id)}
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
                    onClick={() => setTypeFilter(key)}
                    className={chipClass(typeFilter === key)}
                  >
                    {ct.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 年份 */}
          {availableYears.length > 0 && (
            <div className="space-y-2">
              <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                年份
              </span>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setYearFilter('all')}
                  className={chipClass(yearFilter === 'all')}
                >
                  全部
                </button>
                {availableYears.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setYearFilter(y)}
                    className={chipClass(yearFilter === y)}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 评级过滤 */}
          <div className="space-y-2">
            <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
              评级
            </span>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setTierFilter('all')}
                className={chipClass(tierFilter === 'all')}
              >
                全部
              </button>
              {TIER_LIST.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTierFilter(tierFilter === t ? 'all' : t)}
                  className={chipClass(tierFilter === t)}
                >
                  {t} 级
                </button>
              ))}
            </div>
          </div>

          {/* 最近搜索 / 最近浏览 */}
          {!hasActiveFilter &&
            (recentQueries.length > 0 || recentViewedRecords.length > 0) && (
              <div className="space-y-2.5">
                {recentQueries.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                      最近搜索
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {recentQueries.map((rq) => (
                        <button
                          key={rq}
                          type="button"
                          onClick={() => setQuery(rq)}
                          className="px-2.5 py-1 rounded-full text-xs bg-black/[0.045] dark:bg-white/[0.07] text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]"
                        >
                          {rq}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {recentViewedRecords.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                      最近浏览
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {recentViewedRecords.map((rv) => (
                        <button
                          key={rv.id}
                          type="button"
                          onClick={() => {
                            recordRecentSelection(rv);
                            onClose();
                            onSelectRecord(rv);
                          }}
                          className="max-w-[160px] truncate px-2.5 py-1 rounded-full text-xs border border-black/10 dark:border-white/15 text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]"
                        >
                          {rv.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* 高频标签 */}
          {topTags.length > 0 && (
            <div className="space-y-2">
              <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                标签
              </span>
              <div className="flex flex-wrap gap-2">
                {topTags.map((tag) => {
                  const active = tagFilter === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTagFilter(active ? null : tag)}
                      className={chipClass(active)}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 结果列表 */}
          <div className="pt-3 border-t border-black/[0.08] dark:border-white/[0.10] space-y-2">
            <div className="flex items-center justify-between text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
              <span>RESULTS</span>
              <span className="tabular-nums">{results.length} 条记录</span>
            </div>

            {results.length === 0 ? (
              <div className="py-12 text-center space-y-1.5">
                <p className="text-sm text-[#5C5B57] dark:text-[#A1A09A]">
                  没有找到符合条件的记录
                </p>
                <p className="text-xs text-[#767570] dark:text-[#8E8D88]">
                  尝试更换关键词或放宽筛选条件
                </p>
              </div>
            ) : (
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {results.slice(0, 60).map((item) => {
                  const typeLabel = getTypeLabel(item.type, customTypes);
                  const statusLabel = getStatusLabel(item.type, item.status);
                  const dateLabel = item.completed_at?.slice(0, 10) || item.created_at?.slice(0, 10) || '';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        recordRecentSelection(item);
                        onClose();
                        onSelectRecord(item);
                      }}
                      className="w-full py-3 flex items-center gap-3.5 text-left group hover:opacity-80 transition-opacity"
                    >
                      <Cover
                        title={item.title}
                        coverUrl={item.cover_url}
                        recordType={item.type}
                        categoryLabel={typeLabel}
                        gallery
                        className="w-11 aspect-[2/3] shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-sm font-medium truncate text-[#111111] dark:text-[#F4F3EF]">
                            {item.title}
                          </p>
                          {item.tier && (
                            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#002FA7] dark:text-[#6B8FFF] shrink-0">
                              {item.tier}级
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5C5B57] dark:text-[#A1A09A] truncate">
                          {[typeLabel, statusLabel, dateLabel].filter(Boolean).join(' · ')}
                        </p>
                        {item.notes && (
                          <p className="text-xs text-[#767570] dark:text-[#8E8D88] truncate">
                            {item.notes}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
