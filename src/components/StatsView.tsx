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

  // 专属周期型记录视图（极简私密健康手账：去方框 + 干枯玫瑰色 + 统一进度）
  if (isCycleMode && cycleStats) {
    const currentCycleDay =
      cycleStats.daysSinceLast !== null ? cycleStats.daysSinceLast + 1 : null;
    const progressPct =
      cycleStats.avgDays && currentCycleDay !== null
        ? Math.min(100, Math.round((currentCycleDay / cycleStats.avgDays) * 100))
        : 0;
    const longGapThreshold = cycleStats.avgDays ? cycleStats.avgDays + 7 : 38;

    return (
      <div className="max-w-3xl mx-auto space-y-10 pb-32">
        {/* 顶部预测：纯白纸面生长的衬线大字 + 极细底线 */}
        <section className="pb-8 border-b border-black/[0.07] dark:border-white/[0.08] space-y-6">
          <div className="space-y-2">
            <p className="text-[10px] tracking-[0.24em] uppercase text-[#8E8D88]">
              NEXT PREDICTION
            </p>
            {cycleStats.nextDateLabel ? (
              <div className="space-y-1.5">
                <p className="font-serif text-4xl sm:text-[42px] tracking-[-0.03em] leading-[1.1] text-[#C26A77] dark:text-[#D48490]">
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

          {/* 杂志 Metadata 行：当前状态 + 平均周期并排，极细竖线分隔 */}
          <div className="flex items-center divide-x divide-black/[0.08] dark:divide-white/[0.1] pt-1">
            <div className="pr-7 space-y-1">
              <p className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
                当前状态
              </p>
              <p className="text-[17px] font-semibold tracking-[-0.01em] tabular-nums text-[#111111] dark:text-[#F4F3EF]">
                {currentCycleDay !== null ? `第 ${currentCycleDay} 天` : '未开始'}
              </p>
            </div>
            <div className="pl-7 space-y-1">
              <p className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
                平均周期
              </p>
              <p className="text-[17px] font-semibold tracking-[-0.01em] tabular-nums text-[#111111] dark:text-[#F4F3EF]">
                {cycleStats.avgDays ? `${cycleStats.avgDays} 天` : '—'}
              </p>
            </div>
          </div>

          {/* 进度条：与“当前状态”天数完全一致 */}
          {cycleStats.avgDays && currentCycleDay !== null && (
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between text-[11px] tracking-[0.06em] text-[#767570] dark:text-[#A1A09A] tabular-nums">
                <span>当前周期进度</span>
                <span className="font-medium text-[#4A4945] dark:text-[#D5D4CE]">
                  {currentCycleDay} / {cycleStats.avgDays} 天
                </span>
              </div>
              <div className="h-[5px] w-full rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#C26A77] dark:bg-[#D48490] transition-all duration-500 motion-reduce:transition-none"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </section>

        {/* 周期时间轴：干枯玫瑰小圆点 + 长间隔波动视觉提示 */}
        {cycleStats.recentTimeline.length > 0 && (
          <section className="space-y-4">
            <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88]">
              CYCLE TIMELINE
            </p>
            <div ref={scrollRef} className="overflow-x-auto no-scrollbar py-2">
              <div className="flex items-center min-w-max">
                {cycleStats.recentTimeline.map((node, idx) => {
                  const isLongGap =
                    typeof node.gapToNext === 'number' &&
                    node.gapToNext > longGapThreshold;
                  return (
                    <div key={node.date} className="flex items-center">
                      <div className="flex flex-col items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#C26A77] dark:bg-[#D48490]" />
                        <span className="text-[11px] font-medium tracking-[0.04em] tabular-nums text-[#3A3A38] dark:text-[#C8C7C2]">
                          {node.date.slice(5)}
                        </span>
                      </div>
                      {idx < cycleStats.recentTimeline.length - 1 && (
                        <div className="flex flex-col items-center px-3 -mt-5">
                          <span
                            className={`text-[10px] mb-1 tabular-nums ${
                              isLongGap
                                ? 'text-[#C26A77]/80 dark:text-[#D48490]/85 italic'
                                : 'text-[#8E8D88]'
                            }`}
                          >
                            {node.gapToNext ? `${node.gapToNext} 天` : ''}
                          </span>
                          <div
                            className={
                              isLongGap
                                ? 'w-20 border-t border-dashed border-[#C26A77]/35 dark:border-[#D48490]/35'
                                : 'w-14 h-px bg-black/15 dark:bg-white/15'
                            }
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 历史记录：日期 + 同行浅灰备注 + 悬停微显编辑图标 */}
        <section className="space-y-3 pt-6 border-t border-black/[0.07] dark:border-white/[0.08]">
          <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88]">
            RECENT RECORDS
          </p>
          {cycleStats.descRecords.length === 0 ? (
            <p className="text-xs text-[#767570] dark:text-[#A1A09A] py-4">
              点击下方「+」开始第一条周期记录
            </p>
          ) : (
            <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {cycleStats.descRecords.map((item) => {
                const dateStr = item.completed_at ?? '';
                const shortDate = dateStr.startsWith(`${currentYear}-`)
                  ? dateStr.slice(5)
                  : dateStr;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRecord(item)}
                    className="w-full py-3.5 flex items-center justify-between gap-4 text-left group"
                  >
                    <div className="min-w-0 flex items-baseline gap-3">
                      <span className="font-serif text-[17px] tracking-[-0.01em] tabular-nums text-[#111111] dark:text-[#F4F3EF] shrink-0">
                        {shortDate || '—'}
                      </span>
                      {item.notes && (
                        <span className="text-[12px] text-[#8E8D88] dark:text-[#8E8D88] truncate">
                          {item.notes}
                        </span>
                      )}
                    </div>
                    <Pencil className="w-3.5 h-3.5 text-[#8E8D88] opacity-20 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity shrink-0" />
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
        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <div>
              <p className="text-[10px] tracking-[0.22em] uppercase text-[#5C5B57] dark:text-[#A1A09A]">
                {selectedYear} TOP PICKS
              </p>
              <h2 className="mt-0.5 font-serif text-xl tracking-[-0.01em] text-[#111111] dark:text-[#F4F3EF]">
                年度精选
              </h2>
            </div>
            <span className="text-[11px] tabular-nums text-[#5C5B57] dark:text-[#A1A09A]">
              S / A · {String(topPicks.length).padStart(2, '0')}
            </span>
          </div>

          <div className="relative -mx-6">
            <div className="no-scrollbar px-6 pr-12 flex items-start gap-4 overflow-x-auto pb-2">
              {topPicks.map((item) => {
                const catLabel = RECORD_TYPE_LABEL[item.type] ?? '记录';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRecord(item)}
                    className="shrink-0 w-28 text-left group"
                  >
                    <div className="relative rounded-sm overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.09)] dark:shadow-[0_12px_28px_rgba(0,0,0,0.45)]">
                      <Cover
                        title={item.title}
                        coverUrl={item.cover_url}
                        recordType={item.type}
                        categoryLabel={catLabel}
                        gallery
                        className={
                          item.type === 'music'
                            ? 'w-28 aspect-square'
                            : 'w-28 aspect-[2/3]'
                        }
                      />
                      {item.tier && (
                        <span className="absolute top-2 left-2 px-1.5 py-0.5 bg-[#111111]/80 text-[#F7F6F2] text-[10px] font-semibold tracking-[0.08em]">
                          {item.tier}
                        </span>
                      )}
                    </div>
                    <p className="mt-2.5 text-xs font-medium truncate text-[#111111] dark:text-[#F4F3EF] group-hover:text-[#002FA7] dark:group-hover:text-[#6B8FFF] transition-colors">
                      {item.title}
                    </p>
                    <p className="text-[10px] tracking-[0.1em] text-[#5C5B57] dark:text-[#A1A09A]">
                      {catLabel}
                    </p>
                  </button>
                );
              })}
            </div>
            {/* 右侧透明渐变遮罩，提示可横向滑动 */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#F7F6F2] dark:from-[#0B0B0C] to-transparent"
            />
          </div>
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
