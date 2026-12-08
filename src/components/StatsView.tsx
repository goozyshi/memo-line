'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import {
  RECORD_TYPE_LABEL,
  TIER_LIST,
  type CustomType,
  type TimelineRecord,
} from '@/lib/types';

interface StatsViewProps {
  records: TimelineRecord[];
  accentColor: string;
  activeCustomType?: CustomType | null;
  onSelectRecord: (record: TimelineRecord) => void;
}

type FilterKey = 'all' | 'movie_tv' | 'book' | 'game';

interface Palette {
  label: string;
  levels: [string, string, string, string];
  textAccent: string;
}

const PALETTES: Record<FilterKey, Palette> = {
  all: {
    label: '全部',
    // 浅米 -> 暖沙 -> 焦糖 -> 深琥珀
    levels: ['#EADBC2', '#D9A86C', '#B86B2B', '#6E340C'],
    textAccent: '#9A541C',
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
};

const FILTER_KEYS: FilterKey[] = ['all', 'movie_tv', 'book', 'game'];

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
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const isCycleMode = Boolean(activeCustomType?.is_cycle);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [filter, isCycleMode, records.length]);

  const scopedRecords = useMemo(() => {
    if (isCycleMode || filter === 'all') return records;
    return records.filter((r) => r.type === filter);
  }, [records, filter, isCycleMode]);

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

  // 52 周 × 7 天 Dot Matrix
  const { weeks, monthLabels } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const totalWeeks = 52;
    const start = new Date(today);
    start.setDate(today.getDate() - (totalWeeks * 7 - 1));
    const startWeekday = (start.getDay() + 6) % 7; // Monday = 0
    start.setDate(start.getDate() - startWeekday);

    const weekList: { date: string; count: number }[][] = [];
    const labels: { weekIndex: number; text: string }[] = [];
    let lastMonth = -1;

    const cursor = new Date(start);
    let wIdx = 0;
    while (cursor <= today) {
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
        const inRange = cursor <= today;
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
  }, [dayMap]);

  // 年度极简核心统计
  const summary = useMemo(() => {
    const yearPrefix = `${currentYear}-`;
    let yearCount = 0;
    const activeDaySet = new Set<string>();
    const typeCounts = new Map<string, number>();

    for (const r of scopedRecords) {
      const dateKey = r.completed_at || r.created_at?.slice(0, 10) || '';
      if (dateKey.startsWith(yearPrefix)) {
        yearCount += 1;
        activeDaySet.add(dateKey);
      }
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
      yearCount,
      activeDays: activeDaySet.size,
      topTypeLabel: topType
        ? (RECORD_TYPE_LABEL[topType] ?? activeCustomType?.name ?? '记录')
        : '—',
    };
  }, [scopedRecords, currentYear, activeCustomType]);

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

    // 业界标准周期预测（Apple Health / Flo 思路）：
    // 1. 中位数基准剔除明显漏记/误记的离群值（如 54 天漏记）
    // 2. 对近 6 个有效周期做线性加权平均（近期权重更高）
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

  const tierStats = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    for (const r of scopedRecords) {
      if (!r.tier) continue;
      counts[r.tier] = (counts[r.tier] ?? 0) + 1;
      total += 1;
    }
    return { counts, total };
  }, [scopedRecords]);

  const palette = PALETTES[filter];
  const selectedRecords = selectedDay ? (dayMap.get(selectedDay) ?? []) : [];

  // 专属周期型记录视图（预测下一次 + 周期进度条 + 历史跨度时间轴 + 极简列表）
  if (isCycleMode && cycleStats) {
    const progressPct =
      cycleStats.avgDays && cycleStats.daysSinceLast !== null
        ? Math.min(100, Math.round((cycleStats.daysSinceLast / cycleStats.avgDays) * 100))
        : 0;

    return (
      <div className="space-y-10 pb-12">
        {/* 1. 核心数据卡片：预测下一次（最显眼）+ 当前状态 + 平均周期 */}
        <section className="space-y-3">
          <div className="p-6 border border-black/[0.08] dark:border-white/[0.1] bg-white/50 dark:bg-white/[0.03] space-y-2">
            <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88]">
              NEXT PREDICTION
            </p>
            {cycleStats.nextDateLabel ? (
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex items-baseline gap-2 min-w-0">
                  <p
                    className="font-serif text-3xl sm:text-4xl tracking-[-0.03em] whitespace-nowrap"
                    style={{ color: accentColor }}
                  >
                    预计 {cycleStats.nextDateLabel}
                  </p>
                  {cycleStats.varianceDays > 0 && (
                    <span className="text-[11px] text-[#8E8D88] whitespace-nowrap">
                      ±{cycleStats.varianceDays}天
                    </span>
                  )}
                </div>
                <span className="text-xs tracking-[0.06em] text-[#767570] dark:text-[#8E8D88] shrink-0 whitespace-nowrap">
                  {cycleStats.daysUntilNext !== null && cycleStats.daysUntilNext > 0
                    ? `还有 ${cycleStats.daysUntilNext} 天`
                    : cycleStats.daysUntilNext === 0
                      ? '就在今天'
                      : `已超出 ${Math.abs(cycleStats.daysUntilNext ?? 0)} 天`}
                </span>
              </div>
            ) : (
              <p className="font-serif text-2xl text-[#8E8D88]">
                记录满 2 次后自动预测
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 border border-black/[0.07] dark:border-white/[0.08] space-y-1">
              <p className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
                当前状态
              </p>
              <p className="font-serif text-2xl">
                {cycleStats.daysSinceLast !== null
                  ? `第 ${cycleStats.daysSinceLast + 1} 天`
                  : '未开始'}
              </p>
            </div>
            <div className="p-4 border border-black/[0.07] dark:border-white/[0.08] space-y-1">
              <p className="text-[10px] tracking-[0.18em] uppercase text-[#8E8D88]">
                平均周期
              </p>
              <p className="font-serif text-2xl">
                {cycleStats.avgDays ? `${cycleStats.avgDays} 天` : '—'}
              </p>
            </div>
          </div>
        </section>

        {/* 2. 周期进度条 + 近几次跨度时间轴 */}
        {cycleStats.avgDays && cycleStats.daysSinceLast !== null && (
          <section className="space-y-3">
            <div className="flex items-center justify-between text-[11px] text-[#8E8D88]">
              <span>当前周期进度</span>
              <span>
                {cycleStats.daysSinceLast} / {cycleStats.avgDays} 天
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: accentColor,
                }}
              />
            </div>
          </section>
        )}

        {cycleStats.recentTimeline.length > 0 && (
          <section className="space-y-4">
            <p className="text-[10px] tracking-[0.2em] uppercase text-[#8E8D88]">
              CYCLE TIMELINE
            </p>
            <div ref={scrollRef} className="overflow-x-auto no-scrollbar py-2">
              <div className="flex items-center min-w-max">
                {cycleStats.recentTimeline.map((node, idx) => (
                  <div key={node.date} className="flex items-center">
                    <div className="flex flex-col items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: accentColor }}
                      />
                      <span className="text-[11px] font-medium tracking-[0.04em] text-[#3A3A38] dark:text-[#C8C7C2]">
                        {node.date.slice(5)}
                      </span>
                    </div>
                    {idx < cycleStats.recentTimeline.length - 1 && (
                      <div className="flex flex-col items-center px-3 -mt-5">
                        <span className="text-[10px] text-[#8E8D88] mb-1">
                          {node.gapToNext ? `${node.gapToNext} 天` : ''}
                        </span>
                        <div className="w-16 h-px bg-black/15 dark:bg-white/15" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 3. 极简记录列表（左侧日期+备注，右侧 hover 浮现编辑图标） */}
        <section className="space-y-3 pt-4 border-t border-black/[0.07] dark:border-white/[0.08]">
          <p className="text-[10px] tracking-[0.2em] uppercase text-[#8E8D88]">
            RECENT RECORDS
          </p>
          {cycleStats.descRecords.length === 0 ? (
            <p className="text-xs text-[#8E8D88] py-4">
              点击下方「记录今天」开始第一条周期记录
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
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-serif text-lg tracking-[-0.01em] text-[#111111] dark:text-[#F4F3EF]">
                        {shortDate || '—'}
                      </p>
                      {item.notes && (
                        <p className="text-xs text-[#8E8D88] truncate">
                          {item.notes}
                        </p>
                      )}
                    </div>
                    <Pencil className="w-3.5 h-3.5 text-[#8E8D88] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity shrink-0" />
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
    <div className="space-y-12 pb-8">
      {/* 顶部极简大数字（Minimal Stats） */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4 border-b border-black/[0.07] dark:border-white/[0.08] pb-6">
          <div>
            <p className="text-[10px] tracking-[0.22em] uppercase text-[#8E8D88]">
              {currentYear} ARCHIVE IMPRINT
            </p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span
                className="font-serif text-6xl sm:text-7xl tracking-[-0.04em] leading-none"
                style={{ color: isCycleMode ? accentColor : palette.textAccent }}
              >
                {summary.yearCount}
              </span>
              <span className="text-xs tracking-[0.14em] text-[#767570] dark:text-[#8E8D88]">
                次印记
              </span>
            </div>
          </div>

          <div className="text-right space-y-2">
            {isCycleMode && cycleStats ? (
              <>
                <div>
                  <p className="text-[10px] tracking-[0.16em] uppercase text-[#8E8D88]">
                    距上次
                  </p>
                  <p className="font-serif text-2xl leading-tight">
                    {cycleStats.daysSinceLast ?? '—'}
                    <span className="text-xs ml-0.5 text-[#8E8D88]">天</span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] tracking-[0.16em] uppercase text-[#8E8D88]">
                    平均周期
                  </p>
                  <p className="text-sm font-medium text-[#3A3A38] dark:text-[#C8C7C2]">
                    {cycleStats.avgDays ? `${cycleStats.avgDays} 天` : '—'}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-[10px] tracking-[0.16em] uppercase text-[#8E8D88]">
                    活跃天数
                  </p>
                  <p className="font-serif text-2xl leading-tight">
                    {summary.activeDays}
                    <span className="text-xs ml-0.5 text-[#8E8D88]">天</span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] tracking-[0.16em] uppercase text-[#8E8D88]">
                    最常记录
                  </p>
                  <p className="text-sm font-medium text-[#3A3A38] dark:text-[#C8C7C2]">
                    {summary.topTypeLabel}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* 分类切换（Multi-type Filter） */}
        {!isCycleMode && (
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-5">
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
                    className={`relative pb-1.5 text-xs tracking-[0.14em] transition-colors ${
                      active
                        ? 'font-semibold text-[#111111] dark:text-[#F4F3EF]'
                        : 'text-[#8E8D88] hover:text-[#3A3A38] dark:hover:text-[#C8C7C2]'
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

            {/* 图例 */}
            <div className="hidden sm:flex items-center gap-1.5 text-[10px] text-[#8E8D88]">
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
        )}
      </section>

      {/* 52 周圆点矩阵（Dot Matrix / 时间温度计） */}
      <section className="space-y-4">
        <div ref={scrollRef} className="overflow-x-auto no-scrollbar pb-2">
          <div className="inline-block min-w-max">
            {/* 月份刻度 */}
            <div className="relative h-4 mb-2 ml-6">
              {monthLabels.map((m) => (
                <span
                  key={`${m.weekIndex}-${m.text}`}
                  style={{ left: `${m.weekIndex * 14}px` }}
                  className="absolute top-0 text-[9px] tracking-[0.06em] text-[#8E8D88]"
                >
                  {m.text}
                </span>
              ))}
            </div>

            <div className="flex items-start gap-2">
              {/* 星期刻度 */}
              <div className="grid grid-rows-7 gap-[4px] text-[9px] leading-[10px] text-[#8E8D88]/80 pr-1 select-none">
                <span>一</span>
                <span />
                <span>三</span>
                <span />
                <span>五</span>
                <span />
                <span>日</span>
              </div>

              {/* 52 周圆点矩阵 */}
              <div className="flex gap-[4px]">
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-[4px]">
                    {week.map((cell) => {
                      if (cell.count < 0) {
                        return <div key={cell.date} className="w-[10px] h-[10px]" />;
                      }
                      const isSelected = selectedDay === cell.date;
                      const dotColor = getDotColor(
                        cell.count,
                        palette,
                        isCycleMode ? accentColor : undefined
                      );

                      return (
                        <button
                          key={cell.date}
                          type="button"
                          title={`${cell.date} · ${cell.count} 条记录`}
                          onClick={() =>
                            setSelectedDay(isSelected ? null : cell.date)
                          }
                          style={{
                            backgroundColor: dotColor,
                            opacity:
                              isCycleMode && cell.count > 0
                                ? Math.min(1, 0.35 + cell.count * 0.25)
                                : 1,
                          }}
                          className={`w-[10px] h-[10px] rounded-full transition-transform duration-200 ${
                            cell.count === 0
                              ? 'bg-black/[0.055] dark:bg-white/[0.065]'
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
          </div>
        </div>

        {/* 移动端图例 */}
        {!isCycleMode && (
          <div className="flex sm:hidden items-center justify-end gap-1.5 text-[10px] text-[#8E8D88]">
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
        )}

        {/* 点击圆点后展开当日极简印记 */}
        {selectedDay && (
          <div className="pt-4 border-t border-black/[0.07] dark:border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] tracking-[0.16em] uppercase text-[#8E8D88]">
                {selectedDay} · {selectedRecords.length} 条记录
              </span>
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="text-[10px] tracking-[0.14em] uppercase text-[#8E8D88] hover:text-[#111111] dark:hover:text-white"
              >
                收起
              </button>
            </div>

            {selectedRecords.length === 0 ? (
              <p className="text-xs text-[#8E8D88] py-2">这一天安静留白。</p>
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
                      <p className="text-[10px] tracking-[0.12em] text-[#8E8D88]">
                        {RECORD_TYPE_LABEL[item.type] ?? activeCustomType?.name ?? '记录'}
                        {item.tier ? ` · ${item.tier}级` : ''}
                      </p>
                    </div>
                    <span className="text-[10px] tracking-[0.14em] uppercase text-[#8E8D88] shrink-0">
                      查看 →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 周期模式：直接展示最近记录列表与间隔天数 */}
      {isCycleMode && records.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-black/[0.07] dark:border-white/[0.08]">
          <p className="text-[10px] tracking-[0.2em] uppercase text-[#8E8D88]">
            RECENT RECORDS
          </p>
          <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
            {[...records]
              .sort((a, b) =>
                (b.completed_at ?? '').localeCompare(a.completed_at ?? '')
              )
              .map((item, idx, arr) => {
                const prev = arr[idx + 1];
                let gapDays: number | null = null;
                if (item.completed_at && prev?.completed_at) {
                  const cur = new Date(item.completed_at + 'T00:00:00').getTime();
                  const old = new Date(prev.completed_at + 'T00:00:00').getTime();
                  const diff = Math.round((cur - old) / 86_400_000);
                  if (diff > 0) gapDays = diff;
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectRecord(item)}
                    className="w-full py-3 flex items-center justify-between gap-4 text-left group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: accentColor }}
                      />
                      <span className="font-serif text-base tracking-[-0.01em]">
                        {item.completed_at ?? '—'}
                      </span>
                      {item.notes && (
                        <span className="text-xs text-[#8E8D88] truncate">
                          {item.notes}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] tracking-[0.08em] text-[#8E8D88] shrink-0">
                      {gapDays ? `间隔 ${gapDays} 天` : '首次'}
                    </span>
                  </button>
                );
              })}
          </div>
        </section>
      )}

      {/* 极简评级分布（仅在有评级记录时展示） */}
      {!isCycleMode && tierStats.total > 0 && (
        <section className="space-y-3 pt-4 border-t border-black/[0.07] dark:border-white/[0.08]">
          <p className="text-[10px] tracking-[0.2em] uppercase text-[#8E8D88]">
            TIER SPECTRUM
          </p>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.06] gap-0.5">
            {TIER_LIST.map((tier, idx) => {
              const count = tierStats.counts[tier] ?? 0;
              if (count === 0) return null;
              const pct = (count / tierStats.total) * 100;
              const color = palette.levels[Math.max(0, 3 - idx)] ?? palette.levels[0];
              return (
                <div
                  key={tier}
                  style={{ width: `${pct}%`, backgroundColor: color }}
                  title={`${tier} 级 · ${count}`}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] tracking-[0.12em] text-[#8E8D88]">
            {TIER_LIST.map((tier) => (
              <span key={tier}>
                {tier} · {tierStats.counts[tier] ?? 0}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
