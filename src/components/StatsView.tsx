'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Cover } from './Cover';
import {
  RECORD_TYPE_LABEL,
  type CustomType,
  type TimelineRecord,
} from '@/lib/types';

interface StatsViewProps {
  records: TimelineRecord[];
  accentColor: string;
  activeCustomType?: CustomType | null;
  readOnly?: boolean;
  onSelectRecord: (record: TimelineRecord) => void;
}

type FilterKey = 'all' | 'movie_tv' | 'book' | 'game' | 'music' | 'photo';

interface Palette {
  label: string;
  levels: [string, string, string, string];
  textAccent: string;
}

const PALETTES: Record<FilterKey, Palette> = {
  all: {
    label: '全部',
    // 暖灰白 -> 亚麻灰 -> 暖褐灰 -> 深墨褐（与评级色系统一）
    levels: ['#DED9D0', '#B0A79A', '#6E655A', '#2B2723'],
    textAccent: '#2B2723',
  },
  movie_tv: {
    label: '影视',
    // 冰蓝 -> 矢车菊 -> 靛蓝 -> 克莱因深蓝
    levels: ['#CEDAF6', '#7A9BE8', '#2C56C4', '#002FA7'],
    textAccent: '#002FA7',
  },
  book: {
    label: '书籍',
    // 裸粉 -> 陶土 -> 砖红 -> 深勃艮第
    levels: ['#F0D6CE', '#DB8E7A', '#B44B34', '#6E1F14'],
    textAccent: '#9E3824',
  },
  game: {
    label: '游戏',
    // 浅薰衣草 -> 柔紫 -> 深靛 -> 午夜紫
    levels: ['#DCD9F6', '#948BD9', '#574CB8', '#2C2273'],
    textAccent: '#483DA3',
  },
  music: {
    label: '音乐',
    // 浅玫瑰 -> 珊瑚粉 -> 莓红 -> 深酒红
    levels: ['#F2D2DC', '#DF8CA7', '#B34368', '#6B1734'],
    textAccent: '#9A2E52',
  },
  photo: {
    label: '摄影',
    // 雾青 -> 鼠尾草 -> 松绿 -> 深墨绿
    levels: ['#D3E0D7', '#8FB09C', '#4A735B', '#1F3E2D'],
    textAccent: '#2F5B43',
  },
};

const FILTER_KEYS: FilterKey[] = ['all', 'movie_tv', 'book', 'game', 'music', 'photo'];

function toLocalISO(d: Date): string {
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 10);
}

function getDotColor(count: number, palette: Palette, customAccent?: string): string | undefined {
  if (count <= 0) return undefined;
  if (customAccent) {
    return customAccent;
  }
  if (count === 1) return palette.levels[0];
  if (count === 2) return palette.levels[1];
  if (count === 3) return palette.levels[2];
  return palette.levels[3];
}

export function StatsView({
  records,
  accentColor,
  activeCustomType,
  readOnly = false,
  onSelectRecord,
}: StatsViewProps) {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const isCycleMode = Boolean(activeCustomType?.is_cycle);

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([currentYear]);
    for (const r of records) {
      const dateStr = r.completed_at || r.created_at?.slice(0, 10) || '';
      const y = Number(dateStr.slice(0, 4));
      if (y >= 1990 && y <= currentYear + 1) yearSet.add(y);
    }
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [records, currentYear]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [filter, isCycleMode, selectedYear, records.length]);

  const scopedRecords = useMemo(() => {
    if (isCycleMode || filter === 'all') return records;
    return records.filter((r) => r.type === filter);
  }, [records, filter, isCycleMode]);

  const yearRecords = useMemo(() => {
    const yearPrefix = `${selectedYear}-`;
    return scopedRecords.filter((r) => {
      const dateKey = r.completed_at || r.created_at?.slice(0, 10) || '';
      return dateKey.startsWith(yearPrefix);
    });
  }, [scopedRecords, selectedYear]);

  const dayMap = useMemo(() => {
    const map = new Map<string, TimelineRecord[]>();
    for (const r of scopedRecords) {
      const key = r.completed_at || r.created_at?.slice(0, 10);
      if (!key) continue;
      const list = map.get(key) ?? [];
      list.push(r);
      map.set(key, list);
    }
    return map;
  }, [scopedRecords]);

  // 52 周 × 7 天 Dot Matrix（当年展示近 52 周，历史年份展示该年全年）
  const { weeks, monthLabels } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let start: Date;
    let end: Date;

    if (selectedYear === currentYear) {
      end = today;
      start = new Date(today);
      start.setDate(today.getDate() - (52 * 7 - 1));
    } else {
      start = new Date(selectedYear, 0, 1);
      end = new Date(selectedYear, 11, 31);
    }

    const startWeekday = (start.getDay() + 6) % 7; // Monday = 0
    start.setDate(start.getDate() - startWeekday);

    const weekList: { date: string; count: number }[][] = [];
    const labels: { weekIndex: number; text: string }[] = [];
    let lastMonth = -1;

    const cursor = new Date(start);
    let wIdx = 0;
    while (cursor <= end) {
      const week: { date: string; count: number }[] = [];
      const firstDayMonth = cursor.getMonth();
      if (firstDayMonth !== lastMonth) {
        labels.push({
          weekIndex: wIdx,
          text: `${firstDayMonth + 1}月`,
        });
        lastMonth = firstDayMonth;
      }

      for (let i = 0; i < 7; i++) {
        const iso = toLocalISO(cursor);
        const inRange =
          selectedYear === currentYear
            ? cursor <= end
            : cursor.getFullYear() === selectedYear;
        week.push({
          date: iso,
          count: inRange ? (dayMap.get(iso)?.length ?? 0) : -1,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      weekList.push(week);
      wIdx += 1;
    }

    return { weeks: weekList, monthLabels: labels };
  }, [dayMap, selectedYear, currentYear]);

  // 年度极简核心统计
  const summary = useMemo(() => {
    const activeDaySet = new Set<string>();
    const typeCounts = new Map<string, number>();

    for (const r of yearRecords) {
      const dateKey = r.completed_at || r.created_at?.slice(0, 10) || '';
      if (dateKey) activeDaySet.add(dateKey);
      typeCounts.set(r.type, (typeCounts.get(r.type) ?? 0) + 1);
    }

    let topType: string | null = null;
    let topCount = 0;
    for (const [t, c] of typeCounts.entries()) {
      if (c > topCount) {
        topCount = c;
        topType = t;
      }
    }

    return {
      yearCount: yearRecords.length,
      activeDays: activeDaySet.size,
      topTypeLabel: topType
        ? (RECORD_TYPE_LABEL[topType] ?? activeCustomType?.name ?? '记录')
        : '—',
    };
  }, [yearRecords, activeCustomType]);

  // 年度精选 Top Picks（S/A 级最多 5 件，S 优先，其次按日期倒序）
  const topPicks = useMemo(() => {
    if (isCycleMode) return [];
    const tierWeight: Record<string, number> = { S: 2, A: 1 };
    return yearRecords
      .filter((r) => r.tier === 'S' || r.tier === 'A')
      .sort((a, b) => {
        const diff = (tierWeight[b.tier ?? ''] ?? 0) - (tierWeight[a.tier ?? ''] ?? 0);
        if (diff !== 0) return diff;
        const da = a.completed_at || a.created_at || '';
        const db = b.completed_at || b.created_at || '';
        return db.localeCompare(da);
      })
      .slice(0, 5);
  }, [yearRecords, isCycleMode]);

  const cycleStats = useMemo(() => {
    if (!isCycleMode) return null;
    const sortedRecords = [...records]
      .filter((r) => Boolean(r.completed_at))
      .sort((a, b) => (a.completed_at ?? '').localeCompare(b.completed_at ?? ''));
    const dates = Array.from(
      new Set(sortedRecords.map((r) => r.completed_at as string))
    );
    if (dates.length === 0) {
      return {
        avgDays: null,
        varianceDays: 0,
        daysSinceLast: null,
        nextDateLabel: null,
        daysUntilNext: null,
        recentTimeline: [] as { date: string; gapToNext: number | null }[],
        descRecords: [] as TimelineRecord[],
      };
    }

    const last = new Date(dates[dates.length - 1] + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysSinceLast = Math.max(
      0,
      Math.round((today.getTime() - last.getTime()) / 86_400_000)
    );

    const rawGaps: number[] = [];
    for (let i = 1; i < dates.length; i++) {
      const a = new Date(dates[i - 1] + 'T00:00:00').getTime();
      const b = new Date(dates[i] + 'T00:00:00').getTime();
      const d = Math.round((b - a) / 86_400_000);
      if (d > 0) rawGaps.push(d);
    }

    let avgDays: number | null = null;
    let varianceDays = 0;
    if (rawGaps.length > 0) {
      const sortedGaps = [...rawGaps].sort((a, b) => a - b);
      const median = sortedGaps[Math.floor(sortedGaps.length / 2)];
      const cleanGaps = rawGaps.filter(
        (g) => g >= median * 0.6 && g <= median * 1.4
      );
      const valid = cleanGaps.length > 0 ? cleanGaps : rawGaps;
      const recent = valid.slice(-6);

      let weightedSum = 0;
      let weightTotal = 0;
      recent.forEach((g, idx) => {
        const w = idx + 1;
        weightedSum += g * w;
        weightTotal += w;
      });
      avgDays = Math.round(weightedSum / weightTotal);

      if (recent.length >= 2) {
        const mean = recent.reduce((s, g) => s + g, 0) / recent.length;
        const std = Math.sqrt(
          recent.reduce((s, g) => s + (g - mean) ** 2, 0) / recent.length
        );
        varianceDays = Math.round(std);
      }
    }

    let nextDateLabel: string | null = null;
    let daysUntilNext: number | null = null;
    if (avgDays) {
      const next = new Date(last.getTime() + avgDays * 86_400_000);
      nextDateLabel = `${next.getMonth() + 1}月${next.getDate()}日`;
      daysUntilNext = Math.round((next.getTime() - today.getTime()) / 86_400_000);
    }

    const recentDates = dates.slice(-5);
    const recentTimeline = recentDates.map((d, idx) => {
      if (idx === recentDates.length - 1) return { date: d, gapToNext: null };
      const cur = new Date(d + 'T00:00:00').getTime();
      const nxt = new Date(recentDates[idx + 1] + 'T00:00:00').getTime();
      return { date: d, gapToNext: Math.round((nxt - cur) / 86_400_000) };
    });

    return {
      avgDays,
      varianceDays,
      daysSinceLast,
      nextDateLabel,
      daysUntilNext,
      recentTimeline,
      descRecords: [...sortedRecords].reverse(),
    };
  }, [records, isCycleMode]);

  const palette = PALETTES[filter];
  const selectedRecords = selectedDay ? (dayMap.get(selectedDay) ?? []) : [];

  // 专属周期型记录视图（有温度的私密健康手账：极简圆环 + 项链时间轴 + 卡纸记录）
  if (isCycleMode && cycleStats) {
    const currentCycleDay =
      cycleStats.daysSinceLast !== null ? cycleStats.daysSinceLast + 1 : null;
    const progressRatio =
      cycleStats.avgDays && currentCycleDay !== null
        ? Math.min(1, Math.max(0, currentCycleDay / cycleStats.avgDays))
        : 0;
    const ringRadius = 46;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringDashOffset = ringCircumference * (1 - progressRatio);

    return (
      <div className="max-w-3xl mx-auto space-y-12 pb-32">
        {/* 顶部核心区：左侧衬线预测 + 右侧极简生命圆环 */}
        <section className="flex items-center justify-between gap-6 pb-8 border-b border-black/[0.06] dark:border-white/[0.08]">
          <div className="space-y-4 min-w-0">
            <div className="space-y-2">
              <p className="text-[10px] tracking-[0.24em] uppercase text-[#6B6963]">
                NEXT PREDICTION
              </p>
              {cycleStats.nextDateLabel ? (
                <div className="space-y-1.5">
                  <p className="font-serif text-3xl sm:text-[42px] tracking-[-0.03em] leading-[1.1] text-[#C26A77] dark:text-[#D48490]">
                    预计 {cycleStats.nextDateLabel}
                  </p>
                  <p className="text-xs tracking-[0.06em] text-[#767570] dark:text-[#A1A09A]">
                    {cycleStats.daysUntilNext !== null && cycleStats.daysUntilNext > 0
                      ? `还有 ${cycleStats.daysUntilNext} 天`
                      : cycleStats.daysUntilNext === 0
                        ? '就在今天'
                        : `已超出 ${Math.abs(cycleStats.daysUntilNext ?? 0)} 天`}
                    {cycleStats.varianceDays > 0 ? ` · 波动 ±${cycleStats.varianceDays} 天` : ''}
                  </p>
                </div>
              ) : (
                <p className="font-serif text-2xl text-[#767570] dark:text-[#A1A09A]">
                  记录满 2 次后自动预测
                </p>
              )}
            </div>

            {/* 杂志 Metadata：衬线体平均周期 */}
            <div className="flex items-center gap-6 pt-1">
              <div className="space-y-0.5">
                <p className="text-[10px] tracking-[0.18em] uppercase text-[#6B6963]">
                  平均周期
                </p>
                <p className="font-serif text-xl tracking-[-0.01em] tabular-nums text-[#111111] dark:text-[#F4F3EF]">
                  {cycleStats.avgDays ? `${cycleStats.avgDays} 天` : '—'}
                </p>
              </div>
              {currentCycleDay !== null && (
                <div className="space-y-0.5 pl-6 border-l border-black/[0.08] dark:border-white/[0.1]">
                  <p className="text-[10px] tracking-[0.18em] uppercase text-[#6B6963]">
                    当前进度
                  </p>
                  <p className="font-serif text-xl tracking-[-0.01em] tabular-nums text-[#111111] dark:text-[#F4F3EF]">
                    {cycleStats.avgDays
                      ? `${currentCycleDay} / ${cycleStats.avgDays} 天`
                      : `第 ${currentCycleDay} 天`}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 极简干枯玫瑰色生命圆环 */}
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 112 112"
              className="w-full h-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="5.5"
                className="text-black/[0.06] dark:text-white/[0.08]"
              />
              {progressRatio > 0 && (
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="text-[#C26A77] dark:text-[#D48490] transition-all duration-700 ease-out motion-reduce:transition-none"
                />
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-serif text-lg sm:text-xl leading-none tracking-[-0.02em] tabular-nums text-[#111111] dark:text-[#F4F3EF]">
                {currentCycleDay !== null ? `第 ${currentCycleDay} 天` : '—'}
              </span>
              {cycleStats.avgDays && currentCycleDay !== null && (
                <span className="mt-1 text-[10px] tracking-[0.06em] tabular-nums text-[#6B6963]">
                  {currentCycleDay}/{cycleStats.avgDays}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* 项链式渐变时间轴（CYCLE TIMELINE） */}
        {cycleStats.recentTimeline.length > 0 && (
          <section className="space-y-5">
            <p className="text-[10px] tracking-[0.22em] uppercase text-[#6B6963]">
              CYCLE TIMELINE
            </p>
            <div ref={scrollRef} className="overflow-x-auto no-scrollbar py-3">
              <div className="flex items-start min-w-max px-1">
                {cycleStats.recentTimeline.map((node, idx) => (
                  <div key={node.date} className="flex items-start">
                    <div className="flex flex-col items-center gap-2.5">
                      <span className="w-3.5 h-3.5 rounded-full bg-[#C26A77] dark:bg-[#D48490] ring-4 ring-[#C26A77]/15 dark:ring-[#D48490]/20 shadow-[0_2px_8px_rgba(194,106,119,0.35)]" />
                      <span className="font-serif text-[12px] tracking-[0.02em] tabular-nums text-[#3A3A38] dark:text-[#C8C7C2]">
                        {node.date.slice(5)}
                      </span>
                    </div>
                    {idx < cycleStats.recentTimeline.length - 1 && (
                      <div className="relative flex items-center justify-center w-24 h-3.5 mx-1">
                        <div className="w-full h-[2px] rounded-full bg-gradient-to-r from-[#C26A77]/45 via-[#C26A77]/18 to-[#C26A77]/45 dark:from-[#D48490]/45 dark:via-[#D48490]/18 dark:to-[#D48490]/45" />
                        {node.gapToNext ? (
                          <span className="absolute px-2 bg-[#F7F6F2] dark:bg-[#0B0B0C] text-[10px] tracking-[0.04em] tabular-nums text-[#6B6963]">
                            {node.gapToNext}天
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 温润卡纸感历史记录（RECENT RECORDS） */}
        <section className="space-y-4">
          <p className="text-[10px] tracking-[0.22em] uppercase text-[#6B6963]">
            RECENT RECORDS
          </p>
          {cycleStats.descRecords.length === 0 ? (
            <p className="text-xs text-[#767570] dark:text-[#A1A09A] py-4">
              点击右下角「+」开始第一条周期记录
            </p>
          ) : (
            <div className="space-y-2.5">
              {cycleStats.descRecords.map((item, idx) => {
                const dateStr = item.completed_at ?? '';
                const shortDate = dateStr.startsWith(`${currentYear}-`)
                  ? dateStr.slice(5)
                  : dateStr;
                const prevItem = cycleStats.descRecords[idx + 1];
                let gapLabel = cycleStats.avgDays
                  ? `平均周期 ${cycleStats.avgDays} 天`
                  : '已记录';
                if (dateStr && prevItem?.completed_at) {
                  const diff = Math.round(
                    (new Date(dateStr).getTime() -
                      new Date(prevItem.completed_at).getTime()) /
                      86400000
                  );
                  if (diff > 0) gapLabel = `周期 ${diff} 天`;
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRecord(item)}
                    className="w-full px-4 py-3.5 rounded-xl bg-white/60 dark:bg-white/[0.04] hover:bg-white/90 dark:hover:bg-white/[0.07] transition-colors flex items-center justify-between gap-4 text-left group"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-serif text-[18px] leading-snug tracking-[-0.01em] tabular-nums text-[#111111] dark:text-[#F4F3EF]">
                        {shortDate || '—'}
                      </p>
                      <p className="text-[11px] text-[#6B6963] truncate">
                        {item.notes || gapLabel}
                      </p>
                    </div>
                    {!readOnly && (
                      <Pencil className="w-3.5 h-3.5 text-[#767570] dark:text-[#A1A09A] opacity-45 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-10 pb-8">
      {/* 年份切换器 */}
      {availableYears.length > 1 && (
        <div
          role="tablist"
          aria-label="选择回顾年份"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          {availableYears.map((year) => {
            const active = selectedYear === year;
            return (
              <button
                key={year}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedYear(year);
                  setSelectedDay(null);
                }}
                className={`min-h-[36px] px-3.5 py-1.5 text-xs tabular-nums tracking-[0.12em] border transition-colors motion-reduce:transition-none shrink-0 ${
                  active
                    ? 'bg-[#111111] text-[#F7F6F2] border-[#111111] dark:bg-[#F4F3EF] dark:text-[#111111] dark:border-[#F4F3EF] font-semibold'
                    : 'border-black/15 dark:border-white/15 text-[#5C5B57] dark:text-[#A1A09A] hover:border-[#111111] dark:hover:border-white'
                }`}
              >
                {year}
              </button>
            );
          })}
        </div>
      )}

      {/* 顶部极简大数字（Minimal Stats） */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.10] pb-6">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
              {selectedYear} ARCHIVE IMPRINT
            </p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span
                className="font-serif text-6xl sm:text-7xl tracking-[-0.04em] leading-none"
                style={{ color: palette.textAccent }}
              >
                {summary.yearCount}
              </span>
              <span className="text-xs tracking-[0.14em] text-[#5C5B57] dark:text-[#A1A09A]">
                次印记
              </span>
            </div>
          </div>

          <div className="text-right space-y-2">
            <div>
              <p className="text-[10px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                活跃天数
              </p>
              <p className="font-serif text-2xl leading-tight">
                {summary.activeDays}
                <span className="text-xs ml-0.5 text-[#5C5B57] dark:text-[#A1A09A]">天</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                最常记录
              </p>
              <p className="text-sm font-medium text-[#2A2A28] dark:text-[#D5D4CE]">
                {summary.topTypeLabel}
              </p>
            </div>
          </div>
        </div>

        {/* 分类切换（Multi-type Filter） */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
            {FILTER_KEYS.map((key) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setFilter(key);
                    setSelectedDay(null);
                  }}
                  className={`relative min-h-[36px] pb-1.5 text-xs tracking-[0.14em] shrink-0 transition-colors motion-reduce:transition-none ${
                    active
                      ? 'font-semibold text-[#111111] dark:text-[#F4F3EF]'
                      : 'text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-[#F4F3EF]'
                  }`}
                >
                  {PALETTES[key].label}
                  {active && (
                    <span
                      className="absolute left-0 right-0 bottom-0 h-[1.5px] rounded-full"
                      style={{ backgroundColor: PALETTES[key].textAccent }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 年度精选 Top Picks */}
      {topPicks.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-baseline justify-between">
            <div>
              <p className="text-[10px] tracking-[0.22em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                {selectedYear} TOP PICKS
              </p>
              <h2 className="mt-0.5 font-serif text-xl md:text-2xl tracking-[-0.01em] text-[#111111] dark:text-[#F4F3EF]">
                年度精选
              </h2>
            </div>
            <span className="font-mono text-[11px] tabular-nums tracking-[0.12em] text-[#5C5B57] dark:text-[#A1A09A]">
              S / A · {String(topPicks.length).padStart(2, '0')}
            </span>
          </div>

          {topPicks.length === 1 ? (
            (() => {
              const item = topPicks[0];
              const catLabel = RECORD_TYPE_LABEL[item.type] ?? '记录';
              const catCode =
                item.type === 'book'
                  ? 'BOOK'
                  : item.type === 'movie_tv'
                    ? 'CINEMA'
                    : item.type === 'game'
                      ? 'GAME'
                      : item.type === 'music'
                        ? 'MUSIC'
                        : item.type === 'photo'
                          ? 'PHOTO'
                          : 'ARCHIVE';
              return (
                <button
                  type="button"
                  onClick={() => onSelectRecord(item)}
                  className="group w-full text-left rounded-xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.018] dark:bg-white/[0.025] p-5 md:p-8 flex flex-col md:flex-row items-center md:items-center gap-6 md:gap-10 hover:border-black/[0.14] dark:hover:border-white/[0.16] transition-all"
                >
                  <div className="relative shrink-0 w-44 sm:w-52 md:w-56 lg:w-64 rounded-sm overflow-hidden shadow-[0_18px_42px_rgba(0,0,0,0.14)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.55)]">
                    <Cover
                      title={item.title}
                      coverUrl={item.cover_url}
                      recordType={item.type}
                      categoryLabel={catLabel}
                      gallery
                      className={
                        item.type === 'music'
                          ? 'w-full aspect-square transition-transform duration-500 group-hover:scale-[1.02]'
                          : 'w-full aspect-[2/3] transition-transform duration-500 group-hover:scale-[1.02]'
                      }
                    />
                    {item.tier && (
                      <span className="absolute top-3 left-3 inline-flex items-stretch border border-white/30 bg-[#111111]/85 backdrop-blur-sm text-[#F7F6F2] shadow-sm">
                        <span className="px-1.5 py-0.5 font-mono text-[8px] tracking-[0.18em] uppercase border-r border-white/25 flex items-center text-white/75">
                          TIER
                        </span>
                        <span className="px-2 py-0.5 font-serif text-xs font-semibold leading-none flex items-center">
                          {item.tier}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 text-center md:text-left space-y-2.5 md:space-y-3">
                    <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#767570] dark:text-[#8E8D88]">
                      {selectedYear} SPOTLIGHT · {catCode}
                      {item.tier ? ` · TIER ${item.tier}` : ''}
                    </p>
                    <h3 className="font-serif text-2xl md:text-3xl lg:text-4xl leading-[1.18] tracking-[-0.02em] text-[#111111] dark:text-[#F4F3EF] group-hover:text-[#002FA7] dark:group-hover:text-[#6B8FFF] transition-colors">
                      {item.title}
                    </h3>
                    {item.notes && (
                      <p className="text-[13px] md:text-[15px] leading-[1.8] font-light text-[#4A4945] dark:text-[#B5B4AE] line-clamp-3 max-w-xl">
                        {item.notes}
                      </p>
                    )}
                  </div>
                </button>
              );
            })()
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-7">
              {topPicks.map((item) => {
                const catLabel = RECORD_TYPE_LABEL[item.type] ?? '记录';
                const catCode =
                  item.type === 'book'
                    ? 'BOOK'
                    : item.type === 'movie_tv'
                      ? 'CINEMA'
                      : item.type === 'game'
                        ? 'GAME'
                        : item.type === 'music'
                          ? 'MUSIC'
                          : item.type === 'photo'
                            ? 'PHOTO'
                            : 'ARCHIVE';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRecord(item)}
                    className="w-full text-left group flex flex-col"
                  >
                    <div className="relative w-full rounded-sm overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.1)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)]">
                      <Cover
                        title={item.title}
                        coverUrl={item.cover_url}
                        recordType={item.type}
                        categoryLabel={catLabel}
                        gallery
                        className={
                          item.type === 'music'
                            ? 'w-full aspect-square transition-transform duration-500 group-hover:scale-[1.02]'
                            : 'w-full aspect-[2/3] transition-transform duration-500 group-hover:scale-[1.02]'
                        }
                      />
                      {item.tier && (
                        <span className="absolute top-2.5 left-2.5 inline-flex items-stretch border border-white/30 bg-[#111111]/85 backdrop-blur-sm text-[#F7F6F2] shadow-sm">
                          <span className="px-1.5 py-0.5 font-mono text-[8px] tracking-[0.16em] uppercase border-r border-white/25 flex items-center text-white/75">
                            TIER
                          </span>
                          <span className="px-1.5 py-0.5 font-serif text-[11px] font-semibold leading-none flex items-center">
                            {item.tier}
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="mt-3 font-serif text-base md:text-lg lg:text-xl leading-snug tracking-[-0.01em] line-clamp-2 text-[#111111] dark:text-[#F4F3EF] group-hover:text-[#002FA7] dark:group-hover:text-[#6B8FFF] transition-colors">
                      {item.title}
                    </p>
                    <p className="mt-1 font-mono text-[10px] tracking-[0.16em] uppercase text-[#6B6963] dark:text-[#8E8D88]">
                      {catCode}
                      {item.tier ? ` · TIER ${item.tier}` : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 52 周圆点矩阵（Dot Matrix / 时间温度计） */}
      <section className="space-y-4">
        <div ref={scrollRef} className="overflow-x-auto no-scrollbar pb-2">
          <div className="inline-block min-w-max">
            {/* 月份刻度 */}
            <div className="relative h-4 mb-2 ml-6 pr-6">
              {monthLabels.map((m) => (
                <span
                  key={`${m.weekIndex}-${m.text}`}
                  style={{ left: `${m.weekIndex * 14}px` }}
                  className="absolute top-0 whitespace-nowrap text-[9px] tracking-[0.06em] text-[#5C5B57] dark:text-[#A1A09A]"
                >
                  {m.text}
                </span>
              ))}
            </div>

            <div className="flex items-start gap-2">
              {/* 星期刻度 */}
              <div className="grid grid-rows-7 gap-[3px] text-[9px] leading-[11px] text-[#5C5B57] dark:text-[#A1A09A] pr-1 select-none">
                <span>一</span>
                <span />
                <span>三</span>
                <span />
                <span>五</span>
                <span />
                <span>日</span>
              </div>

              {/* 52 周圆点矩阵 */}
              <div className="flex gap-[3px]">
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                    {week.map((cell) => {
                      if (cell.count < 0) {
                        return <div key={cell.date} className="w-[11px] h-[11px]" />;
                      }
                      const isSelected = selectedDay === cell.date;
                      const dotColor = getDotColor(cell.count, palette);

                      return (
                        <button
                          key={cell.date}
                          type="button"
                          title={`${cell.date} · ${cell.count} 条记录`}
                          aria-label={`${cell.date} ${cell.count} 条记录`}
                          onClick={() =>
                            setSelectedDay(isSelected ? null : cell.date)
                          }
                          style={{ backgroundColor: dotColor }}
                          className={`w-[11px] h-[11px] rounded-full transition-transform duration-200 motion-reduce:transition-none ${
                            cell.count === 0
                              ? 'bg-black/[0.06] dark:bg-white/[0.08]'
                              : 'hover:scale-125'
                          } ${
                            isSelected
                              ? 'ring-2 ring-offset-2 ring-[#111111] dark:ring-[#F4F3EF] dark:ring-offset-[#0B0B0C] scale-125'
                              : ''
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* 图例：紧贴热力图右下角，桌面宽屏不脱节 */}
            <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-[#5C5B57] dark:text-[#A1A09A]">
              <span>少</span>
              <span className="w-2 h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.07]" />
              {palette.levels.map((hex) => (
                <span
                  key={hex}
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: hex }}
                />
              ))}
              <span>多</span>
            </div>
          </div>
        </div>

        {/* 点击圆点后展开当日极简印记 */}
        {selectedDay && (
          <div className="pt-4 border-t border-black/[0.08] dark:border-white/[0.10] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] tracking-[0.16em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                {selectedDay} · {selectedRecords.length} 条记录
              </span>
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="text-xs tracking-[0.1em] text-[#5C5B57] dark:text-[#A1A09A] hover:text-[#111111] dark:hover:text-white py-1 px-2"
              >
                收起
              </button>
            </div>

            {selectedRecords.length === 0 ? (
              <p className="text-xs text-[#5C5B57] dark:text-[#A1A09A] py-2">这一天安静留白。</p>
            ) : (
              <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {selectedRecords.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRecord(item)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left group"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate group-hover:opacity-70 transition-opacity">
                        {item.title}
                      </p>
                      <p className="text-[11px] tracking-[0.08em] text-[#5C5B57] dark:text-[#A1A09A]">
                        {RECORD_TYPE_LABEL[item.type] ?? activeCustomType?.name ?? '记录'}
                        {item.tier ? ` · ${item.tier}级` : ''}
                      </p>
                    </div>
                    <span className="text-[11px] tracking-[0.12em] uppercase text-[#5C5B57] dark:text-[#A1A09A] shrink-0">
                      查看 →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
